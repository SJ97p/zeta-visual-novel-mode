// @vitest-environment jsdom
// 대화 중 스탠딩 품질을 바꾸면 연출 없이 준비만 하고, 새 품질로 기록을 남기는지, 프로필에서 대화를 시작하지 못하면 알리는지 검사한다.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { getCutout, standingMode } from "../src/top/images/cutout";
import { preload } from "../src/top/images/preload";
import { IntroDirector } from "../src/top/intro/introDirector";
import type { PlotProfile } from "../src/top/plot/plotProfile";

vi.mock("../src/top/images/cutout", () => ({ getCutout: vi.fn(async () => "data:cut"), standingMode: vi.fn() }));
vi.mock("../src/top/images/preload", () => ({ preload: vi.fn(async () => true), preloadAll: vi.fn() }));

const profile = {
  plotId: "p1",
  title: "테스트",
  coverUrl: "cover.png",
  creator: { iconUrl: null },
  intro: [],
  characters: [{ name: "하나", imageUrls: ["a.png", "a2.png"], description: [] }],
} as unknown as PlotProfile;

describe("IntroDirector.prepareQuietly", () => {
  let store: Record<string, unknown>;
  beforeEach(() => {
    vi.mocked(getCutout).mockClear();
    store = {};
    vi.stubGlobal("chrome", {
      storage: { local: { get: async (key: string) => ({ [key]: store[key] }), set: async (items: object) => void Object.assign(store, items) } },
    });
  });

  it("연출을 띄우지 않고 캐릭터 대표 그림만 누끼한 뒤 기록을 남긴다", async () => {
    vi.mocked(standingMode).mockReturnValue("cutout");
    const intro = new IntroDirector();
    const job = intro.prepareQuietly(profile);
    expect(intro.session).toBeNull();
    await job;
    expect(intro.session).toBeNull();
    expect(vi.mocked(getCutout).mock.calls).toEqual([["a.png"]]);
    expect(store["prep:p1"]).toEqual({ version: "cutout-2", images: ["cover.png", "a.png", "a2.png"] });
  });

  it("준비하는 도중 품질을 또 바꾸면, 끝난 뒤 마지막 품질로 다시 준비한다", async () => {
    vi.mocked(standingMode).mockReturnValue("portrait");
    const intro = new IntroDirector();
    let release = () => {};
    vi.mocked(preload).mockImplementationOnce(() => new Promise((r) => (release = () => r(true))));
    const first = intro.prepareQuietly(profile);
    await new Promise((r) => setTimeout(r, 0));
    expect(store["prep:p1"]).toBeUndefined(); // 아직 준비하는 중

    vi.mocked(standingMode).mockReturnValue("cutout");
    const second = intro.prepareQuietly(profile);
    release();
    await first;
    expect(store["prep:p1"]).toMatchObject({ version: "preload-1" });
    await second;
    expect(store["prep:p1"]).toMatchObject({ version: "cutout-2" });
  });
});

describe("받지 못한 그림", () => {
  it("준비 기록에 넣지 않아 다음에 그 그림만 다시 준비한다", async () => {
    const store: Record<string, unknown> = {};
    vi.stubGlobal("chrome", {
      storage: { local: { get: async (key: string) => ({ [key]: store[key] }), set: async (items: object) => void Object.assign(store, items) } },
    });
    vi.mocked(standingMode).mockReturnValue("portrait");
    vi.mocked(preload).mockImplementation(async (url) => url !== "a2.png");
    const intro = new IntroDirector();
    await intro.prepareQuietly(profile);
    expect(store["prep:p1"]).toEqual({ version: "preload-1", images: ["cover.png", "a.png"] });

    vi.mocked(preload).mockClear();
    vi.mocked(preload).mockImplementation(async () => true);
    await intro.prepareQuietly(profile);
    expect(vi.mocked(preload).mock.calls).toEqual([["a2.png", true]]);
    expect(store["prep:p1"]).toEqual({ version: "preload-1", images: ["cover.png", "a.png", "a2.png"] });
  });
});

describe("IntroDirector 프로필에서 대화 시작", () => {
  const START = `<button data-testid="plot-profile-start-chat">이어서 대화하기</button>`;
  beforeEach(() => {
    vi.mocked(standingMode).mockReturnValue("portrait");
    vi.stubGlobal("chrome", { storage: { local: { get: async () => ({}), set: async () => {} } } });
  });

  /** 타이틀을 건너뛰어 바로 대화를 시작하게 한다. */
  async function skipIntro(html: string) {
    document.body.innerHTML = html;
    const intro = new IntroDirector();
    await intro.start(profile, "profile", false);
    expect(intro.startFailed).toBe(false);
    intro.finish();
    return intro;
  }

  it("시작 버튼을 누르면 실패가 아니다", async () => {
    expect((await skipIntro(START)).startFailed).toBe(false);
  });

  it.each([["없음", ""], ["꺼져 있음", START.replace("<button", "<button disabled")]])("시작 버튼이 %s: 실패로 알리고, 페이지를 떠나면 지운다", async (_name, html) => {
    const intro = await skipIntro(html);
    expect(intro.startFailed).toBe(true);
    intro.leavePage({ kind: "other" });
    expect(intro.startFailed).toBe(false);
  });
});
