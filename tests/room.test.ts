// @vitest-environment jsdom
// 대화방 상태: 켤 때 최신으로 다시 시작, 백로그에서 고른 줄·처음부터 재생.
import { describe, expect, it } from "vitest";
import type { Block, Transcript } from "../src/zeta/transcript";
import { RoomSession } from "../src/top/room/room";
import { backlogView } from "../src/top/views";

const said = (id: string, speaker: string, text: string, user = false): Block => ({
  kind: user ? "user" : "character",
  id,
  speaker,
  avatarUrl: null,
  paragraphs: [{ kind: "speech", runs: [{ text, strong: false }] }],
});
const t = (blocks: Block[], atStart = false): Transcript => ({ roomTitle: "", blocks, generating: false, atStart });
const talk = [said("m1", "은채", "처음. 둘째."), said("m2", "JR", "응.", true), said("m3", "은채", "마지막.")];

describe("RoomSession 시작 위치와 백로그", () => {
  it("목록을 맨 아래로 내렸다는 답(atLatest)이 오면 마지막 내 말 다음부터 다시 재생한다", () => {
    const room = new RoomSession();
    room.receive({ type: "transcript", transcript: t(talk) });
    room.jumpTo(0);
    expect(room.player.index).toBe(0);
    room.receive({ type: "atLatest" }); // 첫 소식 때 스스로 맨 아래로 내려 달라고 했다
    expect(room.player.index).toBe(3); // 0·1 은채, 2 내 말, 3 마지막
  });

  it("백로그는 말 단위로 묶고 지금 줄을 표시하며, 고르면 그 줄부터 재생하고 닫힌다", () => {
    const room = new RoomSession();
    room.receive({ type: "transcript", transcript: t(talk) });
    room.setBacklogOpen(true);
    const view = backlogView(room);
    expect(view.entries.map((e) => [e.index, e.speaker, e.text, e.current])).toEqual([
      [0, "은채", "처음. 둘째.", false],
      [2, "JR", "응.", false],
      [3, "은채", "마지막.", true],
    ]);
    expect(view.canLoadMore).toBe(true);
    room.jumpTo(0);
    expect(room.player.index).toBe(0);
    expect(room.backlogOpen).toBe(false);
  });

  it("처음부터: 첫 대화까지 불러왔다는 답이 오면 맨 앞에서 재생한다", () => {
    const room = new RoomSession();
    room.receive({ type: "transcript", transcript: t(talk) });
    room.setBacklogOpen(true);
    room.loadOlder(true);
    expect(backlogView(room).loading).toBe(true);
    room.receive({ type: "transcript", transcript: t([said("m0", "은채", "아주 처음."), ...talk], true) });
    room.receive({ type: "historyLoaded" });
    expect(room.player.index).toBe(0);
    expect(room.player.current).toMatchObject({ runs: [{ text: "아주 처음." }] });
    expect(room.backlogOpen).toBe(false);
    expect(backlogView(room).canLoadMore).toBe(false);
  });
});
