import type { Metadata, Viewport } from "next";
import { IBM_Plex_Sans_KR } from "next/font/google";
import { Suspense } from "react";
import Container from "@/components/Container";
import { MigratePrompt } from "@/components/KakaoLogin";
import Providers from "@/components/Providers";
import SiteNav from "@/components/SiteNav";
import Toaster from "@/components/Toast";
import "./globals.css";

// 한글 웹폰트 (IBM Plex Sans KR). 빌드할 때 받아 우리 사이트에서 함께 내려줌. 글꼴 이름은 globals.css의 --font-sans에서 씀
const plex = IBM_Plex_Sans_KR({
  weight: ["400", "500", "600", "700"],
  display: "swap",
  preload: false, // 한글 글자 모음은 크기가 커서 미리 받지 않음
  variable: "--font-plex",
});

export const metadata: Metadata = {
  title: "청약핏 — 내 가점으로 되는 단지 찾기",
  description: "내 청약 가점으로 관심 단지에 당첨 가능성이 있는지 알려주는 앱",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#1F4E46",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  // 카카오 로그인 환경변수가 다 있는지 (없으면 로그인 버튼이 "설정 전" 안내만 보여줌. 다른 기능은 그대로)
  const loginReady = !!(
    process.env.AUTH_SECRET &&
    (process.env.AUTH_KAKAO_ID ?? process.env.KAKAO_REST_KEY) &&
    process.env.AUTH_KAKAO_SECRET
  );
  return (
    <html lang="ko" className={`${plex.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col">
        {/* 로그인은 선택. Providers는 로그인 상태와 내 데이터를 모든 화면에 나눠 줍니다 */}
        <Providers enabled={loginReady}>
          <Suspense fallback={<div className="h-12 border-b border-line bg-white" />}>
            <SiteNav />
          </Suspense>
          <MigratePrompt />

          {/* 모든 화면의 내용은 같은 컨테이너(최대 880px, 가운데) 안에 들어갑니다 */}
          <Container as="main" className="flex-1 py-8 sm:py-12">
            {children}
          </Container>
          {/* 짧은 알림(관심 공고 담기, 캘린더 추가 등) */}
          <Toaster />
        </Providers>

        <Container as="footer" className="pb-24 sm:pb-10">
          <p className="border-t border-line pt-5 text-xs leading-relaxed text-muted">
            실제 청약 자격과 점수는 청약홈 및 입주자모집공고 기준으로 확인하세요.
          </p>
        </Container>
      </body>
    </html>
  );
}
