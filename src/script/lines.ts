// Transcript(블록) → 미연시 대본(한 번에 한 줄씩 보여 줄 단위). 순수 함수만 둔다.
import { isCreatorImage, isDefaultProfile, originalImage } from "../zeta/imageUrl";
import type { Block, Run, Transcript } from "../zeta/transcript";
import { emotionOf, type Emotion } from "./emotion";

/** 제타 대화 기록을 한 번에 한 줄씩 보여 줄 미연시 대본 줄로 나눈다. 구현: SJ97p */
export interface Speaker {
  name: string;
  imageUrl: string | null;
  /** 누끼로 사람이 확인될 때만 세우는 그림(유저가 직접 만든 프로필). 그 밖에는 실루엣. */
  cutoutOnly: boolean;
  isUser: boolean;
}

export type Line =
  | {
      kind: "text";
      id: string;
      /** 이 줄이 나온 화자 블록(말풍선·서술 상자). 한 블록의 여러 문장을 한 번의 발화로 셀 때 쓴다. */
      block: string;
      /** 묘사는 이름표 없이, 대사는 이름표와 함께 보여 준다. 서술 상자(narrator)는 화자가 없다. */
      style: "narration" | "speech";
      speaker: Speaker | null;
      runs: Run[];
      /** 글자·대사창 연출. 대사에만 있다. */
      emotion: Emotion;
      /** 화자의 움직임. 대사와 묘사 모두에 있고, 화자가 없는 상황 서술은 none. */
      motion: Emotion;
    }
  | { kind: "image"; id: string; url: string; tall: boolean }
  | { kind: "unknown"; id: string; text: string };

/** 세로/가로 비율이 이보다 크면 세로로 긴 이미지(웹툰 컷 등)로 보고 배경으로 쓰지 않는다. */
export const TALL_RATIO = 1.5;

export function toLines(transcript: Transcript): Line[] {
  return transcript.blocks.flatMap(blockToLines);
}

/**
 * 마지막 내 말 뒤의 줄(지금 답변)은 "내 말 글 + 몇 번째 줄"로 id를 다시 붙인다.
 * 제타는 같은 말의 키를 상태에 따라 바꾼다(내 말 pending-user-message → message-…, 답 생성 칸 → local-reply-N → message-…).
 * 순서와 내 말 글로 붙인 id는 그대로라서, 재생기가 보던 줄을 글 비교 없이 그대로 찾는다.
 */
export function withReplyIds(lines: Line[]): Line[] {
  let lastUser = -1;
  lines.forEach((l, i) => {
    if (l.kind === "text" && l.speaker?.isUser) lastUser = i;
  });
  const user = lines[lastUser];
  const base = user?.kind === "text" ? `you:${user.runs.map((r) => r.text).join("")}` : "start";
  return lines.map((l, i) => (i > lastUser ? { ...l, id: `${base}>${i - lastUser - 1}` } : l));
}

function blockToLines(block: Block): Line[] {
  switch (block.kind) {
    case "image":
      return [{ kind: "image", id: block.id, url: originalImage(block.url), tall: block.width > 0 && block.height / block.width > TALL_RATIO }];
    case "unknown":
      return [{ kind: "unknown", id: block.id, text: block.text }];
    case "narrator":
    case "character":
    case "user": {
      const speaker: Speaker | null =
        block.kind === "narrator" ? null : toSpeaker(block.speaker, block.avatarUrl, block.kind === "user");
      return block.paragraphs.flatMap((p, pi) =>
        splitSentences(p.runs).map((runs, si): Line => {
          const text = runs.map((r) => r.text).join("");
          return {
            kind: "text",
            id: `${block.id}/${pi}/${si}`,
            block: block.id,
            style: p.kind,
            speaker,
            runs,
            emotion: p.kind === "speech" ? emotionOf(text, "speech") : "none",
            motion: speaker ? emotionOf(text, p.kind) : "none",
          };
        }),
      );
    }
  }
}

/**
 * 말한 사람. 제타의 기본 아이콘은 그림이 없는 것으로 보아 실루엣이 된다.
 * 유저가 직접 만든 프로필도 "{{user}}" 글자 같은 기본 그림일 때가 많아, 누끼로 사람이 확인될 때만 세우게 표시한다.
 * 제작자 프로필을 고른 유저는 캐릭터와 같은 그림이라 그대로 쓴다.
 */
export function toSpeaker(name: string, avatarUrl: string | null, isUser: boolean): Speaker {
  const imageUrl = avatarUrl && !isDefaultProfile(avatarUrl) ? originalImage(avatarUrl) : null;
  return { name, imageUrl, cutoutOnly: !!imageUrl && isUser && !isCreatorImage(imageUrl), isUser };
}

/** 한 줄로 보여 주기에 적당한 최대 글자 수. 문장이 이보다 길면 쉼표·공백에서 한 번 더 자른다. */
const MAX_LINE = 90;

/**
 * 글자 묶음 목록을 문장 단위로 나눈다. 끝맺음 기호(. ! ? … ~)와 줄바꿈 뒤에서 자르고,
 * 같은 기호가 이어지면(?!, ..., !!) 묶어서 한 번만 자른다. 강조(strong) 경계는 유지한다.
 */
export function splitSentences(runs: Run[]): Run[][] {
  const sentences: Run[][] = [];
  let current: Run[] = [];
  let length = 0;

  const push = (text: string, strong: boolean) => {
    if (!text) return;
    const last = current[current.length - 1];
    if (last && last.strong === strong) last.text += text;
    else current.push({ text, strong });
    length += text.length;
  };
  const close = () => {
    const trimmed = trim(current);
    if (trimmed.length) sentences.push(trimmed);
    current = [];
    length = 0;
  };

  for (const run of runs) {
    const chars = [...run.text];
    let buffer = "";
    for (let i = 0; i < chars.length; i++) {
      const ch = chars[i]!;
      const next = chars[i + 1];
      if (ch === "\n") {
        push(buffer, run.strong);
        buffer = "";
        close();
        continue;
      }
      buffer += ch;
      const ender = /[.!?…~]/.test(ch) && !(next && /[.!?…~]/.test(next));
      const tooLong = length + buffer.length >= MAX_LINE && /[,\s]/.test(ch);
      if (ender || tooLong) {
        push(buffer, run.strong);
        buffer = "";
        // 문장 끝 뒤에 따옴표·괄호가 붙어 있으면 같은 문장에 넣는다.
        while (i + 1 < chars.length && /["'」』)]/.test(chars[i + 1]!)) push(chars[++i]!, run.strong);
        close();
      }
    }
    push(buffer, run.strong);
  }
  close();
  return sentences;
}

function trim(runs: Run[]): Run[] {
  const out = runs.map((r) => ({ ...r }));
  if (out[0]) out[0].text = out[0].text.trimStart();
  const last = out[out.length - 1];
  if (last) last.text = last.text.trimEnd();
  return out.filter((r) => r.text.length > 0);
}
