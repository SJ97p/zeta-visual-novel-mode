// 스탠딩 배치 규칙(Docs/Intent/VisualNovelMode.md 기능 요구 7, "세부 기본값").
// 최근 화자 블록 RECENT개 안의 서로 다른 화자가 정확히 2명이면 양옆, 아니면 지금 화자 한 명을 가운데.
import type { Line, Speaker } from "./lines";

export const RECENT = 4;

/** 최근 화자들로 줄마다 스탠딩을 가운데 한 명 또는 양옆 두 명으로 배치한다. 구현: SJ97p */
export type Stage =
  | { mode: "empty" }
  | { mode: "center"; speaker: Speaker }
  /** left/right에 서고, active 쪽이 지금 말하는 사람. 유저가 있으면 유저가 왼쪽. */
  | { mode: "pair"; left: Speaker; right: Speaker; active: "left" | "right" | null };

/**
 * @param lines 대본 전체
 * @param upto 지금 보여 주는 줄의 위치(포함)
 */
export function stageAt(lines: Line[], upto: number): Stage {
  const recent: Speaker[] = [];
  let lastBlock = "";
  for (let i = Math.min(upto, lines.length - 1); i >= 0 && recent.length < RECENT; i--) {
    const line = lines[i]!;
    if (line.kind !== "text" || !line.speaker) continue;
    const block = line.block;
    if (block === lastBlock) continue; // 화자 "블록" 단위로 센다(한 블록의 여러 문장은 한 번)
    lastBlock = block;
    recent.push(line.speaker);
  }

  const current = recent[0];
  if (!current) return { mode: "empty" };

  const distinct: Speaker[] = [];
  for (const s of recent) if (!distinct.some((d) => d.name === s.name)) distinct.push(s);
  if (distinct.length !== 2) return { mode: "center", speaker: current };

  const [a, b] = distinct as [Speaker, Speaker];
  // 자리가 말할 때마다 뒤바뀌지 않게: 유저는 항상 왼쪽, 캐릭터끼리면 대본에 먼저 등장한 쪽이 왼쪽.
  const aFirst = a.isUser || (!b.isUser && firstAppearance(lines, a.name) <= firstAppearance(lines, b.name));
  const left = aFirst ? a : b;
  const right = aFirst ? b : a;
  const speaking = currentSpeaker(lines, upto);
  const active = speaking ? (speaking.name === left.name ? "left" : speaking.name === right.name ? "right" : null) : null;
  return { mode: "pair", left, right, active };
}

function firstAppearance(lines: Line[], name: string): number {
  return lines.findIndex((l) => l.kind === "text" && l.speaker?.name === name);
}

/** 지금 줄이 화자 있는 줄이면 그 화자. 서술 줄이면 null(둘 다 듣는 상태). */
function currentSpeaker(lines: Line[], upto: number): Speaker | null {
  const line = lines[upto];
  return line && line.kind === "text" ? line.speaker : null;
}
