// 이번 접속에서 본 대화 행 모음: 가상 스크롤로 사라진 행도 남고, 목록이 통째로 바뀌면 다시 모은다.
import { describe, expect, it } from "vitest";
import { History } from "../src/frame/history";
import type { Row } from "../src/frame/reader";

const row = (index: number, key = `message-${index}`): Row => ({ index, key, blocks: [{ kind: "unknown", id: key, text: String(index) }] });

describe("History", () => {
  it("위로 스크롤해 최신 행이 지워져도 남기고, 번호 순서로 돌려준다", () => {
    const h = new History();
    h.update([row(8), row(9), row(10)]);
    const all = h.update([row(3), row(4), row(5)]); // 위로 스크롤: 8~10은 DOM에서 사라짐
    expect(all.map((r) => r.index)).toEqual([3, 4, 5, 8, 9, 10]);
    expect(h.atStart).toBe(false);
    h.update([row(0, "first-guide"), row(1)]);
    expect(h.atStart).toBe(true);
  });

  it("같은 번호의 키가 바뀌면(내 말 pending → message, 답 local-reply) 새로 읽은 것으로 덮어쓴다", () => {
    const h = new History();
    h.update([row(24, "pending-user-message"), row(25, "local-reply-4")]);
    const all = h.update([row(24, "message-X"), row(25, "local-reply-4"), row(26, "pending-user-message")]);
    expect(all.map((r) => r.key)).toEqual(["message-X", "local-reply-4", "pending-user-message"]);
  });

  it("저장된 말이 다른 번호로 보이면 목록이 통째로 바뀐 것으로 보고 처음부터 다시 모은다", () => {
    const h = new History();
    h.update([row(1, "message-A"), row(2, "message-B"), row(3, "message-C")]);
    const all = h.update([row(5, "message-A")]);
    expect(all.map((r) => r.index)).toEqual([5]);
  });
});
