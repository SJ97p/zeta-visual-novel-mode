// @vitest-environment jsdom
// 미연시 화면을 실제로 그려 보는 검사. 같은 클래스 이름이 둘이라 플러그인 칩 줄이 숨겨지던 버그(2026-12-03)의 재발 방지.
import { beforeAll, describe, expect, it, vi } from "vitest";
import type { IntroView, OverlayHandlers, OverlayView } from "../src/top/screen/overlay";
import { Player } from "../src/script/player";
import { dialogueView } from "../src/top/views";

let Overlay: typeof import("../src/top/screen/overlay").Overlay;

beforeAll(async () => {
  // 익스텐션 API 대역(화면 코드가 모듈을 읽을 때 쓴다).
  vi.stubGlobal("chrome", {
    runtime: { getURL: (p: string) => `chrome-extension://test/${p}`, sendMessage: async () => ({ dataUrl: null }) },
    storage: { local: { get: async () => ({}), set: async () => {} } },
  });
  ({ Overlay } = await import("../src/top/screen/overlay"));
});

const noop = () => {};
const handlers: OverlayHandlers = {
  advance: noop, send: noop, toggleSuggestions: noop, pickSuggestion: noop, pickEpisode: vi.fn(), setAuto: noop,
  launch: noop, exit: noop, skipIntro: noop, startFromIntro: noop, toggleSkipTitle: noop, toggleStandingMode: noop, toggleFollow: noop,
  setBacklogOpen: noop, loadOlder: vi.fn(), jumpTo: vi.fn(),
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
    launcher: null, notice: null, visible: true, intro, title: "", dialogue: dialogueView(new Player(), { chat: false, hideLine: true }),
    sprites: { left: null, center: null, right: null },
    background: { url: null, sharp: false, fallback: null }, choices: { visible: false, items: [], pending: 0, remaining: null, label: "무료" },
    episodes: null, backlog: null, highQuality: false, ...overrides,
  };
}

describe("Overlay 타이틀 화면", () => {
  it("배지 줄과 플러그인 칩 줄이 아이콘과 함께 보인다", () => {
    const overlay = new Overlay(handlers);
    overlay.render(view());
    const root = document.querySelector("zeta-vn-root")!.shadowRoot!;
    const pluginRow = root.querySelector<HTMLElement>(".plugin-chips")!;
    expect(pluginRow.hidden).toBe(false);
    expect([...pluginRow.querySelectorAll(".chip")].map((c) => c.textContent)).toEqual(["웹툰", "퀘스트"]);
    expect(pluginRow.querySelectorAll("svg").length).toBe(2);
    expect(root.querySelectorAll(".chips.stats svg").length).toBe(2);
    expect(root.querySelector<HTMLElement>(".follow")!.textContent).toBe("팔로우");
  });

});

describe("Overlay 보낸 직후", () => {
  it("내 말이 대화에 들어오기 전에는 마지막으로 보던 줄을 다시 보여 주지 않고 빈 대사창에 대기 표시만 둔다", () => {
    const overlay = new Overlay(handlers);
    const player = new Player();
    const say = (id: string, text: string) => ({ kind: "narrator" as const, id, paragraphs: [{ kind: "narration" as const, runs: [{ text, strong: false }] }] });
    player.update({ roomTitle: "", blocks: [say("m1", "손끝으로 카디건 단추를 만지작거린다.")], generating: false });
    player.advance();
    player.advance(); // 끝까지 봄 → 입력 차례
    expect(player.phase).toBe("input");
    player.expectReply();
    overlay.render(view({ intro: null, dialogue: dialogueView(player, { chat: true, hideLine: false }) }));
    const roots = document.querySelectorAll("zeta-vn-root");
    const root = roots[roots.length - 1]!.shadowRoot!;
    const box = root.querySelector<HTMLElement>(".box")!;
    expect(box.hidden).toBe(false);
    expect(box.classList.contains("waiting")).toBe(true);
    expect(root.querySelector(".text")!.textContent).toBe("");
  });
});

describe("Overlay 입력 차례", () => {
  it("마지막 대사를 대사창에 남겨 둔 채 입력창을 띄운다(그 말을 보면서 대답하도록)", () => {
    const overlay = new Overlay(handlers);
    const player = new Player();
    const say = { kind: "narrator" as const, id: "m1", paragraphs: [{ kind: "narration" as const, runs: [{ text: "은채가 고개를 끄덕인다.", strong: false }] }] };
    player.update({ roomTitle: "", blocks: [say], generating: false });
    player.advance();
    player.advance();
    expect(player.phase).toBe("input");
    overlay.render(view({ intro: null, dialogue: dialogueView(player, { chat: true, hideLine: false }) }));
    const roots = document.querySelectorAll("zeta-vn-root");
    const root = roots[roots.length - 1]!.shadowRoot!;
    expect(root.querySelector<HTMLElement>(".input")!.hidden).toBe(false);
    expect(root.querySelector<HTMLElement>(".box")!.hidden).toBe(false);
    expect(root.querySelector(".text")!.textContent).toBe("은채가 고개를 끄덕인다.");
  });
});

describe("Overlay 백로그", () => {
  it("줄 수가 같아도 생성 중인 말의 글이 늘어나면 그 줄만 새로 그린다", () => {
    const overlay = new Overlay(handlers);
    const root = [...document.querySelectorAll("zeta-vn-root")].at(-1)!.shadowRoot!;
    const backlog = (text: string) => ({
      entries: [
        { index: 0, speaker: "은채", text: "처음.", isUser: false, current: false },
        { index: 2, speaker: "은채", text, isUser: false, current: true },
      ],
      canLoadMore: false, loading: false,
    });
    const rows = () => [...root.querySelectorAll<HTMLElement>(".backlog .entry")];
    overlay.render(view({ intro: null, backlog: backlog("지금") }));
    const [first] = rows();
    overlay.render(view({ intro: null, backlog: backlog("지금 막 늘어난 말.") }));
    expect(rows().map((row) => row.querySelector(".entry-text")!.textContent)).toEqual(["처음.", "지금 막 늘어난 말."]);
    expect(rows()[0]).toBe(first); // 바뀌지 않은 줄은 그대로라 누르던 중이어도 끊기지 않는다
  });

  it("목록을 그리고, 줄을 누르면 그 줄 번호로 jumpTo를 부른다. 첫 대화까지 불러왔으면 더 불러오기를 숨긴다", () => {
    const overlay = new Overlay(handlers);
    const backlog = {
      entries: [
        { index: 0, speaker: "은채", text: "처음.", isUser: false, current: false },
        { index: 2, speaker: "JR", text: "응.", isUser: true, current: true },
      ],
      canLoadMore: false,
      loading: false,
    };
    overlay.render(view({ intro: null, backlog }));
    const roots = document.querySelectorAll("zeta-vn-root");
    const root = roots[roots.length - 1]!.shadowRoot!;
    const entries = root.querySelectorAll<HTMLElement>(".backlog .entry");
    expect([...entries].map((e) => e.textContent)).toEqual(["은채처음.", "JR응."]);
    expect(entries[1]!.classList.contains("current")).toBe(true);
    expect(root.querySelector<HTMLElement>(".backlog-more")!.hidden).toBe(true);
    entries[0]!.click();
    expect(handlers.jumpTo).toHaveBeenCalledWith(0);
  });
});

describe("Overlay 에피소드 선택지", () => {
  it("고르는 중에는 대사창·입력 대신 좌우 에피소드 카드(이미지·미리보기 포함)를 보여 주고, 시작하기를 누르면 그 번호를 넘긴다", () => {
    const overlay = new Overlay(handlers);
    const says = (text: string) => [{ kind: "speech" as const, runs: [{ text, strong: false }] }];
    const episodes = {
      items: [
        {
          title: "밤에 찾아온 친구의 아내",
          subtitle: "한 줄 A",
          preview: [
            { kind: "image" as const, id: "a#0", url: "https://image.zeta-ai.io/plot-intro-image/x", width: 0, height: 0 },
            { kind: "narrator" as const, id: "a#1", paragraphs: [{ kind: "narration" as const, runs: [{ text: "늦은 밤.", strong: false }] }] },
            { kind: "character" as const, id: "a#2", speaker: "은채", avatarUrl: "https://image.zeta-ai.io/profile-image/x", paragraphs: says("안녕하세요") },
          ],
        },
        { title: "어느새 익숙해진 우리", subtitle: "한 줄 B", preview: [] },
      ],
      busy: false,
      failed: false,
    };
    overlay.render(view({ intro: null, episodes }));
    const roots = document.querySelectorAll("zeta-vn-root");
    const root = roots[roots.length - 1]!.shadowRoot!;
    expect(root.querySelector<HTMLElement>(".episodes")!.hidden).toBe(false);
    expect(root.querySelector<HTMLElement>(".input")!.hidden).toBe(true);
    const cards = [...root.querySelectorAll<HTMLElement>(".episodes .episode")];
    expect(cards.map((c) => c.querySelector("h3")!.textContent)).toEqual(["밤에 찾아온 친구의 아내", "어느새 익숙해진 우리"]);
    expect(cards[0]!.querySelector<HTMLImageElement>(".ep-image")!.src).toContain("plot-intro-image");
    expect(cards[0]!.querySelector(".ep-narration em")!.textContent).toBe("늦은 밤.");
    expect(cards[0]!.querySelector(".ep-name")!.textContent).toBe("은채");
    expect(cards[0]!.querySelector(".ep-bubble")!.textContent).toContain("안녕하세요");
    const start = cards[1]!.querySelector<HTMLButtonElement>(".episode-start")!;
    expect(start.textContent).toBe("어느새 익숙해진 우리로 시작하기");
    // 한 번에 한 장: 다음을 누르면 두 번째 장으로 옮겨지고, 끝에서는 다음 버튼이 꺼진다.
    root.querySelector<HTMLButtonElement>(".episodes .next")!.click();
    expect(root.querySelector<HTMLElement>(".episodes .track")!.style.transform).toBe("translateX(-100%)");
    expect(root.querySelector<HTMLButtonElement>(".episodes .next")!.disabled).toBe(true);
    expect(root.querySelectorAll(".episodes .dot.on").length).toBe(1);
    start.click();
    expect(handlers.pickEpisode).toHaveBeenCalledWith(1);

    overlay.render(view({ intro: null, episodes: null }));
    expect(root.querySelector<HTMLElement>(".episodes")!.hidden).toBe(true);
  });
});

describe("Overlay 인물 움직임", () => {
  it("줄이 바뀔 때 한 번 틀고, 그림만 바뀌면 다시 틀지 않으며, 다음 줄에서 푼다", () => {
    const overlay = new Overlay(handlers);
    const draw = (image: string | null, emotion: "none" | "slow", line: string) =>
      overlay.render(view({ intro: null, sprites: { left: null, right: null, center: { name: "하나", image, cutout: false, listening: false, motion: { emotion, line } } } }));
    const roots = document.querySelectorAll("zeta-vn-root");
    const body = roots[roots.length - 1]!.shadowRoot!.querySelector<HTMLElement>(".sprite.center .body")!;
    const changes = vi.spyOn(body, "className", "set");
    draw(null, "slow", "l1");
    expect(body.classList.contains("move-slow")).toBe(true);
    draw("a.png", "slow", "l1");
    expect(changes).toHaveBeenCalledTimes(1);
    draw("a.png", "none", "l2");
    expect(body.className).toBe("body");
  });
});

describe("Overlay 실패 안내", () => {
  const lastRoot = () => [...document.querySelectorAll("zeta-vn-root")].at(-1)!.shadowRoot!;

  it("에피소드를 바꾸지 못하면 고르는 화면에 안내를 띄운다", () => {
    const overlay = new Overlay(handlers);
    const items = [{ title: "A", subtitle: "", preview: [] }, { title: "B", subtitle: "", preview: [] }];
    overlay.render(view({ intro: null, episodes: { items, busy: false, failed: true } }));
    expect(lastRoot().querySelector(".episodes .hint")!.textContent).toBe("이야기를 바꾸지 못했어요. 다시 골라 주세요.");
    expect(lastRoot().querySelectorAll(".episode")).toHaveLength(2);
    overlay.render(view({ intro: null, episodes: { items, busy: false, failed: false } }));
    expect(lastRoot().querySelector(".episodes .hint")!.textContent).toBe("");
  });

  it("대화를 시작하지 못한 안내는 미연시 화면이 꺼져 있어도 보인다", () => {
    const overlay = new Overlay(handlers);
    const notice = lastRoot().querySelector<HTMLElement>(".notice")!;
    overlay.render(view({ visible: false, launcher: "미연시로 시작", notice: "못했어요" }));
    expect([notice.hidden, notice.textContent]).toEqual([false, "못했어요"]);
    overlay.render(view({ visible: false, launcher: "미연시로 시작" }));
    expect(notice.hidden).toBe(true);
  });
});
