/**
 * 제도상 가점제·추첨제 비율 (주택공급에 관한 규칙 제27조·제28조, 2026. 11. 24. 시행본 기준)
 *
 * 청약홈 API에는 주택형별 가점제·추첨제 세대수가 없어서, 공고의 규제 조건(투기과열지구 등)과
 * 주택형 면적으로 "제도상 비율"만 알려줍니다. 실제 세대수는 모집공고문에서 확인해야 합니다.
 *
 * 민영주택 1순위에서 경쟁이 있을 때 가점제로 먼저 뽑는 비율 (나머지는 추첨, 소수점 이하는 올림)
 *  - 전용 60㎡ 이하:      투기과열지구·청약과열지역·수도권 공공주택지구(개발제한구역 해제 50% 이상) 40% / 그 밖은 40% 이하에서 시장·군수·구청장이 공고
 *  - 60㎡ 초과 ~ 85㎡ 이하: 위와 같은 지역 70% / 그 밖은 40% 이하에서 시장·군수·구청장이 공고
 *  - 85㎡ 초과:           투기과열지구 80%, 청약과열지역 50%, 수도권 공공주택지구 80% 이하에서 공고, 그 밖은 전부 추첨
 *  (제28조제2항: 그 밖의 지역 비율은 시장·군수·구청장이 따로 공고한 경우에만 적용 → 공고가 없으면 전부 추첨)
 * 투기과열지구·청약과열지역·수도권·광역시에서는 추첨 물량의 75%를 무주택세대구성원에게 먼저 공급 (제28조제8항)
 * 국민주택은 가점제·추첨제가 아니라 무주택 기간과 저축총액(40㎡ 이하는 납입횟수) 순서로 뽑음 (제27조제2항)
 *
 * 조정대상지역은 청약과열지역으로 봅니다. 수도권 공공주택지구인지는 알 수 있어도 개발제한구역 해제 비율은 API에 없어
 * 그 경우는 비율을 단정하지 않고 범위로만 안내합니다.
 */

import type { RegulationFlags } from "./eligibility-check";

export const LOTTERY_RULE_SOURCE = "주택공급에 관한 규칙 제27조·제28조 (2026. 11. 24. 시행)";

const CAPITAL = ["서울", "경기", "인천"];

export type LotteryRule =
  | { kind: "ratio"; gajeom: number; lottery: number; basis: string } // 비율이 정해진 경우 (%)
  | { kind: "range"; text: string; basis: string } // 시장·군수·구청장 공고 등으로 범위만 알 수 있는 경우
  | { kind: "none"; text: string; basis: string }; // 가점제·추첨제를 쓰지 않는 경우

type Input = {
  supplyKind: string; // 민영, 국민 …
  regulations: RegulationFlags | null;
  sido: string; // 서울, 경기 …
  area: number | null; // 전용면적 ㎡
  remndr?: boolean; // 무순위·잔여세대
};

/** 국민주택(공공분양) 공고인지. 일반공급을 가점이 아니라 저축총액 순으로 뽑으므로 가점 판정을 하지 않음 */
export const isPublicSupply = (supplyKind: string | null | undefined) => !!supplyKind && supplyKind.includes("국민");

/** 공공분양 공고에 가점 판정 대신 보여줄 한 줄 */
export const PUBLIC_SUPPLY_NOTE =
  "공공분양(국민주택)은 가점제가 아니라, 1순위 안에서 무주택 3년 이상이면서 청약통장 저축총액(40㎡ 이하는 납입 횟수)이 많은 순서로 뽑아요. 그래서 가점 판정을 하지 않아요.";

export function lotteryRule({ supplyKind, regulations, area, remndr }: Input): LotteryRule | null {
  if (remndr) return { kind: "none", text: "무순위·잔여세대는 가점 없이 추첨으로만 뽑아요.", basis: "무순위·잔여세대 공고" };
  if (isPublicSupply(supplyKind)) {
    return {
      kind: "none",
      text: "국민주택은 가점·추첨이 아니라, 1순위 안에서 무주택 3년 이상이면서 저축총액(40㎡ 이하는 납입 횟수)이 많은 순서로 뽑아요.",
      basis: "국민주택 (제27조)",
    };
  }
  if (area === null || !regulations) return null;

  const spec = !!regulations["투기과열지구"];
  const hot = !!regulations["조정대상지역"];
  const publicLand = !!regulations["공공주택지구"];
  const where = spec ? "투기과열지구" : hot ? "조정대상지역(청약과열지역)" : publicLand ? "공공주택지구" : "비규제지역";
  const ratio = (gajeom: number, basis: string): LotteryRule => ({ kind: "ratio", gajeom, lottery: 100 - gajeom, basis });

  if (area <= 85) {
    const band = area <= 60 ? "전용 60㎡ 이하" : "전용 60㎡ 초과 85㎡ 이하";
    const strict = area <= 60 ? 40 : 70;
    if (spec || hot) return ratio(strict, `${where} · ${band}`);
    if (publicLand) {
      return {
        kind: "range",
        text: `개발제한구역을 푼 면적이 지구의 절반 이상이면 가점 ${strict}%, 아니면 가점 40% 이하에서 시·군·구가 정해요. 모집공고문을 확인하세요.`,
        basis: `${where} · ${band}`,
      };
    }
    return {
      kind: "range",
      text: "가점 40% 이하에서 시·군·구가 정해 공고하고, 따로 정하지 않으면 전부 추첨이에요. 모집공고문을 확인하세요.",
      basis: `${where} · ${band}`,
    };
  }

  const band = "전용 85㎡ 초과";
  if (spec) return ratio(80, `투기과열지구 · ${band}`);
  if (hot) return ratio(50, `조정대상지역(청약과열지역) · ${band}`);
  if (publicLand) {
    return {
      kind: "range",
      text: "개발제한구역을 푼 면적이 지구의 절반 이상이면 가점 80% 이하에서 시·군·구가 정하고, 아니면 전부 추첨이에요. 모집공고문을 확인하세요.",
      basis: `${where} · ${band}`,
    };
  }
  return ratio(0, `${where} · ${band}`);
}

/** 추첨 물량 중 무주택자 우선 공급(75%)이 적용되는 곳인지 */
export function noHomeFirst(sido: string, regulations: RegulationFlags | null): boolean {
  return CAPITAL.includes(sido) || !!regulations?.["투기과열지구"] || !!regulations?.["조정대상지역"];
}

/** 화면용 한 줄: "가점 40% · 추첨 60%" */
export function ruleText(r: LotteryRule): string {
  if (r.kind === "ratio") return r.gajeom === 0 ? "전부 추첨" : `가점 ${r.gajeom}% · 추첨 ${r.lottery}%`;
  return r.text;
}
