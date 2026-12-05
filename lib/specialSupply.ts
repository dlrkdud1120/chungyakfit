/**
 * 특별공급 유형별 배정 세대·접수 건수와 경쟁률 (화면·서버 공용, 파일 읽기 없음)
 *
 * 청약홈 "특별공급 신청현황" API(ApplyhomeInfoCmpetRtSvc/v1/getAPTSpsplyReqstStus)의 실제 응답 필드
 * (공공데이터포털 명세 확인, 2026.12.05)
 *   {유형}_HSHLDCO               배정세대수        예: NWWDS_NMTW_HSHLDCO = 신혼부부 배정세대수
 *   CRSPAREA_{유형}_CNT          해당지역 접수건수
 *   CTPRVN_{유형}_CNT            기타경기 접수건수
 *   ETC_AREA_{유형}_CNT          기타지역 접수건수
 *   유형 코드: NWBB_NWBBSHR 신생아, NWWDS_NMTW 신혼부부, LFE_FRST 생애최초, MNYCH 다자녀,
 *             OPS 노부모(배정세대는 OLD_PARNTS_SUPORT_HSHLDCO), YGMN 청년
 *   기관추천·이전기관은 기관의 추천을 받아야 해서 여기서는 다루지 않습니다.
 *
 * 특별공급은 가점제처럼 공개된 당첨 커트라인이 없어서 "판정" 대신 비슷한 과거 단지의 경쟁률만 보여줍니다.
 * 판정 로직(lib/judge.ts)과는 무관한 참고 정보입니다.
 */

export const SPECIAL_KINDS = [
  {
    id: "newborn",
    label: "신생아",
    code: "NWBB_NWBBSHR",
    supplyField: "NWBB_NWBBSHR_HSHLDCO",
    hint: "어린 자녀(신생아)가 있는 무주택 가구",
  },
  {
    id: "newlywed",
    label: "신혼부부",
    code: "NWWDS_NMTW",
    supplyField: "NWWDS_NMTW_HSHLDCO",
    hint: "혼인 기간이 짧은 무주택 부부",
  },
  {
    id: "first",
    label: "생애최초",
    code: "LFE_FRST",
    supplyField: "LFE_FRST_HSHLDCO",
    hint: "세대원 모두 집을 가져 본 적 없는 경우",
  },
  {
    id: "multichild",
    label: "다자녀",
    code: "MNYCH",
    supplyField: "MNYCH_HSHLDCO",
    hint: "미성년 자녀가 여럿인 무주택 가구",
  },
  {
    id: "parents",
    label: "노부모 부양",
    code: "OPS",
    supplyField: "OLD_PARNTS_SUPORT_HSHLDCO",
    hint: "만 65세 이상 부모님을 모시는 무주택 세대주",
  },
  {
    id: "youth",
    label: "청년",
    code: "YGMN",
    supplyField: "YGMN_HSHLDCO",
    hint: "주로 공공분양에만 있는 유형",
  },
] as const;

export type SpecialKindId = (typeof SPECIAL_KINDS)[number]["id"];

/** 한 유형의 배정 세대와 거주 구분별 접수 건수 */
export type KindCount = {
  supply: number | null;
  local: number | null;
  gyeonggi: number | null;
  other: number | null;
};

/** 한 공고·주택형의 특별공급 현황 */
export type SpecialRow = { kinds: Record<SpecialKindId, KindCount> };

/** 화면에 보낼 요약: 유형별 이 주택형 배정 세대·경쟁률과 비슷한 과거 단지 경쟁률 */
export type KindSummary = {
  supply: number | null; // 이 주택형 배정 세대 (데이터 없으면 null)
  rate: number | null; // 이 주택형 경쟁률 (접수 전이면 null)
  similarCases: number; // 비교한 과거 사례 수 (그 유형 배정이 있는 주택형만)
  similarRate: number | null; // 과거 사례 경쟁률의 중간값
  similarShort: number; // 과거 사례 중 접수가 배정보다 적었던(미달) 곳 수
};
export type SpecialSummary = Record<SpecialKindId, KindSummary>;

type Raw = Record<string, unknown>;

function num(v: unknown): number | null {
  if (v === null || v === undefined || String(v).trim() === "") return null;
  const n = Number(String(v).replace(/,/g, ""));
  return Number.isFinite(n) ? n : null;
}

/** API 한 줄 → SpecialRow */
export function parseSpecialRow(r: Raw): SpecialRow {
  const kinds = {} as Record<SpecialKindId, KindCount>;
  for (const k of SPECIAL_KINDS) {
    kinds[k.id] = {
      supply: num(r[k.supplyField]),
      local: num(r[`CRSPAREA_${k.code}_CNT`]),
      gyeonggi: num(r[`CTPRVN_${k.code}_CNT`]),
      other: num(r[`ETC_AREA_${k.code}_CNT`]),
    };
  }
  return { kinds };
}

/**
 * 경쟁 건수 = 해당지역 + 기타경기 + 기타지역 접수 전부
 * 특별공급도 해당지역이 먼저 뽑히지만, 지역별 우선 비율(예: 경기 대규모 택지 30·20·50%)이 공고마다 달라
 * 거주 구분별로 나누면 경쟁률을 실제보다 낮게 잡을 수 있습니다. 그래서 전체 접수로 보수적으로 계산합니다.
 */
export function competitors(c: KindCount): number | null {
  const parts = [c.local, c.gyeonggi, c.other];
  if (parts.every((p) => p === null)) return null;
  return parts.reduce<number>((sum, p) => sum + (p ?? 0), 0);
}

/** 경쟁률 = 전체 접수 건수 ÷ 배정 세대. 배정이 없거나 접수 정보가 없으면 null */
export function rateOf(c: KindCount): number | null {
  const req = competitors(c);
  if (!c.supply || c.supply <= 0 || req === null) return null;
  return req / c.supply;
}

/** 모든 유형의 접수가 0이면 아직 접수 전(또는 집계 전)으로 봅니다. 이때 경쟁률을 "미달"로 보이지 않게 함 */
export function hasApplications(row: SpecialRow): boolean {
  return SPECIAL_KINDS.some((k) => (competitors(row.kinds[k.id]) ?? 0) > 0);
}

const median = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
};

/**
 * target: 원하는 단지 주택형의 현황(없으면 null)
 * cases: 가점 판정에 쓴 비슷한 과거 사례(공고·주택형)의 특별공급 현황
 */
export function summarizeSpecial(
  target: SpecialRow | null,
  cases: SpecialRow[],
): SpecialSummary {
  const received = cases.filter(hasApplications);
  const targetOpen = target ? hasApplications(target) : false;
  const out = {} as SpecialSummary;
  for (const k of SPECIAL_KINDS) {
    const t = target?.kinds[k.id] ?? null;
    const rates: number[] = [];
    let short = 0;
    for (const c of received) {
      const r = rateOf(c.kinds[k.id]);
      if (r === null) continue;
      rates.push(r);
      if (r < 1) short++;
    }
    out[k.id] = {
      supply: t ? t.supply : null,
      rate: t && targetOpen ? rateOf(t) : null,
      similarCases: rates.length,
      similarRate: rates.length ? Math.round(median(rates) * 10) / 10 : null,
      similarShort: short,
    };
  }
  return out;
}

/** 경쟁률 표시: 1 미만이면 "미달", 그 밖은 "3.2 : 1" */
export function specialRateText(r: number | null): string {
  if (r === null) return "데이터 없음";
  if (r < 1) return "미달";
  return `${r >= 100 ? Math.round(r) : Math.round(r * 10) / 10} : 1`;
}

/** 내가 해당한다고 고른 특별공급 유형 (브라우저에만 저장, 원래 입력값이 아니라 유형 이름만) */
export const SPECIAL_PICK_KEY = "chungyakfit:specialKinds";
