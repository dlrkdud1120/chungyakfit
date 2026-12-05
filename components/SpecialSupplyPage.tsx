"use client";

/**
 * 특별공급 탭 (/special) — 20~30대가 가점 대신 자격으로 노려볼 수 있는 길
 *  1) 내 유형: 간단한 질문으로 "해당할 수 있는" 특별공급 유형 고르기 (답은 저장하지 않고 유형 이름만 이 브라우저에 저장)
 *  2) 지금 넣을 수 있는 공고: 특별공급 접수 전·접수 중 공고 중 내 유형에 배정된 세대가 있는 곳 + 비슷한 과거 단지 경쟁률
 *  3) 유형별 최근 경쟁률 (자세히 보기): 서울·경기 × 면적대
 * 숫자는 모두 청약홈 API 그대로이고, 없으면 "데이터 없음". 특별공급은 당첨 커트라인이 없어 판정(안정·도전·어려움)은 하지 않습니다.
 */

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import ComplexThumb from "@/components/ComplexThumb";
import Fold from "@/components/Fold";
import type { Notice, NoticeResult } from "@/lib/applyhome";
import { md, todayKST } from "@/lib/mySchedule";
import { areaOf, bandOf, SIMILAR_RULES, shortSido, type BandId } from "@/lib/similar";
import {
  EMPTY_QUIZ,
  kindsFromQuiz,
  readSpecialPicks,
  saveSpecialPicks,
  SPECIAL_KINDS,
  specialRateText,
  statFor,
  statKey,
  type KindStat,
  type SpecialKindId,
  type SpecialQuiz,
  type StatTable,
} from "@/lib/specialSupply";

type StatsResponse = { ok: true; stats: StatTable; types: number; fetchedAt: string } | { ok: false; reason: string };
type SortKey = "date" | "rate";

const label = (id: SpecialKindId) => SPECIAL_KINDS.find((k) => k.id === id)!.label;
const dot = (s: string) => s.replaceAll("-", ".");

export default function SpecialSupplyPage() {
  // 저장된 내 유형 (브라우저에서만 읽음)
  const [picks, setPicks] = useState<SpecialKindId[] | null>(null);
  const [quizOpen, setQuizOpen] = useState(false);
  useEffect(() => {
    const saved = readSpecialPicks();
    // eslint-disable-next-line react-hooks/set-state-in-effect -- 저장값은 브라우저에서만 읽을 수 있어 첫 화면 뒤에 채움
    setPicks(saved);
  }, []);
  const updatePicks = (next: SpecialKindId[]) => {
    setPicks(next);
    saveSpecialPicks(next);
  };

  const [notices, setNotices] = useState<{ status: "loading" } | { status: "fail"; reason: string } | { status: "ok"; list: Notice[] }>({
    status: "loading",
  });
  const [stats, setStats] = useState<StatsResponse | null>(null);
  useEffect(() => {
    fetch("/api/notices")
      .then((r) => r.json() as Promise<NoticeResult>)
      .then((d) => setNotices(d.ok ? { status: "ok", list: d.notices } : { status: "fail", reason: d.reason }))
      .catch(() => setNotices({ status: "fail", reason: "서버에 연결하지 못했습니다." }));
    fetch("/api/special-stats")
      .then((r) => r.json() as Promise<StatsResponse>)
      .then(setStats)
      .catch(() => setStats({ ok: false, reason: "서버에 연결하지 못했습니다." }));
  }, []);

  const table = stats?.ok ? stats.stats : null;
  const showQuiz = quizOpen || (picks !== null && picks.length === 0);

  return (
    <div>
      {/* 1. 내 유형 */}
      <section className="mb-10">
        <h2 className="border-b-2 border-brand pb-2 text-base font-semibold text-brand">내 특별공급 유형</h2>
        {picks === null ? (
          <p className="py-4 text-sm text-muted">불러오는 중…</p>
        ) : showQuiz ? (
          <Quiz
            onDone={(ids) => {
              updatePicks(ids);
              setQuizOpen(false);
            }}
            onCancel={picks.length > 0 ? () => setQuizOpen(false) : undefined}
          />
        ) : (
          <MyKinds picks={picks} onChange={updatePicks} onRetry={() => setQuizOpen(true)} />
        )}
      </section>

      {/* 2. 지금 넣을 수 있는 공고 */}
      <section className="mb-10">
        <h2 className="border-b-2 border-brand pb-2 text-base font-semibold text-brand">지금 넣을 수 있는 특별공급</h2>
        {notices.status === "loading" ? (
          <p className="py-4 text-sm text-muted">청약홈에서 공고를 불러오는 중…</p>
        ) : notices.status === "fail" ? (
          <p className="py-4 text-sm text-muted">분양 공고를 불러오지 못했습니다. ({notices.reason})</p>
        ) : (
          <NoticeRows list={notices.list} picks={picks ?? []} table={table} statsFailed={stats !== null && !stats.ok} />
        )}
      </section>

      {/* 3. 유형별 최근 경쟁률 */}
      <Fold label={`유형별 최근 ${SIMILAR_RULES.yearsBack}년 경쟁률 자세히 보기`}>
        {stats === null ? (
          <p className="py-3 text-sm text-muted">불러오는 중…</p>
        ) : !stats.ok ? (
          <p className="py-3 text-sm text-muted">특별공급 경쟁률을 불러오지 못했습니다. ({stats.reason})</p>
        ) : (
          <StatsTable table={stats.stats} picks={picks ?? []} fetchedAt={stats.fetchedAt} />
        )}
      </Fold>
    </div>
  );
}

// ───────────────────────── 1. 내 유형 ─────────────────────────

function MyKinds({ picks, onChange, onRetry }: { picks: SpecialKindId[]; onChange: (ids: SpecialKindId[]) => void; onRetry: () => void }) {
  const toggle = (id: SpecialKindId) => onChange(picks.includes(id) ? picks.filter((p) => p !== id) : [...picks, id]);
  return (
    <div className="pt-3">
      <div className="flex items-start justify-between gap-3">
        <p className="text-sm leading-relaxed">
          해당할 수 있는 유형: <b className="text-brand">{picks.map(label).join(" · ")}</b>
        </p>
        <button type="button" onClick={onRetry} className="shrink-0 text-sm text-brand underline underline-offset-2">
          다시 답하기
        </button>
      </div>
      <div className="mt-3 flex flex-wrap gap-1.5" aria-label="유형 직접 고르기">
        {SPECIAL_KINDS.map((k) => {
          const on = picks.includes(k.id);
          return (
            <button
              key={k.id}
              type="button"
              aria-pressed={on}
              onClick={() => toggle(k.id)}
              className={`rounded-full border px-3 py-1 text-[13px] ${on ? "border-brand bg-brand text-white" : "border-line text-muted hover:border-brand"}`}
            >
              {k.label}
            </button>
          );
        })}
      </div>
      <p className="mt-2 text-xs leading-relaxed text-muted">
        &ldquo;해당할 수 있음&rdquo;이지 자격 확정이 아니에요. 소득·자산·청약통장 조건은 공고마다 달라 입주자모집공고에서 꼭 확인하세요.
      </p>
    </div>
  );
}

type Opt<T> = [T, string];

function Quiz({ onDone, onCancel }: { onDone: (ids: SpecialKindId[]) => void; onCancel?: () => void }) {
  // 답은 이 화면에서만 쓰고 저장하지 않습니다
  const [q, setQ] = useState<SpecialQuiz>(EMPTY_QUIZ);
  const set = <K extends keyof SpecialQuiz>(k: K, v: SpecialQuiz[K]) => setQ((p) => ({ ...p, [k]: v }));
  const yesNo: Opt<boolean>[] = [
    [true, "예"],
    [false, "아니요"],
  ];
  const result = kindsFromQuiz(q);
  const answered = q.homeless !== null;

  return (
    <div className="pt-1">
      <p className="py-2 text-sm leading-relaxed text-muted">
        특별공급은 가점이 아니라 <b className="text-ink">자격</b>으로 지원해요. 몇 가지만 답하면 해당할 수 있는 유형을 알려 드려요. 답은
        저장하지 않아요.
      </p>
      <QRow label="지금 세대원 모두 집이 없나요?" hint="모든 특별공급의 기본 조건이에요">
        <Choice value={q.homeless} options={yesNo} onChange={(v) => set("homeless", v)} />
      </QRow>
      {q.homeless !== false && (
        <>
          <QRow label="결혼했나요?" hint="혼인신고일 기준">
            <Choice
              value={q.married}
              options={[
                ["no", "아니요"] as Opt<SpecialQuiz["married"]>,
                ["recent", "7년 이내"] as Opt<SpecialQuiz["married"]>,
                ["old", "7년 넘음"] as Opt<SpecialQuiz["married"]>,
              ]}
              onChange={(v) => set("married", v)}
            />
          </QRow>
          <QRow label="만 2세 이하 자녀가 있나요?" hint="임신 중도 포함">
            <Choice value={q.baby} options={yesNo} onChange={(v) => set("baby", v)} />
          </QRow>
          <QRow label="미성년 자녀는 몇 명인가요?">
            <Choice
              value={q.minors}
              options={[
                [0, "없음"],
                [1, "1명"],
                [2, "2명"],
                [3, "3명 이상"],
              ]}
              onChange={(v) => set("minors", v)}
            />
          </QRow>
          <QRow label="세대원 모두 집을 가져 본 적이 없나요?" hint="과거에 팔았어도 가졌던 적이 있으면 아니요">
            <Choice value={q.neverOwned} options={yesNo} onChange={(v) => set("neverOwned", v)} />
          </QRow>
          <QRow label="만 65세 이상 부모님을 3년 이상 모시고 있나요?" hint="같은 주민등록표에 올라 있는 경우">
            <Choice value={q.parents} options={yesNo} onChange={(v) => set("parents", v)} />
          </QRow>
        </>
      )}

      <div className="mt-4 border-l-4 border-brand py-1 pl-3 text-sm">
        {!answered ? (
          <span className="text-muted">첫 질문부터 답해 주세요.</span>
        ) : result.length === 0 ? (
          <span>
            {q.homeless === false ? "특별공급은 무주택 세대만 지원할 수 있어요." : "지금 답으로는 해당하는 유형이 없어요."} 일반공급(가점·추첨)을
            노려 보세요.
          </span>
        ) : (
          <span>
            해당할 수 있는 유형: <b className="text-brand">{result.map(label).join(" · ")}</b>
          </span>
        )}
      </div>
      <div className="mt-4 flex gap-2">
        <button
          type="button"
          disabled={result.length === 0}
          onClick={() => onDone(result)}
          className="rounded bg-brand px-4 py-2 text-sm font-medium text-white disabled:opacity-40"
        >
          이 유형으로 공고 보기
        </button>
        {onCancel && (
          <button type="button" onClick={onCancel} className="rounded border border-line px-4 py-2 text-sm">
            취소
          </button>
        )}
      </div>
    </div>
  );
}

function QRow({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-2 border-b border-line py-3 sm:flex-row sm:items-center sm:justify-between">
      <div className="text-sm">
        {label}
        {hint && <div className="text-xs text-muted">{hint}</div>}
      </div>
      {children}
    </div>
  );
}

function Choice<T>({ value, options, onChange }: { value: T | null; options: Opt<T>[]; onChange: (v: T) => void }) {
  return (
    <div className="flex shrink-0 overflow-hidden rounded border border-line text-[13px]">
      {options.map(([v, text], i) => (
        <button
          key={String(v)}
          type="button"
          aria-pressed={value === v}
          onClick={() => onChange(v)}
          className={`px-3 py-1.5 ${i > 0 ? "border-l border-line" : ""} ${value === v ? "bg-brand text-white" : "hover:bg-brand/5"}`}
        >
          {text}
        </button>
      ))}
    </div>
  );
}

// ───────────────────────── 2. 지금 넣을 수 있는 공고 ─────────────────────────

type KindLine = { id: SpecialKindId; supply: number; houseTy: string; band: BandId; stat: KindStat | null; level: "unit" | "sido" | null };
type Row = { n: Notice; lines: KindLine[]; best: number | null };

function NoticeRows({ list, picks, table, statsFailed }: { list: Notice[]; picks: SpecialKindId[]; table: StatTable | null; statsFailed: boolean }) {
  const [sort, setSort] = useState<SortKey>("date");
  const today = todayKST();
  const kinds = picks.length > 0 ? picks : SPECIAL_KINDS.map((k) => k.id);

  const rows = useMemo(() => {
    const out: Row[] = [];
    for (const n of list) {
      // 특별공급 접수가 아직 끝나지 않은 공고만
      if (n.remndr || !n.schedule.special || n.schedule.special.end < today) continue;
      const sido = shortSido(n.region);
      const lines: KindLine[] = [];
      for (const id of kinds) {
        let supply = 0;
        let top: { houseTy: string; supply: number } | null = null;
        for (const t of n.types) {
          const s = t.specialKinds?.[id] ?? 0;
          if (!s) continue;
          supply += s;
          if (!top || s > top.supply) top = { houseTy: t.type, supply: s };
        }
        if (!top) continue;
        // 배정이 가장 많은 주택형의 면적대로 과거 경쟁률을 찾음
        const area = areaOf(top.houseTy);
        const band = area === null ? "m" : bandOf(area);
        const found = table ? statFor(table, sido, n.unit, band, id) : null;
        lines.push({ id, supply, houseTy: top.houseTy, band, stat: found?.stat ?? null, level: found?.level ?? null });
      }
      if (lines.length === 0) continue;
      const rates = lines.map((l) => l.stat?.rate).filter((r): r is number => r !== null && r !== undefined);
      out.push({ n, lines, best: rates.length ? Math.min(...rates) : null });
    }
    const start = (r: Row) => r.n.schedule.special?.start ?? "9999";
    return out.sort((a, b) =>
      sort === "rate"
        ? (a.best ?? Infinity) - (b.best ?? Infinity) || start(a).localeCompare(start(b))
        : start(a).localeCompare(start(b)),
    );
  }, [list, kinds, table, today, sort]);

  if (rows.length === 0) {
    return (
      <p className="py-4 text-sm text-muted">
        {picks.length > 0 ? `지금 ${picks.map(label).join(" · ")} 물량이 있는 특별공급 접수 예정 공고가 없어요.` : "지금 특별공급 접수 예정인 공고가 없어요."}{" "}
        <Link href="/notice" className="text-brand underline underline-offset-2">
          전체 분양 공고 보기
        </Link>
      </p>
    );
  }

  return (
    <div>
      <div className="flex items-center justify-between gap-3 border-b border-line py-2 text-xs text-muted">
        <span>
          {picks.length > 0 ? `${picks.map(label).join(" · ")} 물량이 있는 ` : ""}서울·경기 공고 {rows.length}곳
        </span>
        <div className="flex shrink-0 gap-2 whitespace-nowrap">
          {(
            [
              ["date", "접수 빠른 순"],
              ["rate", "경쟁률 낮은 순"],
            ] as [SortKey, string][]
          ).map(([k, t]) => (
            <button key={k} type="button" aria-pressed={sort === k} onClick={() => setSort(k)} className={sort === k ? "font-semibold text-brand" : "hover:text-ink"}>
              {t}
            </button>
          ))}
        </div>
      </div>
      <ul>
        {rows.map(({ n, lines }) => {
          const sp = n.schedule.special!;
          const dday = Math.round((Date.parse(sp.start) - Date.parse(today)) / 86400000);
          const href = `/check?${new URLSearchParams({ no: n.houseManageNo, type: lines[0].houseTy, view: "result", from: "special" })}`;
          return (
            <li key={n.houseManageNo} className="border-b border-line py-3">
              <div className="flex items-start justify-between gap-3">
                {/* 조감도 썸네일: 직접 넣은 이미지 > 자동 수집 > 위치 지도 (ComplexThumb 공용 규칙) */}
                <ComplexThumb name={n.name} address={n.address} region={`${n.region} ${n.unit}`} />
                <div className="min-w-0 flex-1">
                  <Link href={href} className="font-medium hover:underline">
                    {n.name}
                  </Link>
                  <div className="text-xs text-muted">
                    {shortSido(n.region)} {n.unit} · 특별공급 접수 {md(sp.start)}
                    {sp.end !== sp.start ? `~${md(sp.end)}` : ""}
                    {dday > 0 ? ` · D-${dday}` : dday === 0 ? " · D-day" : " · 접수 중"}
                  </div>
                </div>
                {n.url && (
                  <a href={n.url} target="_blank" rel="noopener noreferrer" className="shrink-0 text-xs text-brand underline underline-offset-2">
                    공고문
                  </a>
                )}
              </div>
              <table className="mt-1.5 w-full text-[13px] tabular-nums">
                <tbody>
                  {lines.map((l) => (
                    <tr key={l.id}>
                      <td className="py-0.5 pr-2">{label(l.id)}</td>
                      <td className="py-0.5 pr-2 text-right whitespace-nowrap">{l.supply}세대</td>
                      <td className="w-[52%] py-0.5 text-right text-xs text-muted sm:w-[45%]">
                        {statsFailed ? (
                          "경쟁률 데이터 없음"
                        ) : !table ? (
                          "…"
                        ) : l.stat && l.stat.rate !== null ? (
                          <>
                            {l.level === "unit" ? n.unit : shortSido(n.region)} 지난 경쟁률{" "}
                            <span className={l.stat.rate < 1 ? "font-semibold text-accent-dark" : "text-ink"}>{specialRateText(l.stat.rate)}</span>
                            <span className="hidden sm:inline">
                              {" "}
                              (미달 {l.stat.short}/{l.stat.cases})
                            </span>
                          </>
                        ) : (
                          "지난 경쟁률 데이터 없음"
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </li>
          );
        })}
      </ul>
      <ul className="mt-3 space-y-0.5 text-xs leading-relaxed text-muted">
        <li>· 세대수는 공고의 주택형별 배정 세대를 더한 값이에요. 공고 이름을 누르면 배정이 가장 많은 주택형으로 가능성 확인 화면이 열려요.</li>
        <li>
          · 지난 경쟁률 = 같은 시·군·구(사례가 적으면 시·도 전체), 같은 면적대의 최근 {SIMILAR_RULES.yearsBack}년 공고에서 그 유형의 (전체 접수 ÷ 배정
          세대) 중간값. 괄호는 미달이었던 주택형 수 / 비교한 주택형 수예요.
        </li>
      </ul>
    </div>
  );
}

// ───────────────────────── 3. 유형별 최근 경쟁률 ─────────────────────────

function StatsTable({ table, picks, fetchedAt }: { table: StatTable; picks: SpecialKindId[]; fetchedAt: string }) {
  const [band, setBand] = useState<BandId>("m");
  const sidos = ["서울", "경기"];
  return (
    <div className="pt-2">
      <div className="flex flex-wrap gap-1.5 py-2">
        {SIMILAR_RULES.bands.map((b) => (
          <button
            key={b.id}
            type="button"
            aria-pressed={band === b.id}
            onClick={() => setBand(b.id)}
            className={`rounded-full border px-3 py-1 text-[13px] ${band === b.id ? "border-brand bg-brand text-white" : "border-line text-muted hover:border-brand"}`}
          >
            {b.label}
          </button>
        ))}
      </div>
      <table className="w-full text-[13px] tabular-nums">
        <thead>
          <tr className="border-b border-line text-xs text-muted">
            <th className="py-2 text-left font-normal">유형</th>
            {sidos.map((s) => (
              <th key={s} className="py-2 pl-2 text-right font-normal">
                {s} 경쟁률 (미달/전체)
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {SPECIAL_KINDS.map((k) => (
            <tr key={k.id} className={`border-b border-line ${picks.includes(k.id) ? "bg-brand/5 font-medium" : ""}`}>
              <td className="py-2 pr-2">{k.label}</td>
              {sidos.map((s) => {
                const st = table[statKey(s, "", band)]?.[k.id];
                return (
                  <td key={s} className="py-2 pl-2 text-right whitespace-nowrap">
                    {!st || st.cases === 0 ? (
                      <span className="text-muted">데이터 없음</span>
                    ) : (
                      <>
                        <span className={st.rate !== null && st.rate < 1 ? "font-semibold text-accent-dark" : ""}>{specialRateText(st.rate)}</span>
                        <span className="text-xs text-muted">
                          {" "}
                          ({st.short}/{st.cases})
                        </span>
                      </>
                    )}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
      <ul className="mt-3 space-y-0.5 text-xs leading-relaxed text-muted">
        <li>· 최근 {SIMILAR_RULES.yearsBack}년 서울·경기 아파트 공고의 주택형별 (전체 접수 ÷ 배정 세대) 중간값. 접수가 하나도 없던 공고(집계 전)는 뺐어요.</li>
        <li>· 해당지역이 먼저 뽑히지만 지역별 우선 비율이 공고마다 달라, 해당지역·기타지역 접수를 모두 더해 보수적으로 계산했어요.</li>
        <li>· 특별공급은 당첨 커트라인이 공개되지 않아 안정·도전·어려움 판정은 하지 않아요.</li>
        <li>· 출처: 한국부동산원 청약홈 특별공급 신청현황·분양정보 API ({dot(fetchedAt.slice(0, 10))} 기준).</li>
      </ul>
    </div>
  );
}
