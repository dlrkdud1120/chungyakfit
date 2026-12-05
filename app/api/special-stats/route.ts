/**
 * 특별공급 유형별 과거 경쟁률 통계 (Route Handler, 주소: /api/special-stats)
 *
 * 최근 N년(SIMILAR_RULES.yearsBack) 서울·경기 공고의 주택형마다 특별공급 신청현황을 붙여,
 * 시·군·구 × 면적대, 시·도 × 면적대별로 유형별 경쟁률 중간값·미달 횟수를 돌려줍니다 (lib/specialSupply.ts의 buildStats).
 * 특별공급 탭(/special)에서 "지금 넣을 수 있는 공고" 옆 경쟁률과 "유형별 최근 경쟁률" 표에 씁니다.
 * 사용자 정보는 받지 않습니다.
 */

import { connection } from "next/server";
import { cmpetKey, fetchHistory, fetchSpecialSupply, NOTICE_SETTINGS } from "@/lib/applyhome";
import { shortSido, SIMILAR_RULES } from "@/lib/similar";
import { buildStats, type SpecialRow } from "@/lib/specialSupply";

export async function GET() {
  await connection();
  const [history, special] = await Promise.all([fetchHistory(SIMILAR_RULES.yearsBack), fetchSpecialSupply(SIMILAR_RULES.yearsBack)]);
  if (!history.ok) return Response.json(history, { headers: { "Cache-Control": "no-store" } });
  if (!special) {
    return Response.json({ ok: false, reason: "청약홈 특별공급 신청현황을 불러오지 못했습니다." }, { headers: { "Cache-Control": "no-store" } });
  }

  // 과거 당첨가점 이력은 거주 구분마다 줄이 따로 있어서, 공고·주택형 하나당 한 번만 셉니다
  const regions = NOTICE_SETTINGS.regions.map(shortSido);
  const seen = new Set<string>();
  const items: { sido: string; unit: string; band: string; row: SpecialRow }[] = [];
  for (const r of history.rows) {
    const key = cmpetKey(r.no, r.houseTy);
    if (seen.has(key) || !regions.includes(r.sido)) continue;
    seen.add(key);
    const row = special.get(key);
    if (row) items.push({ sido: r.sido, unit: r.unit, band: r.band, row });
  }

  return Response.json(
    { ok: true, stats: buildStats(items), types: items.length, fetchedAt: history.fetchedAt },
    { headers: { "Cache-Control": "s-maxage=3600, stale-while-revalidate=600" } },
  );
}
