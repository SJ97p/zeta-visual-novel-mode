// @vitest-environment jsdom
// 화면에 뜬 대화상자(광고·안내 창) 찾기. jsdom은 크기를 계산하지 않아 data-size로 크기를 흉내 낸다.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { findOpenDialog, findPortalLayer } from "../src/shared/dialogs";
import { isBlocked } from "../src/frame/actions";

beforeEach(() => {
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLElement) {
    const size = Number(this.dataset.size ?? 0);
    return { width: size, height: size, top: 0, left: 0, right: size, bottom: size, x: 0, y: 0, toJSON: () => ({}) } as DOMRect;
  });
});
afterEach(() => vi.restoreAllMocks());

describe("findOpenDialog", () => {
  it("보이는 대화상자를 찾고, 크기가 없는(숨겨 둔) 틀은 무시한다", () => {
    document.body.innerHTML = `<div role="dialog" data-size="0"></div><div aria-modal="true" data-size="400" id="ad">광고</div>`;
    expect(findOpenDialog(document)?.id).toBe("ad");
    document.body.innerHTML = `<div role="dialog" data-size="10"></div>`;
    expect(findOpenDialog(document)).toBeNull();
  });

  it("직접 다루는 창(skip)과 그 안팎은 빼고 본다", () => {
    document.body.innerHTML = `<div aria-modal="true" data-size="400"><div role="dialog" class="mine" data-size="400"></div></div>`;
    expect(findOpenDialog(document, ".mine")).toBeNull();
  });
});

describe("isBlocked — 포털 밖의 창", () => {
  it("대화 화면 어디든 보이는 창이 뜨면 막는다(광고 등)", () => {
    document.body.innerHTML = `<div role="log" aria-label="Chat messages"></div>
      <div id="portal-container"><div data-testid="action-panel-pop-layer"></div></div>
      <div role="alertdialog" data-size="300">광고</div>`;
    expect(isBlocked(document)).toBe(true);
  });
});

describe("findPortalLayer — 바깥 페이지 포털", () => {
  it("role 표시 없는 제타패스 안내 창도 포털 안에 보이는 층이 있으면 찾고, 빈 포털은 무시한다", () => {
    document.body.innerHTML = `<div id="portal-container" data-size="900"><div class="sheet" data-size="900">제타패스</div></div>`;
    expect(findPortalLayer(document)?.className).toBe("sheet");
    document.body.innerHTML = `<div id="portal-container" data-size="900"><div data-size="0"></div></div>`;
    expect(findPortalLayer(document)).toBeNull();
  });
});
