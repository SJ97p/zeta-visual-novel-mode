// @vitest-environment jsdom
// 스탠딩 그림 고르기: 캐릭터는 누끼가 안 되면 초상화, 직접 만든 유저 프로필은 사람이 확인될 때만 세우고 아니면 실루엣.
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Block } from "../src/zeta/transcript";
import type { StandingMode } from "../src/top/images/cutout";
import { readyStanding } from "../src/top/images/readyStanding";
import { RoomSession } from "../src/top/room/room";
import { roomView } from "../src/top/views";

vi.mock("../src/top/images/readyStanding", () => ({ readyStanding: vi.fn() }));
vi.mock("../src/top/images/preload", () => ({ preload: vi.fn(), preloadAll: vi.fn() }));

const CHARACTER = "https://image.zeta-ai.io/profile-image/p/a.png";
const USER_MADE = "https://image.zeta-ai.io/user-plot-chat-profile-image/u1";

const DEFAULT_ICON = "https://image.zeta-ai.io/user-chat-profile-image/default-profile-light.png";

/** 그 그림을 가진 사람이 혼자 말하는 장면의 가운데 스탠딩. answers = 품질별로 표가 주는 답. */
function center(avatarUrl: string, mode: StandingMode, answers: Partial<Record<StandingMode, string | null>>) {
  vi.mocked(readyStanding).mockImplementation((_url, m) => answers[m]);
  const kind = avatarUrl.includes("/user-") ? "user" : "character";
  const block: Block = { kind, id: "a", speaker: "하나", avatarUrl, paragraphs: [{ kind: "speech", runs: [{ text: "안녕.", strong: false }] }] };
  const room = new RoomSession();
  room.receive({ type: "transcript", transcript: { roomTitle: "", blocks: [block], generating: false } });
  const { image, cutout } = roomView(room, true, null, mode).sprites.center!;
  return { image, cutout };
}

describe("스탠딩 그림 고르기", () => {
  beforeEach(() => vi.mocked(readyStanding).mockReset());

  it("캐릭터: 누끼를 기다리는 동안과 누끼가 안 됐을 때는 원본 초상화", () => {
    expect(center(CHARACTER, "cutout", { portrait: CHARACTER })).toEqual({ image: CHARACTER, cutout: false });
    expect(center(CHARACTER, "cutout", { cutout: CHARACTER })).toEqual({ image: CHARACTER, cutout: false });
    expect(center(CHARACTER, "cutout", { cutout: "data:cut" })).toEqual({ image: "data:cut", cutout: true });
  });

  it("직접 만든 유저 프로필: 고품질에서 사람이 확인되면 누끼로 세운다", () => {
    expect(center(USER_MADE, "cutout", { cutout: "data:cut" })).toEqual({ image: "data:cut", cutout: true });
  });

  it("직접 만든 유저 프로필: 기다리는 중·사람 없음·저사양은 실루엣", () => {
    const silhouette = { image: null, cutout: false };
    expect(center(USER_MADE, "cutout", { portrait: USER_MADE })).toEqual(silhouette);
    expect(center(USER_MADE, "cutout", { cutout: USER_MADE })).toEqual(silhouette);
    expect(center(USER_MADE, "portrait", { portrait: USER_MADE })).toEqual(silhouette);
  });

  it("제타 기본 아이콘: 품질과 상관없이 실루엣", () => {
    const silhouette = { image: null, cutout: false };
    expect(center(DEFAULT_ICON, "portrait", { portrait: DEFAULT_ICON })).toEqual(silhouette);
    expect(center(DEFAULT_ICON, "cutout", { cutout: "data:cut", portrait: DEFAULT_ICON })).toEqual(silhouette);
  });
});

describe("스탠딩 움직임", () => {
  const say = (id: string, kind: "character" | "user", speaker: string, text: string): Block => ({
    kind, id, speaker, avatarUrl: null, paragraphs: [{ kind: "speech", runs: [{ text, strong: false }] }],
  });

  it("둘이 서 있으면 말하는 쪽만 움직이고 듣는 쪽은 가만히 있다", () => {
    const room = new RoomSession();
    const blocks = [say("a", "character", "하나", "안녕."), say("b", "user", "JR", "뭐라고?!")];
    room.receive({ type: "transcript", transcript: { roomTitle: "", blocks, generating: false } });
    room.jumpTo(1);
    const { left, right } = roomView(room, true, null, "portrait").sprites;
    expect([left!.name, left!.motion.emotion]).toEqual(["JR", "flash"]);
    expect([right!.name, right!.motion.emotion]).toEqual(["하나", "none"]);
  });
});
