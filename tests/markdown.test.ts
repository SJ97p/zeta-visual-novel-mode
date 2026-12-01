import { describe, expect, it } from "vitest";
import { parseMarkdown } from "../src/shared/markdown";

describe("parseMarkdown", () => {
  it("*묘사*와 대사를 나누고 **강조**를 표시한다", () => {
    expect(parseMarkdown("*문을 연다.* 안녕? **진짜** 왔네")).toEqual([
      { kind: "narration", runs: [{ text: "문을 연다.", strong: false }] },
      { kind: "speech", runs: [{ text: " 안녕? ", strong: false }, { text: "진짜", strong: true }, { text: " 왔네", strong: false }] },
    ]);
  });

  it("생성 중이라 닫히지 않은 *는 줄 끝까지 묘사로 본다", () => {
    expect(parseMarkdown("*마왕이 옥좌에서")).toEqual([{ kind: "narration", runs: [{ text: "마왕이 옥좌에서", strong: false }] }]);
  });

  it("줄마다 따로 읽고 ***는 묘사+강조다", () => {
    const p = parseMarkdown("첫 줄\n***외침***");
    expect(p).toEqual([
      { kind: "speech", runs: [{ text: "첫 줄", strong: false }] },
      { kind: "narration", runs: [{ text: "외침", strong: true }] },
    ]);
  });
});
