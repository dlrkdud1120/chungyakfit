/**
 * 입지 데이터 자동 측정 (서버 전용)
 *
 * 단지 좌표(lib/coords.ts) 주변을 카카오 로컬 API 카테고리 검색으로 그때그때 셉니다.
 *  - 지하철역(SW8): 가장 가까운 역까지 직선거리
 *  - 마트(MT1), 병원(HP8, 동물병원 제외), 학교(SC4, 초·중·고만): 반경 1km 안의 개수
 *  - 버스정류장: 카카오에 데이터가 없어 공공데이터포털 API(서울시 정류소정보, 국토교통부 TAGO)로 반경 500m 안의 수
 *
 * 카카오 운영정책상 로컬 API 결과는 저장·캐시하지 않습니다 (cache: "no-store", 파일에 쓰지 않음).
 * 점수 계산은 lib/location.ts의 기준표(scoreLocation)를 그대로 씁니다.
 */

import { findCoord } from "./coords";
import { CRITERIA, scoreLocation, type LocationInput, type LocationScore } from "./location";

const KAKAO_BASE = process.env.KAKAO_LOCAL_BASE ?? "https://dapi.kakao.com/v2/local";
const AMENITY_RADIUS = 1000; // m (기준표: 반경 1km)
const MAX_PAGES = 3; // 카카오 카테고리 검색은 한 번에 15개씩, 최대 45개까지

type Place = { place_name?: string; category_name?: string; distance?: string };
type Page = { documents?: Place[]; meta?: { is_end?: boolean; total_count?: number } };

export type LiveLocation =
  | {
      ok: true;
      input: LocationInput;
      score: LocationScore;
      notes: string[]; // 화면에 그대로 보여줄 측정 방법·한계
    }
  | { ok: false; reason: string };

async function category(code: string, lng: number, lat: number, radius: number, page: number, key: string): Promise<Page> {
  const q = new URLSearchParams({ category_group_code: code, x: String(lng), y: String(lat), radius: String(radius), sort: "distance", page: String(page) });
  const res = await fetch(`${KAKAO_BASE}/search/category.json?${q}`, {
    headers: { Authorization: `KakaoAK ${key}` },
    cache: "no-store", // 정책상 저장 금지 → 캐시도 하지 않음
    signal: AbortSignal.timeout(5000),
  });
  if (res.status === 401 || res.status === 403) throw new Error(`카카오 REST 키가 거부되었습니다 (HTTP ${res.status}).`);
  if (res.status === 429) throw new Error("카카오 API 하루 사용량을 넘었습니다.");
  if (!res.ok) throw new Error(`카카오 API 오류 (HTTP ${res.status})`);
  return (await res.json()) as Page;
}

/** 반경 안의 장소를 조건에 맞는 것만 셈. 45개를 넘으면 "최소 n곳"이라 more=true */
async function countAround(code: string, lng: number, lat: number, key: string, keep: (p: Place) => boolean) {
  let count = 0;
  let seen = 0;
  let total = 0;
  for (let page = 1; page <= MAX_PAGES; page++) {
    const body = await category(code, lng, lat, AMENITY_RADIUS, page, key);
    const docs = body.documents ?? [];
    count += docs.filter(keep).length;
    seen += docs.length;
    total = body.meta?.total_count ?? seen;
    if (body.meta?.is_end !== false) break; // 카카오는 45개째에서 is_end=true를 주므로 total_count로 남은 게 있는지 따로 봄
  }
  return { count, more: total > seen };
}

/** 가장 가까운 지하철역. 1.5km 밖이어도 거리는 알려 주려고 넓게(20km) 찾음 */
async function nearestStation(lng: number, lat: number, key: string) {
  const body = await category("SW8", lng, lat, 20000, 1, key);
  const d = body.documents?.[0];
  const m = Number(d?.distance);
  if (!d || !Number.isFinite(m)) return null;
  // 카카오 장소명 그대로 (예: "교대역 3호선"). 환승역은 노선별로 따로 나오므로 가장 가까운 것 하나만 씀
  return { name: (d.place_name ?? "").trim() || null, distance: Math.round(m) };
}

// ───────────────────────── 버스정류장 (공공데이터포털) ─────────────────────────
// 서울: 서울특별시 정류소정보조회 서비스 getStationByPos (응답에 dist(m)가 있음)
// 그 밖(경기·인천 등): 국토교통부 TAGO 버스정류소정보 getCrdntPrxmtSttnList (반경 약 500m, 거리는 좌표로 직접 계산)
// TAGO는 서울 정류장을 주지 않으므로(조회 결과 0건) 지역으로 나눠 부릅니다.
// 키는 청약홈과 같은 공공데이터포털 인증키를 씁니다 (DATA_GO_KR_KEY가 따로 있으면 그것).
const BUS_RADIUS = 500; // m (기준표: 반경 500m)
const SEOUL_BUS = "http://ws.bus.go.kr/api/rest/stationinfo/getStationByPos";
const TAGO_BUS = "https://apis.data.go.kr/1613000/BusSttnInfoInqireService/getCrdntPrxmtSttnList";

function meters(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const r = (x: number) => (x * Math.PI) / 180;
  const h = Math.sin(r(lat2 - lat1) / 2) ** 2 + Math.cos(r(lat1)) * Math.cos(r(lat2)) * Math.sin(r(lng2 - lng1) / 2) ** 2;
  return 2 * 6371000 * Math.asin(Math.sqrt(h));
}

async function getJson(url: string): Promise<unknown> {
  const res = await fetch(url, { cache: "no-store", signal: AbortSignal.timeout(8000) });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const text = await res.text();
  try {
    return JSON.parse(text);
  } catch {
    // 인증키 오류 등은 XML로 옴
    throw new Error(/SERVICE_KEY|SERVICE KEY|등록되지 않은/i.test(text) ? "인증키가 아직 승인되지 않았습니다" : "응답을 읽지 못했습니다");
  }
}

type BusResult = { count: number; source: string } | { count: null; reason: string };

async function countBusStops(lat: number, lng: number, region: string): Promise<BusResult> {
  const key = process.env.DATA_GO_KR_KEY ?? process.env.APPLYHOME_API_KEY;
  if (!key) return { count: null, reason: "공공데이터포털 인증키가 설정되지 않았습니다" };
  try {
    if (region.trim().startsWith("서울")) {
      const q = new URLSearchParams({ serviceKey: key, tmX: String(lng), tmY: String(lat), radius: String(BUS_RADIUS), resultType: "json" });
      const j = (await getJson(`${SEOUL_BUS}?${q}`)) as { msgHeader?: { headerCd?: string; headerMsg?: string }; msgBody?: { itemList?: { dist?: string }[] | null } };
      const cd = j.msgHeader?.headerCd;
      if (cd !== "0" && cd !== "4") throw new Error(j.msgHeader?.headerMsg ?? "서울 정류소 API 오류"); // 4: 결과 없음
      const list = j.msgBody?.itemList ?? [];
      return { count: list.filter((s) => Number(s.dist) <= BUS_RADIUS).length, source: "서울특별시 정류소정보조회 서비스" };
    }
    const q = new URLSearchParams({ serviceKey: key, gpsLati: String(lat), gpsLong: String(lng), numOfRows: "200", _type: "json" });
    const j = (await getJson(`${TAGO_BUS}?${q}`)) as {
      response?: { header?: { resultCode?: string; resultMsg?: string }; body?: { items?: { item?: unknown } | "" } };
    };
    if (j.response?.header?.resultCode !== "00") throw new Error(j.response?.header?.resultMsg ?? "TAGO API 오류");
    const raw = typeof j.response.body?.items === "object" ? j.response.body.items.item : undefined;
    const items = (raw ? ([] as unknown[]).concat(raw) : []) as { gpslati?: number; gpslong?: number }[];
    const n = items.filter((s) => Number.isFinite(Number(s.gpslati)) && meters(lat, lng, Number(s.gpslati), Number(s.gpslong)) <= BUS_RADIUS).length;
    return { count: n, source: "국토교통부 TAGO 버스정류소정보" };
  } catch (e) {
    return { count: null, reason: e instanceof Error && e.name !== "TimeoutError" ? e.message : "응답이 늦어 받지 못했습니다" };
  }
}

const isAnimal = (p: Place) => (p.category_name ?? "").includes("동물병원");
const isK12 = (p: Place) => /초등학교|중학교|고등학교/.test(p.category_name ?? "");

export async function measureLocation(name: string, address: string, region: string): Promise<LiveLocation> {
  const key = process.env.KAKAO_REST_KEY;
  if (!key) return { ok: false, reason: "카카오 REST 키(KAKAO_REST_KEY)가 설정되지 않았습니다." };

  const coord = await findCoord(name, address, region);
  if (!coord.ok) return { ok: false, reason: coord.reason };

  try {
    const { lat, lng } = coord;
    const [station, marts, hospitals, schools, bus] = await Promise.all([
      nearestStation(lng, lat, key),
      countAround("MT1", lng, lat, key, () => true),
      countAround("HP8", lng, lat, key, (p) => !isAnimal(p)),
      countAround("SC4", lng, lat, key, isK12),
      countBusStops(lat, lng, region),
    ]);

    const input: LocationInput = {
      stationName: station?.name ?? null,
      stationDistance: station?.distance ?? null,
      busStops: bus.count,
      marts: marts.count,
      hospitals: hospitals.count,
      schools: schools.count,
    };

    const notes = [
      `위치: ${coord.from === "manual" ? "직접 확인한 좌표" : coord.from === "kakao-address" ? "공고 주소" : "단지명 검색"} 기준 한 점에서 잰 직선거리입니다 (단지 정문 기준이 아님).`,
      "지하철역·마트·병원·학교: 카카오맵 장소 데이터로 조회할 때마다 새로 셉니다.",
      "병원은 동물병원을 빼고, 학교는 초·중·고등학교만 셉니다.",
      bus.count !== null
        ? `버스정류장: 공공데이터포털 ${bus.source} 기준, 길 건너편 정류장도 따로 셉니다.`
        : `${CRITERIA.bus.title}: 공공 버스정류소 데이터를 받지 못해 비어 있습니다 (${bus.reason}).`,
    ];
    if (!station) notes.push("20km 안에서 지하철역을 찾지 못했습니다.");
    for (const [label, r] of [["마트", marts], ["병원", hospitals], ["학교", schools]] as const) {
      if (r.more) notes.push(`${label}: 카카오 검색 한도(가까운 45곳)까지만 셌습니다. 실제로는 더 많습니다.`);
    }

    return { ok: true, input, score: scoreLocation(input), notes };
  } catch (e) {
    return { ok: false, reason: e instanceof Error && e.name !== "TimeoutError" ? e.message : "카카오 API에 연결하지 못했습니다." };
  }
}
