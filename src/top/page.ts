// 바깥 페이지가 지금 어느 화면인지와 그 화면의 플롯 id. 제타는 페이지 이동 없이 주소만 바꾸므로(SPA) 주소로 판별한다.

/** 주소로 지금 바깥 페이지(대화방·플롯 프로필·그 밖)를 판별하고, 그에 따라 켜기 버튼 이름과 화면을 잠시 내릴지를 정한다. 구현: SJ97p */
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

/** 제타 창이 떠서 미연시 화면(로딩 연출 포함)을 잠시 내려야 하는지. 대화창의 창(roomBlocked)은 대화방에 있을 때만 본다(떠난 방의 값이 남아 있을 수 있다). */
export function coveredByZeta(page: Page, pageDialogOpen: boolean, roomBlocked: boolean): boolean {
  return pageDialogOpen || (page.kind === "room" && roomBlocked);
}

export function plotIdFromPath(pathname: string): string | null {
  return pathname.match(/\/plots\/([0-9a-f-]{36})/)?.[1] ?? null;
}

/** 지금 문서의 <link rel="canonical">(대화방에서는 그 방 플롯의 프로필 주소)에서 플롯 id를 읽는다. */
export function canonicalPlotId(doc: Document): string | null {
  return plotIdFromPath(doc.querySelector<HTMLLinkElement>('link[rel="canonical"]')?.href ?? "");
}

/**
 * 대화방의 플롯 id. 서버 HTML에는 없고 화면이 그려진 뒤 canonical에만 생긴다.
 * 제타는 페이지 이동 없이 주소만 바꾸므로 방에 들어온 직후의 canonical은 이전 페이지 값일 수 있다
 * (실제로 이전 방의 플롯을 잡은 적 있음). 그래서 들어온 순간 값(previous)에서 바뀌기를 기다리고,
 * 끝내 안 바뀌면 같은 플롯의 다른 방으로 보고 그 값을 쓴다.
 */
export function waitRoomPlotId(previous: string | null, timeoutMs = 3000): Promise<string | null> {
  return new Promise((resolve) => {
    const started = performance.now();
    const loop = () => {
      const id = canonicalPlotId(document);
      if (id && id !== previous) return resolve(id);
      if (performance.now() - started > timeoutMs) return resolve(id);
      setTimeout(loop, 100);
    };
    loop();
  });
}
