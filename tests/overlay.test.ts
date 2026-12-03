// @vitest-environment jsdom
// 미연시 화면을 실제로 그려 보는 검사. 같은 클래스 이름이 둘이라 플러그인 칩 줄이 숨겨지던 버그(2026-12-03)의 재발 방지.
import { beforeAll, describe, expect, it, vi } from "vitest";
import type { IntroView, OverlayHandlers, OverlayView } from "../src/top/overlay";
import { Player } from "../src/script/player";

let Overlay: typeof import("../src/top/overlay").Overlay;

beforeAll(async () => {
  // 익스텐션 API 대역(화면 코드가 모듈을 읽을 때 쓴다).
  vi.stubGlobal("chrome", {
    runtime: { getURL: (p: string) => `chrome-extension://test/${p}`, sendMessage: async () => ({ dataUrl: null }) },
    storage: { local: { get: async () => ({}), set: async () => {} } },
  });
  ({ Overlay } = await import("../src/top/overlay"));
});

const noop = () => {};
const handlers: OverlayHandlers = {
  advance: noop, send: noop, toggleSuggestions: noop, pickSuggestion: noop, openPlugins: vi.fn(), setAuto: noop,
  launch: noop, exit: noop, skipIntro: noop, startFromIntro: noop, toggleSkipTitle: noop, toggleStandingMode: noop, toggleFollow: noop,
};

const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="M3 3h18v18H3z"/></svg>`;
const intro: IntroView = {
  showTitle: true,
  title: "서이안",
  tagline: "한 줄 소개",
  tags: ["#로맨스"],
  stats: [{ text: "언리밋", icon: svg }, { text: "8.0만", icon: svg }],
  plugins: [{ text: "웹툰", icon: svg }, { text: "퀘스트", icon: svg }],
  coverUrl: null,
  creatorName: "코드네온",
  creatorHandle: "@Neon1230",
  creatorBadges: [],
  creatorIcon: null,
  follow: "팔로우",
  progressText: "",
  ready: false,
  cast: null,
  loading: false,
  titleSkipped: false,
};

function view(overrides: Partial<OverlayView> = {}): OverlayView {
  return {
    launcher: null, visible: true, intro, title: "", player: new Player(), stage: { mode: "empty" },
    background: { url: null, sharp: false, fallback: null }, choices: { visible: false, items: [], pending: 0, remaining: null },
    standing: "portrait", ...overrides,
  };
}

describe("Overlay 타이틀 화면", () => {
  it("배지 줄과 플러그인 칩 줄이 아이콘과 함께 보이고, 연출 중에는 위쪽 플러그인 버튼만 숨긴다", () => {
    const overlay = new Overlay(handlers);
    overlay.render(view());
    const root = document.querySelector("zeta-vn-root")!.shadowRoot!;
    const pluginRow = root.querySelector<HTMLElement>(".plugin-chips")!;
    expect(pluginRow.hidden).toBe(false);
    expect([...pluginRow.querySelectorAll(".chip")].map((c) => c.textContent)).toEqual(["웹툰", "퀘스트"]);
    expect(pluginRow.querySelectorAll("svg").length).toBe(2);
    expect(root.querySelectorAll(".chips.stats svg").length).toBe(2);
    expect(root.querySelector<HTMLElement>(".controls .plugins")!.hidden).toBe(true);
    expect(root.querySelector<HTMLElement>(".follow")!.textContent).toBe("팔로우");
  });

  it("연출이 끝나면 위쪽 플러그인 버튼이 보이고, 누르면 플러그인 패널 열기로 이어진다", () => {
    const overlay = new Overlay(handlers);
    overlay.render(view({ intro: null }));
    const roots = document.querySelectorAll("zeta-vn-root");
    const root = roots[roots.length - 1]!.shadowRoot!;
    const button = root.querySelector<HTMLButtonElement>(".controls .plugins")!;
    expect(button.hidden).toBe(false);
    button.click();
    expect(handlers.openPlugins).toHaveBeenCalled();
  });
});
