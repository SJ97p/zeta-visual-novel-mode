// 제타의 원문 표기(*묘사*, **강조**)를 단락으로 바꾼다.
// 답변이 생성되는 동안 제타는 서식을 입히지 않은 원문을 그대로 보여 주므로(Docs/ZetaDom.md "스트리밍"),
// 그때와 유저가 쓴 원문 메시지를 이 함수로 읽는다. 닫히지 않은 *는 줄 끝까지 묘사로 본다.
import type { Paragraph, Run } from "./transcript";

/** 제타 원문 표기(*묘사*, **강조**)를 단락 목록으로 바꾼다. 구현: SJ97p */
export function parseMarkdown(text: string): Paragraph[] {
  const result: Paragraph[] = [];

  for (const line of text.split("\n")) {
    let narration = false;
    let strong = false;
    let current: Paragraph | null = null;
    let buffer = "";

    const flush = () => {
      if (!buffer) return;
      const kind = narration ? "narration" : "speech";
      if (!current || current.kind !== kind) {
        current = { kind, runs: [] };
        result.push(current);
      }
      const runs: Run[] = current.runs;
      const last = runs[runs.length - 1];
      if (last && last.strong === strong) last.text += buffer;
      else runs.push({ text: buffer, strong });
      buffer = "";
    };

    for (let i = 0; i < line.length; ) {
      if (line.startsWith("***", i)) {
        flush();
        narration = !narration;
        strong = !strong;
        i += 3;
      } else if (line.startsWith("**", i)) {
        flush();
        strong = !strong;
        i += 2;
      } else if (line[i] === "*") {
        flush();
        narration = !narration;
        i += 1;
      } else {
        buffer += line[i];
        i += 1;
      }
    }
    flush();
  }

  return result;
}
