"use client";

/**
 * 쿠팡 파트너스 다이나믹 배너 (홈 맨 아래)
 *
 * - 쿠팡 파트너스 > 다이나믹 배너에서 만든 배너의 iframe 코드를 그대로 씀 (배너 ID 1062216, 카테고리 베스트 · 홈인테리어, 680×140)
 *   배너를 바꾸려면 파트너스 사이트에서 새로 만들고 아래 SRC·크기만 바꾸면 됩니다. 주소 안의 값은 직접 고치지 마세요(운영정책: 광고 조작 금지).
 * - 쿠팡 파트너스에 등록한 사이트(chungyakfit.vercel.app)에서만 광고를 띄웁니다.
 *   등록하지 않은 주소(내 컴퓨터, Vercel 미리보기)에 광고를 띄우면 부정행위로 볼 수 있어, 거기서는 빈 자리만 보여 줍니다.
 * - 광고는 화면이 다 뜬 뒤에 불러오고(loading="lazy"), 사용자가 입력한 값은 쿠팡에 보내지 않습니다.
 * - 공정위 지침에 따라 배너 바로 아래에 수수료 안내 문구를 둡니다.
 */

import { useSyncExternalStore } from "react";

const SRC =
  "https://ads-partners.coupang.com/widgets.html?id=1062216&template=carousel&trackingCode=AF7924465&subId=&width=680&height=140&tsource=";
const WIDTH = 680;
const HEIGHT = 140;
const REGISTERED_HOST = "chungyakfit.vercel.app";

const noop = () => () => {};

export default function CoupangBanner() {
  // 서버에서는 주소를 모르므로 빈 자리로 그리고, 브라우저에서 등록된 주소인지 확인
  const live = useSyncExternalStore(
    noop,
    () => window.location.hostname === REGISTERED_HOST,
    () => false,
  );

  return (
    <aside aria-label="광고" className="border-t border-line pt-4">
      <p className="mb-2 text-xs text-muted">광고</p>
      <div className="overflow-hidden" style={{ maxWidth: WIDTH, height: HEIGHT }}>
        {live ? (
          <iframe
            src={SRC}
            width={WIDTH}
            height={HEIGHT}
            title="쿠팡 파트너스 광고"
            loading="lazy"
            frameBorder={0}
            scrolling="no"
            referrerPolicy="unsafe-url"
            className="block max-w-none"
          />
        ) : (
          <div className="flex h-full items-center justify-center border border-dashed border-line text-xs text-muted">
            광고 자리 (운영 사이트에서만 보여요)
          </div>
        )}
      </div>
      <p className="mt-2 text-xs text-muted">이 포스팅은 쿠팡 파트너스 활동의 일환으로, 이에 따른 일정액의 수수료를 제공받습니다.</p>
    </aside>
  );
}
