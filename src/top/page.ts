// 바깥 페이지가 지금 어느 화면인지. 제타는 페이지 이동 없이 주소만 바꾸므로(SPA) 주소로 판별한다.
import { plotIdFromPath } from "./plotProfile";

export type Page = { kind: "room"; path: string } | { kind: "profile"; plotId: string } | { kind: "other" };

export function pageFromPath(pathname: string): Page {
  const room = pathname.match(/\/rooms\/[^/]+/)?.[0];
  if (room) return { kind: "room", path: room };
  const plotId = /\/plots\/[^/]+\/profile/.test(pathname) ? plotIdFromPath(pathname) : null;
  return plotId ? { kind: "profile", plotId } : { kind: "other" };
}

/** 켜기 버튼 이름. 대화방에서는 꺼져 있을 때만, 플롯 프로필에서는 연출 중이 아닐 때만 보인다. null이면 숨김. */
export function launcherLabel(page: Page, enabled: boolean, introShowing: boolean): string | null {
  if (page.kind === "room") return enabled ? null : "미연시 모드";
  if (page.kind === "profile") return introShowing ? null : "미연시로 시작";
  return null;
}
