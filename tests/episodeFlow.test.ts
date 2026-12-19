// 에피소드 고르기 흐름: idle → asking → choosing → switching → done, 그리고 고를 것이 없을 때 바로 끝나는지 검사한다.
import { describe, expect, it } from "vitest";
import type { Episode, TopCommand } from "../src/messages/protocol";
import { EpisodeFlow } from "../src/top/room/episodeFlow";
import { episodesView } from "../src/top/views";

const ep = (title: string): Episode => ({ title, subtitle: "", preview: [] });

function setup() {
  const sent: TopCommand[] = [];
  let done = 0;
  const flow = new EpisodeFlow(
    (cmd) => sent.push(cmd),
    () => done++,
  );
  return { flow, sent, done: () => done };
}

describe("EpisodeFlow", () => {
  it("고를 수 없으면 묻지 않는다", () => {
    const { flow, sent } = setup();
    flow.maybeAsk();
    expect(sent).toEqual([]);
    expect(flow.choosing).toBe(false);
  });

  it("다른 에피소드를 고르면 바뀐 오프닝이 온 뒤 끝난다", () => {
    const { flow, sent, done } = setup();
    flow.receive({ type: "episodeChoice", available: true });
    flow.maybeAsk();
    expect(sent).toEqual([{ type: "openEpisodes" }]);
    expect(episodesView(flow)).toEqual({ items: [], busy: true, failed: false });

    flow.receive({ type: "episodes", items: [ep("A"), ep("B")], current: 0 });
    expect(episodesView(flow)).toEqual({ items: [ep("A"), ep("B")], busy: false, failed: false });

    flow.pick(1);
    expect(sent.at(-1)).toEqual({ type: "startEpisode", index: 1 });
    expect(flow.choosing).toBe(true);
    expect(done()).toBe(0);

    flow.receive({ type: "episodeStarted", ok: true });
    expect(flow.choosing).toBe(false);
    expect(done()).toBe(1);

    flow.maybeAsk(); // 한 방에서 한 번만 묻는다
    expect(sent.filter((c) => c.type === "openEpisodes")).toHaveLength(1);
  });

  it("바꾸지 못하면 안내와 함께 고르는 화면으로 돌아오고, 다시 고를 수 있다", () => {
    const { flow, sent, done } = setup();
    flow.receive({ type: "episodeChoice", available: true });
    flow.maybeAsk();
    flow.receive({ type: "episodes", items: [ep("A"), ep("B")], current: 0 });
    flow.pick(1);
    flow.receive({ type: "episodeStarted", ok: false });
    expect(episodesView(flow)).toEqual({ items: [ep("A"), ep("B")], busy: false, failed: true });
    expect(done()).toBe(0);

    flow.pick(1);
    expect(sent.filter((c) => c.type === "startEpisode")).toHaveLength(2);
    expect(episodesView(flow)).toEqual({ items: [], busy: true, failed: false });
    flow.receive({ type: "episodeStarted", ok: true });
    expect(done()).toBe(1);
  });

  it("지금 에피소드를 고르면 창만 닫고 끝난다", () => {
    const { flow, sent, done } = setup();
    flow.receive({ type: "episodeChoice", available: true });
    flow.maybeAsk();
    flow.receive({ type: "episodes", items: [ep("A"), ep("B")], current: 0 });
    flow.pick(0);
    expect(sent.at(-1)).toEqual({ type: "closeEpisodes" });
    expect(done()).toBe(1);
  });

  it("목록이 하나뿐이면 고를 것 없이 끝난다", () => {
    const { flow, sent, done } = setup();
    flow.receive({ type: "episodeChoice", available: true });
    flow.maybeAsk();
    flow.receive({ type: "episodes", items: [ep("A")], current: 0 });
    expect(sent.at(-1)).toEqual({ type: "closeEpisodes" });
    expect(done()).toBe(1);
    expect(episodesView(flow)).toBeNull();
  });
});
