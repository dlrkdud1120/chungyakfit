"use client";

/**
 * 입지 점수 (자동 측정) — 분양 공고 상세와 가능성 확인 결과에서 씀
 *
 * /api/location 에 단지명·주소를 보내 그때그때 잰 값을 받고, 기준표(lib/location.ts)로 매긴 점수를 보여줍니다.
 * 한 줄 요약 + "입지 점수 근거 자세히 보기"(항목별 근거, 측정 방법).
 * 비어 있는 항목이 있으면 합계 대신 "잰 항목만" 점수와 그 만점을 같이 적어 부분 점수로 오해하지 않게 합니다.
 */

import Link from "next/link";
import { useEffect, useState } from "react";
import Fold from "@/components/Fold";
import type { LocationScore } from "@/lib/location";

type Live = { ok: true; score: LocationScore; notes: string[] } | { ok: false; reason: string };
type State = { status: "loading" } | { status: "done"; data: Live };

// 같은 화면에서 같은 단지를 여러 번 묻지 않도록 (페이지를 떠나면 사라짐. 서버·파일에는 저장하지 않음)
const memo = new Map<string, Promise<Live>>();

function load(name: string, address: string, region: string): Promise<Live> {
  const k = `${name}|${address}|${region}`;
  let p = memo.get(k);
  if (!p) {
    p = fetch(`/api/location?${new URLSearchParams({ name, address, region })}`)
      .then((r) => r.json() as Promise<Live>)
      .catch((): Live => ({ ok: false, reason: "서버에 연결하지 못했습니다." }));
    memo.set(k, p);
  }
  return p;
}

/** 한 줄 요약에 쓰는 점수 글자 */
export function scoreText(s: LocationScore): string {
  if (s.total !== null) return `${s.total}/${s.max}점`;
  const measured = s.items.filter((i) => i.score !== null);
  if (measured.length === 0) return "데이터 없음";
  const max = measured.reduce((a, i) => a + i.max, 0);
  const missing = s.items.filter((i) => i.score === null).map((i) => i.title.replace(/^반경 \S+ /, ""));
  return `${s.partial}/${max}점 (${missing.join(", ")} 제외)`;
}

export default function LocationLive({ name, address, region }: { name: string; address: string | null; region: string }) {
  // 결과를 어느 단지 것인지와 함께 들고 있다가, 단지가 바뀌면 새 결과가 올 때까지 "재는 중"
  const key = `${name}|${address ?? ""}|${region}`;
  const [result, setResult] = useState<{ key: string; data: Live } | null>(null);

  useEffect(() => {
    let alive = true;
    load(name, address ?? "", region).then((data) => alive && setResult({ key: `${name}|${address ?? ""}|${region}`, data }));
    return () => {
      alive = false;
    };
  }, [name, address, region]);

  const state: State = result && result.key === key ? { status: "done", data: result.data } : { status: "loading" };
  if (state.status === "loading") {
    return (
      <Row>
        <span className="text-xs text-muted">주변을 재는 중…</span>
      </Row>
    );
  }
  const d = state.data;
  if (!d.ok) {
    return (
      <Row>
        <span className="text-xs text-muted">데이터 없음 ({d.reason})</span>
      </Row>
    );
  }

  return (
    <>
      <Row>
        <span className="tabular-nums">{scoreText(d.score)}</span>
        <Link href="/location" className="ml-3 text-xs text-brand underline">
          기준표 →
        </Link>
      </Row>
      <tr>
        <td colSpan={2} className="p-0">
          <Fold label="입지 점수 근거 자세히 보기">
            <table className="w-full text-[13px]">
              <tbody>
                {d.score.items.map((it) => (
                  <tr key={it.title} className="border-b border-line align-top">
                    <td className="w-[38%] py-1.5 pr-2 text-muted">{it.title}</td>
                    <td className="py-1.5 pr-2">{it.reason}</td>
                    <td className="w-16 py-1.5 text-right tabular-nums">{it.score === null ? "–" : `${it.score}/${it.max}`}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <ul className="mt-2 mb-1 space-y-0.5 text-xs leading-relaxed text-muted">
              {d.notes.map((n) => (
                <li key={n}>· {n}</li>
              ))}
            </ul>
          </Fold>
        </td>
      </tr>
    </>
  );
}

function Row({ children }: { children: React.ReactNode }) {
  return (
    <tr className="border-b border-line">
      <td className="py-2.5 text-muted">입지 점수</td>
      <td className="py-2.5 text-right">{children}</td>
    </tr>
  );
}
