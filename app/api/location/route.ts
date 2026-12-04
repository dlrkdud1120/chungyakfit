/**
 * 단지 입지 점수 자동 측정 (Route Handler, 주소: /api/location)
 *
 * 예: /api/location?name=○○아파트&address=경기도 수원시 …&region=경기 수원시
 * 카카오 REST 키는 서버에만 있고, 카카오 결과는 정책상 저장·캐시하지 않으므로 응답도 no-store입니다.
 */

import { connection } from "next/server";
import { measureLocation } from "@/lib/locationLive";

export async function GET(req: Request) {
  await connection();
  const q = new URL(req.url).searchParams;
  const name = (q.get("name") ?? "").slice(0, 120).trim();
  const address = (q.get("address") ?? "").slice(0, 200).trim();
  const region = (q.get("region") ?? "").slice(0, 60).trim();
  if (!name && !address) {
    return Response.json({ ok: false, reason: "단지명이나 주소가 필요합니다." }, { status: 400 });
  }
  const result = await measureLocation(name, address, region);
  return Response.json(result, { headers: { "Cache-Control": "no-store" } });
}
