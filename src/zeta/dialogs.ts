// 화면에 떠 있는 대화상자(광고·안내·결제 창 등) 찾기. 바깥 페이지와 제타 iframe 양쪽에서 쓴다.
// 이런 창이 뜨면 미연시 화면을 잠시 내려 원래 화면을 보여 주고, 닫히면 돌아온다.

/** 대화상자로 보는 요소. 웹 표준 역할·속성이라 광고·안내 창 대부분이 이 중 하나를 쓴다. */
const DIALOG = '[role="dialog"], [role="alertdialog"], [aria-modal="true"], dialog[open]';
/** 이보다 작으면 창이 아니라 숨겨 둔 틀로 본다(px). */
const MIN_SIZE = 40;

// 화면에 보이는 대화상자 하나(없으면 null). skip에 맞는 요소(직접 대신 다루는 창 등)는 빼고 본다.
/** 화면에 떠 있는 대화상자(광고·안내·결제 창)를 찾는다. 구현: SJ97p */
export function findOpenDialog(root: ParentNode, skip?: string): HTMLElement | null {
  for (const el of root.querySelectorAll<HTMLElement>(DIALOG)) {
    if (skip && (el.closest(skip) || el.querySelector(skip))) continue;
    if (isShown(el)) return el;
  }
  return null;
}

function isShown(el: HTMLElement): boolean {
  const rect = el.getBoundingClientRect();
  if (rect.width < MIN_SIZE || rect.height < MIN_SIZE) return false;
  const style = getComputedStyle(el);
  return style.visibility !== "hidden" && Number(style.opacity) > 0.05;
}

/**
 * 바깥 페이지(zeta-ai.io)의 포털. 제타패스·광고 안내 창이 role 표시 없이 이 안에 그려진다(2026-12-04 실제 DOM, Docs/ZetaDom.md).
 * 평소에는 보이는 자식이 없다.
 */
const PAGE_PORTAL = "#portal-container";

/** 바깥 페이지 포털 안에 보이는 층(창)이 있으면 그 요소. */
export function findPortalLayer(root: ParentNode): HTMLElement | null {
  const portal = root.querySelector(PAGE_PORTAL);
  if (!portal) return null;
  return [...portal.children].find((el): el is HTMLElement => el instanceof HTMLElement && isShown(el)) ?? null;
}
