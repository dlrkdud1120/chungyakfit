"use client";

/**
 * 맨 위 바 + 왼쪽 메뉴 판 + 모바일 하단 탭
 * - 위 바: 왼쪽 메뉴 버튼(≡), 가운데 아이콘과 이름, 오른쪽 카카오 로그인(선택). 폭은 본문과 같은 컨테이너
 * - 메뉴 판: 메뉴 버튼을 누르면 왼쪽에서 열림. 바깥을 누르거나 ESC를 누르면 닫힘
 * - 하단 탭: 좁은 화면에서만, 자주 쓰는 4개 (홈, 지도, 가점 계산, 마이페이지)
 */

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import Container from "@/components/Container";
import { AuthMenu } from "@/components/KakaoLogin";

type Item = { href: string; label: string; desc: string; icon: string; tab?: boolean; tabLabel?: string };

const P = { fill: "none", stroke: "currentColor", strokeWidth: 1.5, strokeLinecap: "round", strokeLinejoin: "round" } as const;

const MENU: Item[] = [
  { href: "/", label: "홈", desc: "내 점수와 노려볼 단지 한눈에", tab: true, icon: "🏠" },
  {
    href: "/map",
    label: "지도로 찾기",
    tabLabel: "지도",
    desc: "분양 공고를 지도에서 찾기",
    tab: true,
    icon: "📍",
  },
  {
    href: "/score",
    label: "가점 계산",
    desc: "내 청약 점수 알아보기",
    tab: true,
    icon: "➗",
  },
  {
    href: "/special",
    label: "특별공급",
    desc: "신혼부부·생애최초 등 자격으로 지원할 공고",
    tab: true,
    icon: "👪",
  },
  {
    href: "/check",
    label: "가능성 확인",
    desc: "원하는 단지에 당첨될 수 있을지",
    icon: "✅",
  },
  { href: "/compare", label: "단지 비교", desc: "과거 당첨 가점과 내 점수 비교", icon: "📊" },
  {
    href: "/location",
    label: "입지 점수",
    desc: "교통·학군·생활 여건 점수",
    icon: "💯",
  },
  { href: "/notice", label: "분양 공고", desc: "최근 공고와 접수 일정", icon: "🗓️" },
  {
    href: "/eligibility",
    label: "부적격 점검",
    desc: "당첨 취소로 이어지는 실수 확인",
    icon: "🚨",
  },
  {
    href: "/mypage",
    label: "마이페이지",
    desc: "점수 기록, 관심 공고, 청약 캘린더",
    tab: true,
    icon: "👤",
  },
];

/** 메뉴 아이콘 (이모지). 글자 크기로 맞추고, 화면 읽기 프로그램은 읽지 않음 */
const Icon = ({ children, dim = false }: { children: string; dim?: boolean }) => (
  <span aria-hidden className={`flex h-5 w-5 shrink-0 items-center justify-center text-[17px] leading-none ${dim ? "opacity-60 grayscale-[40%]" : ""}`}>
    {children}
  </span>
);

export default function SiteNav() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  // 메뉴 판이 열려 있는 동안: ESC로 닫기, 뒤 화면이 같이 밀리지 않게 고정
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [open]);

  return (
    <>
      {/* ───── 위 바 ───── */}
      <nav className="border-b border-line bg-white" aria-label="상단 바">
        <Container className="grid h-12 grid-cols-[1fr_auto_1fr] items-center">
          <div>
            <button
              type="button"
              onClick={() => setOpen(true)}
              aria-label="메뉴 열기"
              aria-expanded={open}
              className="-ml-2 rounded p-2 text-ink hover:bg-brand/5"
            >
              <svg viewBox="0 0 20 20" className="h-5 w-5" aria-hidden>
                <path {...P} strokeWidth={1.7} d="M3 5.5h14M3 10h14M3 14.5h14" />
              </svg>
            </button>
          </div>
          <Link href="/" className="flex items-center gap-1.5 text-[15px] font-bold text-brand">
            <Logo />
            청약핏
          </Link>
          <div className="flex justify-end">
            <AuthMenu />
          </div>
        </Container>
      </nav>

      {/* ───── 왼쪽 메뉴 판 ───── */}
      {open && (
        <div className="fixed inset-0 z-40" role="dialog" aria-modal="true" aria-label="메뉴">
          <button type="button" aria-label="메뉴 닫기" onClick={() => setOpen(false)} className="menu-fade absolute inset-0 bg-ink/30" />
          <div className="menu-slide absolute inset-y-0 left-0 flex w-72 max-w-[82%] flex-col overflow-y-auto bg-white">
            <div className="flex h-12 shrink-0 items-center justify-between border-b border-line pr-2 pl-4">
              <span className="flex items-center gap-1.5 text-[15px] font-bold text-brand">
                <Logo />
                청약핏
              </span>
              <button type="button" onClick={() => setOpen(false)} aria-label="메뉴 닫기" className="rounded p-2 text-muted hover:text-ink">
                <svg viewBox="0 0 20 20" className="h-5 w-5" aria-hidden>
                  <path {...P} d="M5 5l10 10M15 5 5 15" />
                </svg>
              </button>
            </div>
            <ul>
              {MENU.map((m) => {
                const active = pathname === m.href;
                return (
                  <li key={m.href}>
                    <Link
                      href={m.href}
                      onClick={() => setOpen(false)}
                      aria-current={active ? "page" : undefined}
                      className={`flex items-center gap-3 border-b border-l-2 border-b-line py-3 pr-4 pl-4 ${
                        active ? "border-l-brand text-brand" : "border-l-transparent text-ink hover:bg-brand/5"
                      }`}
                    >
                      <Icon>{m.icon}</Icon>
                      <span className="min-w-0">
                        <span className={`block text-sm ${active ? "font-semibold" : ""}`}>{m.label}</span>
                        <span className="block truncate text-xs text-muted">{m.desc}</span>
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        </div>
      )}

      {/* ───── 모바일 하단 탭 (자주 쓰는 5개) ───── */}
      <nav
        aria-label="하단 탭"
        className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-line bg-white pb-[env(safe-area-inset-bottom)] sm:hidden"
      >
        {MENU.filter((m) => m.tab).map((m) => {
          const active = pathname === m.href;
          return (
            <Link
              key={m.href}
              href={m.href}
              aria-current={active ? "page" : undefined}
              className={`flex flex-col items-center gap-0.5 py-1.5 text-[11px] ${active ? "font-semibold text-brand" : "text-muted"}`}
            >
              <Icon dim={!active}>{m.icon}</Icon>
              {m.tabLabel ?? m.label}
            </Link>
          );
        })}
      </nav>
    </>
  );
}

/** 앱 아이콘 원본(public/icons/icon.svg)과 같은 그림, 24px */
function Logo() {
  return (
    <svg viewBox="0 0 100 100" className="h-6 w-6 shrink-0" aria-hidden>
      <rect width="100" height="100" rx="22" fill="#1F4E46" />
      <path d="M20 50 L50 24 L80 50" fill="none" stroke="#F7F6F2" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M29 46 V78 H71 V46" fill="none" stroke="#F7F6F2" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M50 74 V58" stroke="#F4A53F" strokeWidth="5" strokeLinecap="round" />
      <path d="M50 60 C50 52 44 47 37 47 C37 55 43 60 50 60 Z" fill="#F4A53F" />
      <path d="M50 62 C50 53 56 48 63 48 C63 56 57 62 50 62 Z" fill="#F4A53F" />
    </svg>
  );
}
