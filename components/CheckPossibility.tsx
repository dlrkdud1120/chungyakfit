"use client";

/**
 * 당첨 가능성 확인 화면 (앱의 핵심 기능) — 고르기 → 결과 두 화면
 *  1단계(/check): 단지와 주택형 고르기. 내 가점과 거주지는 저장값을 한 줄로 보여주고 "수정"을 눌러야 입력칸이 열림
 *  2단계(/check?…&view=result): 판정 요약, 점수 위치 막대, 경쟁률, 다음에 할 수 있는 것.
 *     숫자 행과 과거 사례 표는 "판정 근거 자세히 보기"로, 특별공급 유형별 경쟁률은 "특별공급 가능성 보기"로 접어 둠
 * 판정은 비슷한 과거 사례(/api/similar)와 lib/judge.ts를 그대로 씁니다.
 */

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import type { Notice, NoticeResult } from "@/lib/applyhome";
import { FUTURE_SECTION_ID } from "@/lib/anchors";
import CalendarButton from "@/components/CalendarButton";
import FavoriteStar from "@/components/FavoriteStar";
import Fold from "@/components/Fold";
import { useMy } from "@/components/Providers";
import { favoriteFromNotice } from "@/lib/meTypes";
import ComplexThumb from "@/components/ComplexThumb";
import LocationLive from "@/components/LocationLive";
import { isPublicSupply, lotteryRule, PUBLIC_SUPPLY_NOTE, ruleText, type LotteryRule } from "@/lib/lotteryRule";
import { isShort, NO_CMPET, pickCmpet, rankText, rateShort, rateText, type CmpetRow } from "@/lib/competition";
import { judge, STABLE_LABEL, STABLE_MARGIN, VERDICT_ORDER, type Verdict } from "@/lib/judge";
import { parseMyHome, readMyHomeRaw, saveMyHome, subscribeMyHome } from "@/lib/myHome";
import { parseMyScore, readMyScoreRaw, subscribeMyScore, type SavedFuture } from "@/lib/myScore";
import SkeletonRows from "@/components/SkeletonRows";
import SpecialSupplyFold from "@/components/SpecialSupplyFold";
import type { SpecialSummary } from "@/lib/specialSupply";
import {
  areaOf,
  bandLabel,
  bandOf,
  resideFor,
  shortSido,
  shortType,
  SIDO_LIST,
  SIMILAR_RULES,
  type BandId,
  type Reside,
  type SimilarResult,
} from "@/lib/similar";

type Mode = "notice" | "manual";
type Target = { sido: string; unit: string; band: BandId; exclude?: string; houseTy?: string; label: string };
type SimilarResponse =
  | { ok: true; result: SimilarResult; targetCmpet?: CmpetRow[] | null; special?: SpecialSummary | null; fetchedAt: string; totalRows: number }
  | { ok: false; reason: string };

export default function CheckPossibility() {
  const params = useSearchParams();
  const router = useRouter();
  // 2단계(결과) 화면인지. 다른 화면에서 /check?no=… 로 들어오면 바로 결과를 보여줌
  const showResult = params.get("view") === "result" || (params.has("no") && !params.has("view"));
  const [editOpen, setEditOpen] = useState(false); // 내 가점·거주지 입력칸

  // ── 1. 내 가점 (저장값, 직접 바꿔볼 수 있음)
  const savedRaw = useSyncExternalStore(subscribeMyScore, readMyScoreRaw, () => null);
  const saved = useMemo(() => parseMyScore(savedRaw), [savedRaw]);
  const [manualScore, setManualScore] = useState("");
  const manualNum = manualScore === "" ? null : Number(manualScore);
  const myScore = manualNum !== null && !Number.isNaN(manualNum) ? manualNum : (saved?.total ?? null);

  // ── 내 거주지 (브라우저에 저장)
  const homeRaw = useSyncExternalStore(subscribeMyHome, readMyHomeRaw, () => null);
  const home = useMemo(() => parseMyHome(homeRaw), [homeRaw]);

  // ── 2. 원하는 단지
  const [mode, setMode] = useState<Mode>(params.get("unit") ? "manual" : "notice");
  const [noticeNo, setNoticeNo] = useState(params.get("no") ?? "");
  const [noticeType, setNoticeType] = useState(params.get("type") ?? "");
  const [noticeBand, setNoticeBand] = useState<BandId>("m"); // 주택형 정보가 없을 때만 사용
  const [manual, setManual] = useState<{ sido: string; unit: string; band: BandId }>(() => {
    const band = params.get("band");
    return {
      sido: params.get("sido") ?? "서울",
      unit: params.get("unit") ?? "",
      band: SIMILAR_RULES.bands.some((b) => b.id === band) ? (band as BandId) : "m",
    };
  });
  const [resideOverride, setResideOverride] = useState<Reside | null>(null);

  // 분양 공고 불러오기
  const [notices, setNotices] = useState<{ status: "loading" } | { status: "fail"; reason: string } | { status: "ok"; list: Notice[] }>({
    status: "loading",
  });
  useEffect(() => {
    let alive = true;
    fetch("/api/notices")
      .then((r) => r.json() as Promise<NoticeResult>)
      .catch((): NoticeResult => ({ ok: false, reason: "서버에 연결하지 못했습니다." }))
      .then((res) => {
        if (!alive) return;
        if (!res.ok) return setNotices({ status: "fail", reason: res.reason });
        // 가점제가 있는 일반 APT만, 공고일 최신 순
        setNotices({ status: "ok", list: res.notices.filter((n) => n.kind === "APT") });
      });
    return () => {
      alive = false;
    };
  }, []);

  const noticeList = notices.status === "ok" ? notices.list : [];
  const notice = noticeList.find((n) => n.houseManageNo === noticeNo) ?? null;

  // 로그인한 경우에만: 고른 공고를 "최근 열람한 공고"에 남김 (로그인 전에는 아무것도 보내지 않음)
  const my = useMy();
  const seenNo = showResult && mode === "notice" && notice && my.dataState === "ok" ? notice.houseManageNo : null;
  useEffect(() => {
    if (!seenNo || !notice) return;
    my.addRecent({ no: notice.houseManageNo, name: notice.name, sido: shortSido(notice.region), unit: notice.unit });
    // 공고가 바뀔 때만 기록
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [seenNo]);
  const selectedType = notice ? (notice.types.find((t) => t.type === noticeType) ?? notice.types[0] ?? null) : null;

  // 지금 고른 단지를 비교 기준으로 정리
  const target: Target | null = useMemo(() => {
    if (mode === "notice") {
      if (!notice) return null;
      const area = selectedType ? areaOf(selectedType.type) : null;
      const band = area !== null ? bandOf(area) : noticeBand;
      return {
        sido: shortSido(notice.region),
        unit: notice.unit,
        band,
        exclude: notice.houseManageNo,
        houseTy: selectedType?.type,
        label: `${notice.name}${selectedType ? ` ${shortType(selectedType.type)}` : ""}`,
      };
    }
    if (!manual.unit.trim()) return null;
    return { ...manual, unit: manual.unit.trim(), label: `${manual.sido} ${manual.unit.trim()} ${bandLabel(manual.band)}` };
  }, [mode, notice, selectedType, noticeBand, manual]);

  const autoReside: Reside | null = target && home.sido ? resideFor(home, target.sido, target.unit) : null;
  const reside = resideOverride ?? autoReside;

  // ── 3. 비슷한 사례 불러오기 (조건이 바뀔 때마다)
  // 거주지가 없어도 특별공급 정보는 볼 수 있게 단지 지역으로 대신 물어봄 (가점 판정은 거주지가 있어야 보여줌)
  const query = target
    ? new URLSearchParams({
          sido: target.sido,
          unit: target.unit,
          band: target.band,
          homeSido: home.sido || target.sido,
          homeUnit: home.sido ? home.unit : target.unit,
          ...(resideOverride ? { reside: resideOverride } : {}),
          ...(target.exclude ? { exclude: target.exclude } : {}),
          ...(target.exclude && target.houseTy ? { houseTy: target.houseTy } : {}),
          special: "1",
        }).toString()
      : null;
  const [similar, setSimilar] = useState<{ key: string; data: SimilarResponse } | null>(null);
  useEffect(() => {
    if (!query) return;
    let alive = true;
    fetch(`/api/similar?${query}`)
      .then((r) => r.json() as Promise<SimilarResponse>)
      .catch((): SimilarResponse => ({ ok: false, reason: "서버에 연결하지 못했습니다." }))
      .then((data) => {
        if (alive) setSimilar({ key: query, data });
      });
    return () => {
      alive = false;
    };
  }, [query]);
  const similarData = similar && similar.key === query ? similar.data : null;

  // 고른 단지를 주소에 담아 결과 화면으로 (브라우저 뒤로 가기를 누르면 고르기 화면으로 돌아옴)
  const canJudge = !!target && myScore !== null && !!home.sido;
  const toResult = () => {
    const qs: Record<string, string> =
      mode === "notice" && notice
        ? { no: notice.houseManageNo, ...(selectedType ? { type: selectedType.type } : {}) }
        : { sido: manual.sido, unit: manual.unit.trim(), band: manual.band };
    router.push(`/check?${new URLSearchParams({ ...qs, view: "result" })}`);
  };
  const needEdit = myScore === null || !home.sido;

  // ───────── 2단계: 결과 ─────────
  if (showResult) {
    const back = (
      <button
        type="button"
        onClick={() => router.push("/check")}
        className="shrink-0 rounded border border-line bg-white px-3 py-1.5 text-xs text-brand hover:border-brand"
      >
        다른 단지 보기
      </button>
    );
    if (!target) {
      return (
        <div>
          <Empty>{mode === "notice" && notices.status === "loading" ? "청약홈에서 공고를 불러오는 중…" : "단지를 먼저 골라 주세요."}</Empty>
          {back}
        </div>
      );
    }
    return (
      <div>
        <Result
          myScore={myScore}
          future={manualScore === "" ? (saved?.future ?? null) : null}
          hasHome={!!home.sido}
          target={target}
          reside={reside}
          data={similarData}
          waiting={!!query && !similarData}
          notice={mode === "notice" ? notice : null}
          selectedType={selectedType?.type ?? null}
          back={back}
          fromSpecial={params.get("from") === "special"}
        />
      </div>
    );
  }

  // ───────── 1단계: 고르기 ─────────
  return (
    <div>
        {/* 내 가점과 거주지: 저장된 값을 한 줄로, "수정"을 눌렀을 때만 입력칸 */}
        <div className="flex items-center justify-between gap-3 border-y border-line py-3 text-sm">
          <span className="min-w-0">
            <span className="mr-1.5 text-xs text-muted">내 가점</span>
            <b className="text-brand">{myScore !== null ? `${fmt(myScore)}점` : "없음"}</b>
            <span className="mr-1.5 ml-4 text-xs text-muted">거주지</span>
            {home.sido ? `${home.sido} ${home.unit}`.trim() : "없음"}
          </span>
          {!needEdit && (
            <button type="button" onClick={() => setEditOpen((v) => !v)} aria-expanded={editOpen} className="shrink-0 text-xs text-brand underline underline-offset-2">
              {editOpen ? "닫기" : "수정"}
            </button>
          )}
        </div>
        {(editOpen || needEdit) && (
        <div className="mb-2">
          <Row label="내 가점">
            <div className="flex items-center gap-2 text-sm">
              <input
                type="number"
                inputMode="decimal"
                step={0.5}
                min={0}
                placeholder={saved ? String(saved.total) : "점수"}
                value={manualScore}
                onChange={(e) => setManualScore(e.target.value)}
                className="w-20 rounded border border-line bg-white px-2 py-1.5 text-right tabular-nums focus:border-brand focus:outline-none"
              />
              <span>점</span>
            </div>
          </Row>
          <p className="py-2 text-xs text-muted">
            {saved ? (
              <>가점 계산에서 저장한 {saved.total}점을 씁니다. 다른 점수로 보고 싶으면 위에 넣어 보세요.</>
            ) : (
              <>
                저장된 점수가 없어요.{" "}
                <Link href="/score" className="text-brand underline">
                  가점 계산하기
                </Link>{" "}
                또는 위에 직접 넣어 보세요.
              </>
            )}
          </p>
          <Row label="거주지" hint="해당지역 구분용">
            <div className="flex gap-2">
              <select
                value={home.sido}
                onChange={(e) => saveMyHome({ ...home, sido: e.target.value })}
                className="rounded border border-line bg-white px-2 py-1.5 text-sm"
              >
                <option value="">시·도</option>
                {SIDO_LIST.map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
              <input
                value={home.unit}
                onChange={(e) => saveMyHome({ ...home, unit: e.target.value })}
                placeholder={home.sido === "서울" ? "예: 강남구" : "예: 수원시"}
                className="w-28 rounded border border-line bg-white px-2 py-1.5 text-sm focus:border-brand focus:outline-none"
              />
            </div>
          </Row>
        </div>
        )}

        <Section title="원하는 단지" className="mt-8">
          <div className="border-b border-line py-3">
            <Segment
              value={mode}
              options={[
                ["notice", "분양공고에서 고르기"],
                ["manual", "지역·면적 직접"],
              ]}
              onChange={(v) => {
                setMode(v as Mode);
                setResideOverride(null);
              }}
            />
          </div>

          {mode === "notice" ? (
            <>
              {notices.status === "loading" && <SkeletonRows label="청약홈에서 공고를 불러오는 중" rows={3} thumb={false} className="mt-2" />}
              {notices.status === "fail" && (
                <p className="py-3 text-sm text-muted">
                  공고를 불러오지 못했습니다 ({notices.reason}). &lsquo;지역·면적 직접&rsquo;으로 확인해 보세요.
                </p>
              )}
              {notices.status === "ok" && (
                <>
                  <Row label="단지">
                    <select
                      value={noticeNo}
                      onChange={(e) => {
                        setNoticeNo(e.target.value);
                        setNoticeType("");
                        setResideOverride(null);
                      }}
                      className="w-full max-w-xs rounded border border-line bg-white px-2 py-1.5 text-sm"
                    >
                      <option value="">공고를 고르세요 ({noticeList.length}건)</option>
                      {noticeList.map((n) => (
                        <option key={n.houseManageNo} value={n.houseManageNo}>
                          [{n.region} {n.unit}] {n.name}
                        </option>
                      ))}
                    </select>
                  </Row>
                  {notice && notice.types.length > 0 && (
                    <Row label="주택형">
                      <select
                        value={selectedType?.type ?? ""}
                        onChange={(e) => setNoticeType(e.target.value)}
                        className="rounded border border-line bg-white px-2 py-1.5 text-sm"
                      >
                        {notice.types.map((t) => (
                          <option key={t.type} value={t.type}>
                            {shortType(t.type)} (전용 {areaOf(t.type)?.toFixed(2)}㎡, 일반 {t.supply ?? "–"}세대)
                          </option>
                        ))}
                      </select>
                    </Row>
                  )}
                  {notice && notice.types.length === 0 && (
                    <Row label="면적대" hint="주택형 정보를 못 불러와 직접 선택">
                      <BandSelect value={noticeBand} onChange={setNoticeBand} />
                    </Row>
                  )}
                  {notice && (
                    <p className="py-2 text-xs text-muted">
                      {notice.address} · 접수 {dot(notice.receiptStart)} ~ {dot(notice.receiptEnd)}
                      {notice.url && (
                        <>
                          {" · "}
                          <a href={notice.url} target="_blank" rel="noopener noreferrer" className="text-brand underline">
                            청약홈 공고
                          </a>
                        </>
                      )}
                    </p>
                  )}
                </>
              )}
            </>
          ) : (
            <>
              <Row label="지역">
                <div className="flex gap-2">
                  <select
                    value={manual.sido}
                    onChange={(e) => setManual({ ...manual, sido: e.target.value })}
                    className="rounded border border-line bg-white px-2 py-1.5 text-sm"
                  >
                    {SIDO_LIST.map((s) => (
                      <option key={s}>{s}</option>
                    ))}
                  </select>
                  <input
                    value={manual.unit}
                    onChange={(e) => setManual({ ...manual, unit: e.target.value })}
                    placeholder={manual.sido === "서울" ? "예: 송파구" : "예: 화성시"}
                    className="w-28 rounded border border-line bg-white px-2 py-1.5 text-sm focus:border-brand focus:outline-none"
                  />
                </div>
              </Row>
              <Row label="면적대">
                <BandSelect value={manual.band} onChange={(b) => setManual({ ...manual, band: b })} />
              </Row>
            </>
          )}

          {target && reside && (
            <Row label="이 단지에서 나는" hint={resideOverride ? "직접 선택함" : "거주지로 자동 판단"}>
              <select
                value={reside}
                onChange={(e) => setResideOverride(e.target.value as Reside)}
                className="rounded border border-line bg-white px-2 py-1.5 text-sm"
              >
                <option>해당지역</option>
                {target.sido === "경기" && <option>기타경기</option>}
                <option>기타지역</option>
              </select>
            </Row>
          )}
        </Section>

        {!canJudge && (
          <p className="mb-2 text-xs text-accent-dark">
            {myScore === null ? "내 가점을 넣어 주세요." : !home.sido ? "거주지를 골라 주세요." : "단지(또는 지역과 면적대)를 골라 주세요."}
          </p>
        )}
        <button
          type="button"
          disabled={!canJudge}
          onClick={toResult}
          className="w-full rounded bg-brand py-2.5 text-sm font-semibold text-white hover:bg-brand/90 disabled:bg-line disabled:text-muted"
        >
          판정 보기
        </button>
    </div>
  );
}

// ───────────────────────── 결과 ─────────────────────────

type Stats = { min: number; avg: number; max: number };

/** 판정별 색: 왼쪽 세로선과 판정 글자 */
const TONE: Record<Verdict, { line: string; text: string }> = {
  안정: { line: "bg-ok", text: "text-ok" },
  도전: { line: "bg-accent", text: "text-accent-dark" },
  어려움: { line: "bg-bad", text: "text-bad" },
};

/** 판정을 한 문장으로 풀기 (판정 자체는 lib/judge.ts가 정함) */
function verdictSentence(verdict: Verdict, my: number, s: Stats): string {
  if (verdict === "어려움") return `비슷한 사례의 최저 당첨 가점보다 ${fmt(round1(s.min - my))}점 낮아요`;
  const line = s.avg + STABLE_MARGIN; // 안정선 (lib/judge.ts)
  if (verdict === "도전") return `최저 당첨 가점은 넘지만 안정선(${STABLE_LABEL})보다 ${fmt(round1(line - my))}점 낮아요`;
  const diff = round1(my - line);
  return diff === 0 ? `안정선(${STABLE_LABEL})과 같아요` : `안정선(${STABLE_LABEL})보다 ${fmt(diff)}점 높아요`;
}

function Result({
  myScore,
  future,
  hasHome,
  target,
  reside,
  data,
  waiting,
  notice,
  selectedType,
  back,
  fromSpecial,
}: {
  myScore: number | null;
  future: SavedFuture[] | null;
  hasHome: boolean;
  target: Target | null;
  reside: Reside | null;
  data: SimilarResponse | null;
  waiting: boolean;
  notice: Notice | null;
  selectedType: string | null;
  back: React.ReactNode; // "다른 단지 보기" 버튼
  fromSpecial: boolean; // 특별공급 탭에서 들어온 경우 특별공급 접기를 펼친 채로 보여줌
}) {
  // 맨 위: 고른 단지 이름과 "다른 단지 보기"
  const head = (basis?: string) => (
    <div className="flex items-start justify-between gap-3 border-b border-line pb-3">
      <div className="min-w-0">
        <div className="font-medium">{target?.label}</div>
        {basis && <div className="mt-0.5 text-xs text-muted">비교 기준: {basis}</div>}
      </div>
      {back}
    </div>
  );
  const note = (text: React.ReactNode) => (
    <div>
      {head()}
      <Empty>{text}</Empty>
    </div>
  );
  if (!target) return null;
  // 공공분양(국민주택)은 가점제가 아니므로 판정하지 않음
  const isPublic = !!notice && isPublicSupply(notice.supplyKind);
  // 가점이나 거주지가 없거나 공공분양이면 일반공급 판정 대신 안내 한 줄 + 특별공급 정보만 (특별공급은 가점과 상관없음)
  if (myScore === null || !hasHome || isPublic) {
    return (
      <div>
        {head()}
        {notice && (
          <div className="mt-3">
            <ComplexThumb name={notice.name} address={notice.address} region={`${notice.region} ${notice.unit}`} size="wide" />
          </div>
        )}
        <p className="mt-4 border-l-4 border-line py-1 pl-3 text-sm text-muted">
          {isPublic ? (
            PUBLIC_SUPPLY_NOTE
          ) : myScore === null ? (
            <>
              일반공급 가점제 판정은 내 가점이 있어야 볼 수 있어요.{" "}
              <Link href="/score" className="text-brand underline">
                가점 계산하기 →
              </Link>
            </>
          ) : (
            "거주지 시·도를 고르면 일반공급 가점제 판정도 볼 수 있어요. 해당지역·기타지역에 따라 비교할 당첨 가점이 달라집니다."
          )}
        </p>
        {waiting ? (
          <Empty>청약홈에서 특별공급 신청현황을 찾는 중… (처음엔 몇 초 걸릴 수 있어요)</Empty>
        ) : data && !data.ok ? (
          <Empty>{`특별공급 정보를 불러오지 못했습니다. (${data.reason})`}</Empty>
        ) : data ? (
          <SpecialSupplyFold
            summary={data.special}
            hasTarget={!!(target.exclude && target.houseTy)}
            fetchedAt={data.fetchedAt}
            defaultOpen
          />
        ) : null}
      </div>
    );
  }
  if (waiting) return note("청약홈 과거 당첨 가점에서 비슷한 사례를 찾는 중… (처음엔 몇 초 걸릴 수 있어요)");
  if (!data) return null;
  if (!data.ok) return note(`과거 당첨 가점을 불러오지 못했습니다. (${data.reason})`);

  const { result } = data;
  const areaText = result.level === "sido" ? `${target.sido} 전체` : `${target.sido} ${target.unit}`;
  const basis = `${areaText} · ${bandLabel(target.band)} · 최근 ${SIMILAR_RULES.yearsBack}년 · ${reside}`;
  const stats = result.stats;
  const judgement = stats ? judge(myScore, stats) : null;
  const passed = result.cases.filter((c) => c.min !== null && myScore >= c.min).length;
  // 원하는 단지 주택형의 청약 경쟁률 (분양공고에서 고른 경우만. 판정에는 쓰지 않는 참고 정보)
  const myCmpet = target.houseTy ? pickCmpet(data.targetCmpet, reside) : null;

  // 최저 당첨 가점과의 차이가 작은 사례부터
  const cases = [...result.cases].sort(
    (a, b) => Math.abs(myScore - (a.min ?? 0)) - Math.abs(myScore - (b.min ?? 0)) || b.noticeDate.localeCompare(a.noticeDate),
  );

  return (
    <div>
      {head(basis)}
      {notice && (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-line py-2">
          <CalendarButton notice={notice} />
          <FavoriteStar item={favoriteFromNotice(notice, selectedType)} label />
        </div>
      )}

      {/* 단지 대표 이미지: 직접 넣은 조감도 > 분양 홈페이지 대표 이미지 > 위치 지도 */}
      {notice && (
        <div className="mt-3">
          <ComplexThumb
            name={notice.name}
            address={notice.address}
            region={`${notice.region} ${notice.unit}`}
            size="wide"
          />
        </div>
      )}

      {/* 판정 요약 + 점수 위치 막대 */}
      {judgement && stats ? (
        <>
          <div className="mt-4 flex gap-3">
            <span className={`w-1 shrink-0 ${TONE[judgement.verdict].line}`} aria-hidden />
            <div className="py-0.5">
              <p className={`text-lg leading-tight font-bold ${TONE[judgement.verdict].text}`}>{judgement.verdict}</p>
              <p className="mt-1 text-sm">{verdictSentence(judgement.verdict, myScore, stats)}</p>
            </div>
          </div>
          <PositionBar my={myScore} stats={stats} />
        </>
      ) : (
        <p className="mt-4 border-l-4 border-line py-1 pl-3 text-sm text-muted">
          {target.sido} 전체에서도 같은 면적대의 사례가 {SIMILAR_RULES.minCases}개보다 적어 판정하지 않았어요. 면적대를 바꾸거나
          청약홈 공고를 직접 확인해 보세요.
        </p>
      )}

      {/* 경쟁률 (분양공고에서 고른 경우만. 판정에는 쓰지 않는 참고 정보) */}
      {target.houseTy && (
        <table className="mt-2 w-full border-t border-line text-sm tabular-nums">
          <tbody>
                <NumRow
                  label="이 주택형 경쟁률"
                  note={
                    myCmpet
                      ? `${isShort(myCmpet) ? "미달이면 순위 안에만 들면 당첨될 수 있어요 · " : ""}접수 ${myCmpet.req ?? "–"}건 / 공급 ${myCmpet.supply ?? "–"}세대`
                      : "아직 접수 전이거나 청약홈에 경쟁률이 없어요"
                  }
                  value={
                    myCmpet ? (
                      <>
                        <span className={isShort(myCmpet) ? "font-semibold text-accent-dark" : ""}>{rateText(myCmpet)}</span>
                        <span className="block text-xs text-muted sm:ml-1 sm:inline">({rankText(myCmpet)})</span>
                      </>
                    ) : (
                      <span className="text-muted">{NO_CMPET}</span>
                    )
                  }
                />
          </tbody>
        </table>
      )}

      {/* 입지 점수 (분양공고에서 고른 경우만. 판정에는 쓰지 않는 참고 정보) */}
      {notice && (
        <table className={`${target.houseTy ? "" : "mt-2 border-t border-line "}w-full text-sm`}>
          <tbody>
            <LocationLive name={notice.name} address={notice.address} region={`${notice.region} ${notice.unit}`} />
          </tbody>
        </table>
      )}

      {/* 다음에 할 수 있는 것 */}
      {judgement && stats && (
        <NextSteps verdict={judgement.verdict} my={myScore} stats={stats} future={future} target={target} notice={notice} cases={result.cases} />
      )}

      {/* 특별공급 유형별 배정·경쟁률 (참고 정보, 판정에는 쓰지 않음) */}
      <SpecialSupplyFold
        summary={data.special}
        hasTarget={!!(target.exclude && target.houseTy)}
        fetchedAt={data.fetchedAt}
        defaultOpen={fromSpecial}
      />

      {/* 숫자 행 전체와 과거 사례 표는 접어 둠 */}
      <Fold label="판정 근거 자세히 보기" className="mt-0">
        {notice && (
          <div className="border-b border-line py-3">
            <ComplexThumb name={notice.name} address={notice.address} region={`${notice.region} ${notice.unit}`} size="lg" />
          </div>
        )}
        {result.level === "sido" && (
          <p className="border-b border-line py-2 text-xs text-muted">
            {target.unit}에는 비슷한 사례가 {SIMILAR_RULES.minCases}개보다 적어 {target.sido} 전체로 넓혀 비교했습니다.
          </p>
        )}
        {stats && (
          <table className="w-full text-sm tabular-nums">
            <tbody>
              <NumRow label="내 가점" value={`${fmt(myScore)}점`} strong />
              <NumRow
                label="평균 당첨 가점"
                note={`사례 ${result.cases.length}개의 평균 당첨 가점을 줄 세운 중간값`}
                value={`${fmt(stats.avg)}점`}
              />
              <NumRow
                label="최저 당첨 가점"
                note={`사례 ${result.cases.length}개의 최저 당첨 가점을 줄 세운 중간값`}
                value={`${fmt(stats.min)}점`}
              />
              <NumRow
                label={`비슷한 사례 ${result.cases.length}개 중 내 점수로 당첨선을 넘은 곳`}
                note="당첨선 = 그 사례의 최저 당첨 가점"
                value={`${passed}개`}
              />
            </tbody>
          </table>
        )}

        {cases.length > 0 && (
          <>
            <h3 className="mt-6 border-b-2 border-brand pb-2 text-sm font-semibold text-brand">
              {stats ? "판정에 쓴" : "찾은"} 과거 사례 {cases.length}개 (단지 {result.complexCount}곳)
            </h3>
          <table className="w-full text-[13px] tabular-nums">
            <thead>
              <tr className="border-b border-line text-xs text-muted">
                <th className="py-2 text-left font-normal">단지 · 주택형</th>
                <th className="py-2 pl-2 text-right font-normal">최저</th>
                <th className="py-2 pl-2 text-right font-normal">평균</th>
                <th className="hidden py-2 text-right font-normal sm:table-cell">최고</th>
                <th className="py-2 pl-2 text-right font-normal">경쟁률</th>
                <th className="py-2 pl-2 text-right font-normal">최저와 차이</th>
              </tr>
            </thead>
            <tbody>
              {cases.map((c) => {
                const diff = c.min === null ? null : round1(myScore - c.min);
                const cm = pickCmpet(c.cmpet, c.reside);
                return (
                  <tr key={`${c.no}-${c.houseTy}`} className="border-b border-line align-top">
                    <td className="py-2 pr-2">
                      {c.url ? (
                        <a href={c.url} target="_blank" rel="noopener noreferrer" className="hover:underline">
                          {c.name}
                        </a>
                      ) : (
                        c.name
                      )}{" "}
                      <span className="text-muted">{shortType(c.houseTy)}</span>
                      <div className="text-xs text-muted">
                        {c.unit} · 공고 {dot(c.noticeDate)} · {c.reside}
                      </div>
                    </td>
                    <td className="py-2 pl-2 text-right">{val(c.min)}</td>
                    <td className="py-2 pl-2 text-right">{val(c.avg)}</td>
                    <td className="hidden py-2 text-right sm:table-cell">{val(c.max)}</td>
                    <td
                      className={`py-2 pl-2 text-right whitespace-nowrap ${!cm ? "text-muted" : isShort(cm) ? "font-semibold text-accent-dark" : ""}`}
                      title={cm ? `${rateText(cm)} (${rankText(cm)})` : NO_CMPET}
                    >
                      {rateShort(cm)}
                    </td>
                    <td className={`py-2 text-right font-semibold ${diff === null ? "text-muted" : diff >= 0 ? "text-ok" : "text-bad"}`}>
                      {diff === null ? "–" : diff > 0 ? `+${fmt(diff)}` : fmt(diff)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          </>
        )}

        <ul className="mt-4 space-y-0.5 text-xs leading-relaxed text-muted">
          <li>· 경쟁률은 1순위 내 거주 구분 기준(없으면 1순위 해당지역)이고, 판정에는 쓰지 않는 참고 정보예요. – 는 경쟁률 정보 없음.</li>
          <li>· 해당지역 범위와 우선공급 비율은 공고마다 다릅니다. 정확한 구분은 입주자모집공고에서 확인하세요.</li>
          <li>· 출처: 한국부동산원 청약홈 당첨가점·경쟁률·분양정보 API ({dot(data.fetchedAt.slice(0, 10))} 기준).</li>
          <li>· 판정 방식(안정·도전·어려움)은 단지 비교와 같습니다. 평균·최저는 위 숫자의 중간값을 쓰고, 안정선은 평균에 {STABLE_MARGIN}점을 더한 값이에요 (과거 당첨가점으로 검증해 정함).</li>
          <li>· 과거 결과는 다음 분양을 보장하지 않습니다. 분양가, 입지, 공급 물량, 규제가 달라지면 커트라인도 달라집니다.</li>
        </ul>
      </Fold>
    </div>
  );
}

/** 0점부터 사례 최고 당첨 가점보다 조금 높은 곳까지, 최저 미만(회색)·최저~안정선(주황)·안정선 이상(초록). 안정선 = 평균 + STABLE_MARGIN */
function PositionBar({ my, stats }: { my: number; stats: Stats }) {
  const hi = Math.ceil((Math.max(stats.max, my) + 3) / 5) * 5;
  const pos = (n: number) => Math.min(Math.max(n / hi, 0), 1) * 100;
  const pMin = pos(stats.min);
  const stable = stats.avg + STABLE_MARGIN;
  const pAvg = pos(stable);
  const pMy = pos(my);
  // 최저·평균 눈금이 가까우면 글자를 두 줄로 나눠 겹치지 않게
  const twoRows = pAvg - pMin < 22;
  // 다음 기준선까지 남은 점수 (표시용 뺄셈만, 판정은 judge.ts 결과 그대로)
  const gap = my < stats.min ? { to: stats.min, name: "최저" } : my < stable ? { to: stable, name: "안정선" } : null;
  const gapText = gap ? `${gap.name}까지 ${fmt(round1(gap.to - my))}점` : `안정선보다 ${fmt(round1(my - stable))}점 위`;

  return (
    <div
      className="mt-4 mb-2"
      role="img"
      aria-label={`최저 ${fmt(stats.min)}점, 안정선(${STABLE_LABEL}) ${fmt(stable)}점, 내 점수 ${fmt(my)}점, ${gapText}`}
    >
      <div className={`relative text-[11px] text-muted tabular-nums ${twoRows ? "h-8" : "h-4"}`}>
        <TickLabel pos={pMin} side="end" top={0}>
          최저 {fmt(stats.min)}
        </TickLabel>
        <TickLabel pos={pAvg} side="start" top={twoRows ? 16 : 0}>
          안정선 {fmt(stable)}
        </TickLabel>
      </div>
      <div className="relative h-1.5">
        <span className="absolute bottom-0 h-1.5 w-px bg-muted" style={{ left: `${pMin}%` }} />
        <span className="absolute bottom-0 h-1.5 w-px bg-muted" style={{ left: `${pAvg}%` }} />
      </div>
      {/* 배경 구간(최저 미만·최저~안정선·안정선 이상)은 옅게, 그 위에 내 점수 막대를 0점부터 겹쳐 그림 */}
      <div className="relative h-3 overflow-hidden rounded-sm bg-line">
        <div className="absolute inset-y-0 bg-accent/45" style={{ left: `${pMin}%`, width: `${pAvg - pMin}%` }} />
        <div className="absolute inset-y-0 right-0 bg-ok/45" style={{ left: `${pAvg}%` }} />
        <div className="bar-grow absolute inset-y-[3px] left-0 rounded-[1px] bg-ink" style={{ width: `${pMy}%` }} />
        {/* 다음 기준까지 모자란 만큼 (어려움 → 최저, 도전 → 안정선). 넘었으면 표시 안 함 */}
        {gap && (
          <div
            className="absolute inset-y-[3px] border-y border-r border-dashed border-ink/60"
            style={{ left: `${pMy}%`, width: `${pos(gap.to) - pMy}%` }}
          />
        )}
      </div>
      <div className="relative h-8 text-[11px] tabular-nums">
        <span
          className="absolute top-1 h-0 w-0 -translate-x-1/2 border-x-[5px] border-b-[7px] border-x-transparent border-b-ink"
          style={{ left: `${pMy}%` }}
        />
        <span
          className={`absolute top-3.5 font-semibold whitespace-nowrap ${pMy >= 22 && pMy <= 78 ? "-translate-x-1/2" : ""}`}
          style={pMy < 22 ? { left: 0 } : pMy > 78 ? { right: 0 } : { left: `${pMy}%` }}
        >
          내 점수 {fmt(my)}
          <span className="font-normal text-muted"> · {gapText}</span>
        </span>
      </div>
    </div>
  );
}

/** side="end": 글자가 눈금에서 끝남(왼쪽에 놓임), side="start": 눈금에서 시작. 막대 끝에 닿으면 안쪽으로 붙임 */
function TickLabel({ pos, side, top, children }: { pos: number; side: "start" | "end"; top: number; children: React.ReactNode }) {
  let style: React.CSSProperties;
  if (side === "end") style = pos < 14 ? { left: 0 } : { right: `${100 - pos}%` };
  else style = pos > 80 ? { right: 0 } : { left: `${pos}%` };
  return (
    <span className="absolute px-0.5 whitespace-nowrap" style={{ ...style, top }}>
      {children}
    </span>
  );
}

function NumRow({
  label,
  note,
  value,
  strong = false,
}: {
  label: string;
  note?: string;
  value: React.ReactNode;
  strong?: boolean;
}) {
  return (
    <tr className="border-b border-line align-top">
      <td className="py-2.5 pr-3">
        {label}
        {note && <div className="text-xs text-muted">{note}</div>}
      </td>
      <td className="py-2.5 text-right whitespace-nowrap">{strong ? <b className="text-brand">{value}</b> : value}</td>
    </tr>
  );
}

// ───────────────────────── 다음에 할 수 있는 것 ─────────────────────────

function NextSteps({
  verdict,
  my,
  stats,
  future,
  target,
  notice,
  cases,
}: {
  verdict: Verdict;
  my: number;
  stats: Stats;
  future: SavedFuture[] | null;
  target: Target;
  notice: Notice | null;
  cases: SimilarResult["cases"];
}) {
  const items: React.ReactNode[] = [];

  if (verdict === "어려움") {
    // 1) 같은 단지의 추첨제 물량
    // 제도상 비율(lib/lotteryRule.ts)로 이 주택형과, 같은 단지에서 추첨 비율이 가장 높은 주택형을 알려줌
    const ruleOf = (houseTy: string) =>
      notice ? lotteryRule({ supplyKind: notice.supplyKind, regulations: notice.regulations, sido: target.sido, area: areaOf(houseTy), remndr: notice.remndr }) : null;
    const mine = target.houseTy ? ruleOf(target.houseTy) : null;
    const best = (notice?.types ?? [])
      .map((t) => ({ t, r: ruleOf(t.type) }))
      .filter((x): x is { t: (typeof x)["t"]; r: Extract<LotteryRule, { kind: "ratio" }> } => x.r?.kind === "ratio")
      .sort((a, b) => b.r.lottery - a.r.lottery)[0];
    items.push(
      <>
        가점만으로는 어려우니 <b>추첨제 물량</b>을 노려볼 수 있어요.{" "}
        {mine && <>이 주택형은 제도상 {ruleText(mine)}{mine.kind === "ratio" ? "이에요" : ""}. </>}
        {best && mine?.kind === "ratio" && best.r.lottery > mine.lottery && (
          <>
            같은 단지에서는 {shortType(best.t.type)}(추첨 {best.r.lottery}%)이 추첨 비율이 가장 높아요.{" "}
          </>
        )}
        {!mine && "주택형별 추첨제 세대수는 청약홈 데이터에 없어 공고문에서 확인해야 해요. "}
        {notice?.url ? <ExtLink href={notice.url}>청약홈 공고문 보기</ExtLink> : <InLink href="/notice">분양 공고 보기</InLink>}
      </>,
    );
    // 2) 특별공급 (가점과 별도로 자격으로 지원)
    items.push(
      <>
        신혼부부 · 생애최초 · 신생아 같은 <b>특별공급</b> 자격이 되면 가점과 상관없이 따로 지원할 수 있어요. 아래 &lsquo;특별공급 가능성
        보기&rsquo;에서 유형별 경쟁률을 확인하세요.
      </>,
    );
    // 3) 미래 점수로 언제 도전이 되는지
    if (future && future.length > 0) {
      const better = future
        .map((f) => ({ f, j: judge(f.total, stats) }))
        .find((x) => x.j && VERDICT_ORDER[x.j.verdict] < VERDICT_ORDER["어려움"]);
      const last = future[future.length - 1];
      items.push(
        <>
          {better ? (
            <>
              지금 입력 그대로면 <b>{better.f.years}년 뒤 {fmt(better.f.total)}점</b>으로 {better.j!.verdict} 단계가 돼요.{" "}
            </>
          ) : (
            <>
              {last.years}년 뒤 {fmt(last.total)}점이어도 아직 어려움이에요. 최저 당첨 가점까지 {fmt(round1(stats.min - last.total))}점이 더 필요해요.{" "}
            </>
          )}
          <InLink href={`/compare#${FUTURE_SECTION_ID}`}>미래 점수 예측 보기</InLink>
        </>,
      );
    } else {
      items.push(
        <>
          가점 계산에서 점수를 저장하면 몇 년 뒤 도전 단계가 되는지 알려드려요. <InLink href="/score">가점 계산하기</InLink>
        </>,
      );
    }
  }

  if (verdict === "도전") {
    // 같은 비교 기준의 과거 사례 중 내 점수가 안정선(평균 + STABLE_MARGIN) 이상(=안정)인 곳
    const safe = cases.filter((c) => c.avg !== null && my >= c.avg + STABLE_MARGIN).slice(0, 3);
    const compareHref = `/compare?${new URLSearchParams({ sido: target.sido, verdict: "안정" })}`;
    items.push(
      safe.length > 0 ? (
        <>
          비슷한 지역에서 내 점수로 <b>안정</b>이던 곳:{" "}
          {safe.map((c) => `${c.name} ${shortType(c.houseTy)}(평균 ${fmt(c.avg!)})`).join(", ")}.{" "}
          <InLink href={compareHref}>{target.sido} 안정 단지 모두 보기</InLink>
        </>
      ) : (
        <>
          같은 조건의 과거 사례 중에는 안정인 곳이 없어요. <InLink href={compareHref}>{target.sido}에서 안정인 단지 찾아보기</InLink>
        </>
      ),
    );
  }

  if (verdict === "안정") {
    items.push(
      notice?.url ? (
        <>
          비슷한 사례 기준으로는 해볼 만해요. 접수 일정과 자격 조건을 확인하세요. <ExtLink href={notice.url}>청약홈 공고 보기</ExtLink>
        </>
      ) : (
        <>
          비슷한 사례 기준으로는 해볼 만해요. 이 지역의 다가오는 공고를 확인하세요. <InLink href="/notice">분양 공고 보기</InLink>
        </>
      ),
    );
  }

  return (
    <>
      <h3 className="mt-6 border-b-2 border-brand pb-2 text-sm font-semibold text-brand">다음에 할 수 있는 것</h3>
      <ul>
        {items.map((it, i) => (
          <li key={i} className="border-b border-line py-2.5 text-sm leading-relaxed">
            {it}
          </li>
        ))}
      </ul>
    </>
  );
}

function InLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link href={href} className="whitespace-nowrap text-brand underline underline-offset-2">
      {children} →
    </Link>
  );
}

function ExtLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className="whitespace-nowrap text-brand underline underline-offset-2">
      {children} ↗
    </a>
  );
}

// ───────────────────────── 작은 부품 ─────────────────────────

function Section({ title, children, className = "" }: { title: string; children: React.ReactNode; className?: string }) {
  return (
    <section className={`mb-6 ${className}`}>
      <h2 className="border-b-2 border-brand pb-2 text-sm font-semibold text-brand">{title}</h2>
      {children}
    </section>
  );
}

function Row({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-2 border-b border-line py-3 sm:flex-row sm:items-center sm:justify-between">
      <div className="shrink-0 text-sm">
        {label}
        {hint && <span className="ml-2 text-xs text-muted">{hint}</span>}
      </div>
      <div className="min-w-0">{children}</div>
    </div>
  );
}

function Segment({ value, options, onChange }: { value: string; options: [string, string][]; onChange: (v: string) => void }) {
  return (
    <div className="inline-flex overflow-hidden rounded border border-line text-sm">
      {options.map(([v, label]) => (
        <button
          key={v}
          type="button"
          onClick={() => onChange(v)}
          className={`border-l border-line px-3 py-1.5 first:border-l-0 ${value === v ? "bg-brand text-white" : "bg-white hover:bg-brand/5"}`}
        >
          {label}
        </button>
      ))}
    </div>
  );
}

function BandSelect({ value, onChange }: { value: BandId; onChange: (b: BandId) => void }) {
  return (
    <select
      value={value}
      onChange={(e) => onChange(e.target.value as BandId)}
      className="rounded border border-line bg-white px-2 py-1.5 text-sm"
    >
      {SIMILAR_RULES.bands.map((b) => (
        <option key={b.id} value={b.id}>
          {b.label}
        </option>
      ))}
    </select>
  );
}

function Empty({ children }: { children: React.ReactNode }) {
  return <p className="py-4 text-sm leading-relaxed text-muted">{children}</p>;
}

const fmt = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1));
const val = (n: number | null) => (n === null ? "–" : fmt(n));
const dot = (d: string | null) => (d ? d.replaceAll("-", ".") : "–");
const round1 = (n: number) => Math.round(n * 10) / 10;
