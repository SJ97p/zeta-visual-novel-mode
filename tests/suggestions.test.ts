// 추천 상태: 화면은 누르는 즉시 반응하고, 제타에는 연타가 멈춘 뒤 최종 상태만 한 번 보내는지 검사한다.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Suggestions } from "../src/messages/protocol";
import { SuggestionState } from "../src/top/room/suggestions";
import { choicesView } from "../src/top/views";

const item = (text: string) => [{ kind: "speech" as const, runs: [{ text, strong: false }] }];
const zeta = (s: Partial<Suggestions>): Suggestions => ({ open: true, loading: false, items: [], remaining: 3, label: "무료", ...s });

describe("SuggestionState", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it("연타해도 멈춘 뒤 최종 상태만 한 번 보낸다", () => {
    const sent: boolean[] = [];
    const s = new SuggestionState((open) => sent.push(open));
    s.toggle();
    s.toggle();
    s.toggle();
    expect(choicesView(s).visible).toBe(true); // 화면은 바로 반응
    expect(sent).toEqual([]);
    vi.advanceTimersByTime(200);
    expect(sent).toEqual([true]);
  });

  it("열었는데 아직 받은 추천이 없으면 빈 카드 3칸", () => {
    const s = new SuggestionState(() => {});
    s.toggle();
    expect(choicesView(s).pending).toBe(3);
    s.receive(zeta({ items: [item("하나")], loading: true }));
    expect(choicesView(s).items).toHaveLength(1);
    expect(choicesView(s).pending).toBe(2);
  });

  it("닫았다 다시 열면 받아 둔 추천을 바로 보여 주고, reset 뒤에는 잊는다", () => {
    const s = new SuggestionState(() => {});
    s.toggle();
    s.receive(zeta({ items: [item("a"), item("b"), item("c")] }));
    s.toggle(); // 닫기
    s.receive(zeta({ open: false, items: [] }));
    s.toggle(); // 다시 열기
    expect(choicesView(s).items).toHaveLength(3);
    s.reset();
    expect(choicesView(s).visible).toBe(false);
    s.toggle();
    expect(choicesView(s).items).toHaveLength(0);
  });

  it("reset은 아직 보내지 않은 명령을 취소한다", () => {
    const sent: boolean[] = [];
    const s = new SuggestionState((open) => sent.push(open));
    s.toggle();
    s.reset();
    vi.advanceTimersByTime(500);
    expect(sent).toEqual([]);
  });
});
