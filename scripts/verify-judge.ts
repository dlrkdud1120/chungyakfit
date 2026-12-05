/**
 * 판정 기준 검증 (과거 당첨가점으로 되돌려 보기) → docs/judge-verification.md
 *
 * 실행:  npm run verify-judge
 *
 * 앱의 판정 기준(lib/judge.ts: 평균+STABLE_MARGIN 이상 안정, 최저 이상 도전, 최저 미만 어려움)이 실제로 맞았는지 봅니다.
 * 판정 로직과 비슷한 사례 고르기(lib/similar.ts)는 그대로 가져다 쓰고, 아무것도 바꾸지 않습니다.
 *
 * 방법
 *  1) 청약홈에서 과거 공고·당첨가점을 받습니다 (앱과 같은 lib/applyhome.ts fetchHistory).
 *  2) 검증 대상 = 최근 2년 안에 공고된 주택형 중 해당지역 최저·평균 당첨가점이 있는 것.
 *  3) 각 대상에 대해 "그 공고 전날까지" 나온 사례만으로 앱과 똑같이 비슷한 사례를 고르고 최저·평균(중앙값)을 만듭니다.
 *     → 그때 앱을 썼다면 받았을 판정 기준선. 그 단지 자신의 결과는 쓰지 않습니다.
 *  4) 가상의 점수 S(20~84점, 1점 간격)마다 앱 판정을 내고, 실제로 S가 그 주택형의 해당지역 최저 당첨가점 이상이었는지
 *     (= 가점제로 당첨권이었는지) 비교합니다.
 *
 * 한계 (보고서에도 적음)
 *  - "최저 당첨가점 이상 = 당첨권"으로 봅니다. 동점이면 추첨이라 같은 점수라도 떨어질 수 있습니다.
 *  - 가점제 당첨만 봅니다 (추첨제·특별공급 제외). 해당지역 거주자 기준입니다.
 *  - 점수 S는 실제 신청자 분포가 아니라 20~84점을 고르게 둔 가상의 점수입니다.
 */

import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { loadEnv } from "./image-targets";
import { fetchHistory } from "../lib/applyhome";
import { judge, STABLE_LABEL, STABLE_MARGIN, VERDICTS, type Verdict } from "../lib/judge";
import { bandLabel, findSimilar, groupByType, SIMILAR_RULES, type BandId, type PastRow } from "../lib/similar";

const OUT = path.join(process.cwd(), "docs", "judge-verification.md");
const LOOKBACK_YEARS = 4; // 대상(최근 2년) 공고마다 그 전 2년 사례가 필요해서 4년치를 받음
const TARGET_YEARS = 2;
const S_MIN = 20;
const S_MAX = 84;

type Target = { row: PastRow; stats: { min: number; avg: number }; level: string; cases: number };
type Tally = Record<Verdict, { n: number; win: number }>;

const emptyTally = (): Tally => ({ 안정: { n: 0, win: 0 }, 도전: { n: 0, win: 0 }, 어려움: { n: 0, win: 0 } });
const pct = (a: number, b: number) => (b === 0 ? "–" : `${((a / b) * 100).toFixed(1)}%`);
const r1 = (n: number) => (Math.round(n * 10) / 10).toFixed(1);

function shiftYears(date: string, years: number) {
  const [y, m, d] = date.split("-").map(Number);
  return `${y + years}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}
const dayBefore = (date: string) => new Date(Date.parse(date) - 86400000).toISOString().slice(0, 10);

async function main() {
  loadEnv();
  const h = await fetchHistory(LOOKBACK_YEARS);
  if (!h.ok) throw new Error(h.reason);
  const rows = h.rows;
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Seoul" }).format(new Date());
  const since = shiftYears(today, -TARGET_YEARS);

  // 대상 주택형: 해당지역 줄에 최저·평균이 있는 것
  const targets: Target[] = [];
  let skippedNoCases = 0;
  for (const g of groupByType(rows)) {
    const row = g.find((r) => r.reside === "해당지역");
    if (!row || row.min === null || row.avg === null || row.noticeDate < since) continue;
    // 그 공고 전날까지 나온 사례만 (공고일 기준, 앱이 그날 판정했다면 볼 수 있던 데이터)
    const prior = rows.filter((r) => r.noticeDate < row.noticeDate);
    const sim = findSimilar(
      prior,
      { sido: row.sido, unit: row.unit, band: row.band, excludeNo: row.no },
      { sido: row.sido, unit: row.unit }, // 해당지역 거주자로 가정
      null,
      dayBefore(row.noticeDate),
    );
    if (!sim.stats) {
      skippedNoCases++;
      continue;
    }
    targets.push({ row, stats: sim.stats, level: sim.level ?? "", cases: sim.cases.length });
  }
  if (targets.length === 0) throw new Error("검증할 사례가 없습니다.");

  // 1) 점수별 판정 vs 실제 당첨권
  const all = emptyTally();
  const byBand: Record<string, Tally> = {};
  const bySido: Record<string, Tally> = {};
  for (const t of targets) {
    for (let s = S_MIN; s <= S_MAX; s++) {
      const j = judge(s, { min: t.stats.min, avg: t.stats.avg, max: null });
      if (!j) continue;
      const win = s >= t.row.min! ? 1 : 0;
      for (const tally of [all, (byBand[t.row.band] ??= emptyTally()), (bySido[t.row.sido] ??= emptyTally())]) {
        tally[j.verdict].n++;
        tally[j.verdict].win += win;
      }
    }
  }

  // 2) 기준선 자체가 얼마나 맞았나 (점수 분포와 무관)
  const errMin = targets.map((t) => t.stats.min - t.row.min!);
  const errAvg = targets.map((t) => t.stats.avg - t.row.avg!);
  const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
  const mae = (xs: number[]) => mean(xs.map(Math.abs));
  const stableLineOk = targets.filter((t) => Math.ceil(t.stats.avg + STABLE_MARGIN) >= t.row.min!).length; // 안정선에 딱 걸친 사람도 당첨권이었나
  const challengeLineOk = targets.filter((t) => t.stats.min >= t.row.min!).length; // 도전선에 딱 걸친 사람
  const within3 = targets.filter((t) => Math.abs(t.stats.min - t.row.min!) <= 3).length;

  // 3) 가장 크게 빗나간 사례 (안정선이 실제 최저보다 낮았던 = 안정이라 했는데 떨어졌을 곳)
  const misses = targets
    .map((t) => ({ t, gap: t.row.min! - (t.stats.avg + STABLE_MARGIN) }))
    .filter((x) => x.gap > 0)
    .sort((a, b) => b.gap - a.gap)
    .slice(0, 10);

  // 4) 안정 기준에 여유를 두면? (안정선 = 예측 평균 + k점, 도전선은 그대로 예측 최저)
  //    여기서만 계산해 비교합니다. k=STABLE_MARGIN이 지금 앱 기준.
  const MARGINS = [0, 1, 2, 3, 4, 5, 6, 8];
  const variants = MARGINS.map((k) => {
    const t3 = emptyTally();
    let edgeWin = 0;
    for (const t of targets) {
      const stable = t.stats.avg + k;
      for (let s = S_MIN; s <= S_MAX; s++) {
        const v: Verdict = s >= stable ? "안정" : s >= t.stats.min ? "도전" : "어려움";
        t3[v].n++;
        t3[v].win += s >= t.row.min! ? 1 : 0;
      }
      if (Math.ceil(stable) >= t.row.min!) edgeWin++; // 안정선에 딱 걸친 점수
    }
    const judged = VERDICTS.reduce((a, v) => a + t3[v].n, 0);
    return { k, t3, edgeWin, stableShare: t3.안정.n / judged };
  });

  const complexes = new Set(targets.map((t) => t.row.no)).size;
  const tallyRows = (label: string, t: Tally) =>
    `| ${label} | ${VERDICTS.map((v) => `${pct(t[v].win, t[v].n)} (${t[v].n.toLocaleString()})`).join(" | ")} |`;

  const md = `# 판정 기준 검증 (과거 당첨가점으로 되돌려 보기)

만든 날: ${today} · 데이터: 청약홈 분양정보·당첨가점 API (받은 시각 ${h.fetchedAt.slice(0, 16).replace("T", " ")} UTC)
실행: \`npm run verify-judge\` (scripts/verify-judge.ts). 판정 로직(lib/judge.ts, 지금 안정선 = ${STABLE_LABEL})과 사례 고르기(lib/similar.ts)를 앱과 똑같이 씁니다.

## 무엇을 했나

- 검증 대상: 최근 ${TARGET_YEARS}년(${since} 이후) 공고 중 해당지역 최저·평균 당첨가점이 있는 주택형 **${targets.length}개** (단지 ${complexes}곳).
  비슷한 사례가 ${SIMILAR_RULES.minCases}건 미만이라 앱에서도 판정하지 않았을 주택형 ${skippedNoCases}개는 뺐습니다.
- 각 주택형마다 **그 공고 전날까지 나온 사례만** 써서 앱과 똑같이 비슷한 사례의 최저·평균(중앙값)을 만들었습니다. 그 단지 자신의 결과는 쓰지 않았습니다.
- 가상의 점수 ${S_MIN}~${S_MAX}점(1점 간격)마다 앱 판정을 내고, 그 점수가 실제 해당지역 최저 당첨가점 이상이었는지(= 가점제 당첨권)와 비교했습니다.

## 1. 판정별 실제 당첨권 비율

판정을 받은 경우 중 실제로 최저 당첨가점 이상이었던 비율 (괄호는 점수×주택형 경우의 수).
안정은 높고, 도전은 중간, 어려움은 낮아야 기준이 제 역할을 한 것입니다.

| 구분 | 안정 | 도전 | 어려움 |
| --- | --- | --- | --- |
${tallyRows("전체", all)}
${(Object.keys(byBand) as BandId[]).map((b) => tallyRows(bandLabel(b), byBand[b])).join("\n")}
${Object.keys(bySido)
  .sort((a, b) => (bySido[b].안정.n + bySido[b].도전.n) - (bySido[a].안정.n + bySido[a].도전.n))
  .slice(0, 6)
  .map((s) => tallyRows(s, bySido[s]))
  .join("\n")}

## 2. 기준선이 실제 결과와 얼마나 가까웠나

| 항목 | 값 |
| --- | --- |
| 예측 최저 − 실제 최저 (평균 오차, +면 높게 예측) | ${r1(mean(errMin))}점 |
| 예측 최저와 실제 최저의 차이 (절댓값 평균) | ${r1(mae(errMin))}점 |
| 예측 평균 − 실제 평균 (평균 오차) | ${r1(mean(errAvg))}점 |
| 예측 평균과 실제 평균의 차이 (절댓값 평균) | ${r1(mae(errAvg))}점 |
| 예측 최저가 실제 최저와 ±3점 안 | ${pct(within3, targets.length)} |
| 안정선(예측 ${STABLE_LABEL})에 딱 걸친 점수가 실제 당첨권 | ${pct(stableLineOk, targets.length)} |
| 도전선(예측 최저)에 딱 걸친 점수가 실제 당첨권 | ${pct(challengeLineOk, targets.length)} |

## 3. 크게 빗나간 사례 (안정이라 했는데 실제 최저가 더 높았던 곳, 상위 10)

| 공고일 | 단지 · 주택형 | 지역 | 안정선(예측 ${STABLE_LABEL}) | 실제 최저 | 차이 |
| --- | --- | --- | --- | --- | --- |
${misses
  .map(
    ({ t, gap }) =>
      `| ${t.row.noticeDate} | ${t.row.name} ${t.row.houseTy.trim()} | ${t.row.sido} ${t.row.unit} | ${r1(t.stats.avg + STABLE_MARGIN)} | ${t.row.min} | +${r1(gap)} |`,
  )
  .join("\n") || "| – | 없음 | | | | |"}

## 4. 안정 기준에 여유를 두면 (이 비교로 앱 기준을 정함)

안정선을 "비슷한 사례 평균 + k점"으로 올려 본 결과입니다. 도전선(비슷한 사례 최저)은 그대로 둡니다. k=0은 예전 기준(평균 그대로), k=${STABLE_MARGIN}이 지금 앱 기준(${STABLE_LABEL})입니다.
안정을 더 엄격하게 줄수록 안정 판정은 더 믿을 만해지지만, 안정으로 나오는 경우는 줄고 그만큼 도전으로 넘어갑니다.

| 여유 k | 안정 당첨권 | 안정선에 딱 걸친 점수의 당첨권 | 도전 당첨권 | 어려움 당첨권 | 안정으로 나오는 비율 |
| --- | --- | --- | --- | --- | --- |
${variants
  .map(
    ({ k, t3, edgeWin, stableShare }) =>
      `| ${k === 0 ? "0 (예전)" : `+${k}점`}${k === STABLE_MARGIN && k > 0 ? " (지금)" : ""} | ${pct(t3.안정.win, t3.안정.n)} | ${pct(edgeWin, targets.length)} | ${pct(t3.도전.win, t3.도전.n)} | ${pct(t3.어려움.win, t3.어려움.n)} | ${(stableShare * 100).toFixed(1)}% |`,
  )
  .join("\n")}

## 한계

- "최저 당첨가점 이상 = 당첨권"으로 봤습니다. 최저점과 동점이면 추첨이라 떨어질 수도 있습니다.
- 가점제·해당지역만 봤습니다. 추첨제, 특별공급, 기타지역 신청자는 빠져 있습니다.
- 점수 ${S_MIN}~${S_MAX}점을 고르게 둔 가상의 점수라 실제 신청자 분포와는 다릅니다. 비율의 절대값보다 안정·도전·어려움 사이의 차이를 보세요.
- 청약홈 API가 주는 기간 안의 공고만 씁니다.
`;

  mkdirSync(path.dirname(OUT), { recursive: true });
  writeFileSync(OUT, md, "utf8");
  console.log(md);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
