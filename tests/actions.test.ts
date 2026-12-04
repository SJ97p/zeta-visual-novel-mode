// @vitest-environment jsdom
// 제타 원래 UI를 보여 줘야 하는 상태 판정(포털 창, 첫 장면 프로필 선택).
import { describe, expect, it } from "vitest";
import { isBlocked } from "../src/frame/actions";

function doc(items: string, portal = "") {
  document.body.innerHTML = `<div role="log" aria-label="Chat messages">${items}</div>
    <div id="portal-container"><div data-testid="action-panel-pop-layer"></div>${portal}</div>`;
  return document;
}
const item = (i: number, html: string) => `<div data-index="${i}" data-key="k${i}">${html}</div>`;

describe("isBlocked", () => {
  it("평소에는 막지 않는다", () => {
    expect(isBlocked(doc(item(1, "<div class='chat'>안녕</div>")))).toBe(false);
  });

  it("포털에 창이 열리면 막는다", () => {
    expect(isBlocked(doc(item(1, "안녕"), `<section role="dialog">플러그인</section>`))).toBe(true);
  });

  it("대화 맨 끝이 프로필 선택 화면이면 막는다(첫 장면)", () => {
    expect(isBlocked(doc(item(1, "시작 이미지") + item(2, "<h2>프로필을 선택하세요</h2><button>선택</button>")))).toBe(true);
  });

  it("프로필 선택 뒤에 메시지가 이어지면(선택 끝) 막지 않는다", () => {
    expect(isBlocked(doc(item(2, "<h2>프로필을 선택하세요</h2>") + item(3, "<div class='chat'>첫 대사</div>")))).toBe(false);
  });
});
