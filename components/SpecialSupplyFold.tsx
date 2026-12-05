"use client";

/**
 * 가능성 확인 결과의 "특별공급 가능성" 접기 (참고 정보, 판정에는 쓰지 않음)
 * - 내가 해당하는 유형을 고르면(브라우저에만 저장) 그 유형을 위로 올려 강조
 * - 유형마다: 이 주택형 배정 세대·경쟁률, 비슷한 과거 단지의 경쟁률 중간값과 미달 횟수
 * 계산은 lib/specialSupply.ts, 데이터는 /api/similar?special=1
 */

import { useState } from "react";
import Fold from "@/components/Fold";
import {
  SPECIAL_KINDS,
  SPECIAL_PICK_KEY,
  specialRateText,
  type SpecialKindId,
  type SpecialSummary,
} from "@/lib/specialSupply";

function readPicks(): SpecialKindId[] {
  try {
    const v = JSON.parse(localStorage.getItem(SPECIAL_PICK_KEY) ?? "[]");
    const ids = SPECIAL_KINDS.map((k) => k.id) as string[];
    return Array.isArray(v)
      ? (v.filter((x) => ids.includes(x)) as SpecialKindId[])
      : [];
  } catch {
    return [];
  }
}

type Props = {
  summary: SpecialSummary | null | undefined;
  hasTarget: boolean; // 분양공고의 주택형을 고른 경우 (이 주택형 배정 세대를 보여줄 수 있음)
  fetchedAt: string;
};

export default function SpecialSupplyFold(props: Props) {
  return (
    <Fold label="특별공급 가능성 보기" className="mt-6">
      {props.summary ? (
        <Body {...props} summary={props.summary} />
      ) : (
        <p className="py-3 text-sm text-muted">
          청약홈 특별공급 신청현황을 불러오지 못했어요. 잠시 후 다시 열어
          주세요.
        </p>
      )}
    </Fold>
  );
}

/** 펼쳤을 때만 그려지므로(브라우저에서만) 저장된 선택을 처음 값으로 바로 읽음 */
function Body({
  summary,
  hasTarget: picked,
  fetchedAt,
}: Props & { summary: SpecialSummary }) {
  // 이 주택형의 특별공급 현황이 청약홈에 아직 없으면(접수 전 공고 등) 그 칸을 숨김
  const hasTarget =
    picked && SPECIAL_KINDS.some((k) => summary[k.id].supply !== null);
  const [picks, setPicks] = useState<SpecialKindId[]>(readPicks);
  const toggle = (id: SpecialKindId) => {
    const next = picks.includes(id)
      ? picks.filter((p) => p !== id)
      : [...picks, id];
    setPicks(next);
    try {
      localStorage.setItem(SPECIAL_PICK_KEY, JSON.stringify(next));
    } catch {}
  };
  const kinds = [...SPECIAL_KINDS].sort(
    (a, b) => Number(picks.includes(b.id)) - Number(picks.includes(a.id)),
  );

  return (
    <>
      <p className="py-2 text-sm leading-relaxed">
        특별공급은 가점이 아니라 <b>자격</b>으로 따로 지원해요. 나에게 해당하는
        유형을 누르면 위로 올려 보여 드려요.
      </p>
      <table className="w-full text-[13px] tabular-nums">
        <thead>
          <tr className="border-b border-line text-xs text-muted">
            <th className="py-2 text-left font-normal">유형</th>
            {hasTarget && (
              <th className="py-2 pl-2 text-right font-normal">이 주택형</th>
            )}
            <th className="py-2 pl-2 text-right font-normal">
              비슷한 단지 경쟁률
            </th>
          </tr>
        </thead>
        <tbody>
          {kinds.map((k) => {
            const s = summary[k.id];
            const on = picks.includes(k.id);
            return (
              <tr
                key={k.id}
                className={`border-b border-line align-top ${on ? "bg-brand/5" : ""}`}
              >
                <td className="py-2 pr-2">
                  <label className="flex cursor-pointer items-start gap-2">
                    <input
                      type="checkbox"
                      checked={on}
                      onChange={() => toggle(k.id)}
                      className="mt-0.5 accent-brand"
                    />
                    <span>
                      <span className={on ? "font-semibold text-brand" : ""}>
                        {k.label}
                      </span>
                      <span className="block text-xs text-muted">{k.hint}</span>
                    </span>
                  </label>
                </td>
                {hasTarget && (
                  <td className="py-2 pl-2 text-right whitespace-nowrap">
                    {s.supply === null ? (
                      <span className="text-muted">데이터 없음</span>
                    ) : s.supply === 0 ? (
                      <span className="text-muted">배정 없음</span>
                    ) : (
                      <>
                        {s.supply}세대
                        <span className="block text-xs text-muted">
                          {s.rate === null
                            ? "접수 전"
                            : specialRateText(s.rate)}
                        </span>
                      </>
                    )}
                  </td>
                )}
                <td className="py-2 pl-2 text-right whitespace-nowrap">
                  {s.similarCases === 0 ? (
                    <span className="text-muted">데이터 없음</span>
                  ) : (
                    <>
                      <span
                        className={
                          s.similarRate !== null && s.similarRate < 1
                            ? "font-semibold text-accent-dark"
                            : ""
                        }
                      >
                        {specialRateText(s.similarRate)}
                      </span>
                      <span className="block text-xs text-muted">
                        {s.similarCases}곳 중 미달 {s.similarShort}곳
                      </span>
                    </>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <ul className="mt-4 space-y-0.5 text-xs leading-relaxed text-muted">
        <li>
          · 경쟁률 = 해당지역·기타지역을 모두 더한 접수 건수 ÷ 배정 세대.
          해당지역이 먼저 뽑히지만 지역별 우선 비율이 공고마다 달라, 전체 접수로
          보수적으로 계산했어요.
        </li>
        <li>
          · 비슷한 단지 = 위 가점 판정에 쓴 과거 사례와 같은 단지·주택형,
          경쟁률은 그 중간값. 미달이면 자격만 맞으면 당첨될 수 있었다는
          뜻이에요.
        </li>
        <li>
          · 특별공급은 당첨 커트라인이 공개되지 않아 안정·도전·어려움으로
          판정하지 않아요. 자격·소득·자산 기준은 입주자모집공고에서 꼭
          확인하세요.
        </li>
        <li>
          · 고른 유형은 이 브라우저에만 저장돼요. · 출처: 한국부동산원 청약홈
          특별공급 신청현황 API ({fetchedAt.slice(0, 10).replaceAll("-", ".")}{" "}
          기준).
        </li>
      </ul>
    </>
  );
}
