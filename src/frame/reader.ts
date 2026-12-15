// 제타 대화 DOM → Transcript. DOM을 읽기만 하고 바꾸지 않는다.
import type { Block, Paragraph, Run, Transcript } from "../zeta/transcript";
import { parseMarkdown } from "../zeta/markdown";
import { SEL } from "./selectors";

// 대화 목록 행 하나를 읽은 것. index = data-index(대화 안 위치, 스크롤해도 바뀌지 않음 — Docs/ZetaDom.md).
/** 제타 대화 목록 DOM을 읽어 대화 기록(Transcript)으로 바꾼다. 구현: SJ97p */
export interface Row {
  index: number;
  key: string;
  blocks: Block[];
}

/** 지금 그려진 행들(가상 스크롤이라 화면 근처 15개 안팎). data-index 순서. */
export function readRows(doc: Document): Row[] {
  const log = doc.querySelector(SEL.messageLog);
  const items = log ? [...log.querySelectorAll<HTMLElement>(SEL.messageItem)] : [];
  return items
    .map((item) => {
      const key = item.dataset.key ?? "";
      return { index: indexOf(item), key, blocks: key === SEL.firstGuideKey ? [] : readItem(item, key) };
    })
    .sort((a, b) => a.index - b.index);
}

/** 행들(기본: 지금 그려진 행) → 대본. 생성 중인 답변이 행 바깥에 있으면 맨 뒤에 붙인다. */
export function readTranscript(doc: Document, rows: Row[] = readRows(doc)): Transcript {
  const blocks = rows.flatMap((r) => r.blocks);
  // 생성 중인 답변 컨테이너가 행(local-reply-N) 안이면 위에서 함께 읽히고, 행 바깥에 그려졌으면 가장 최신으로 보고 맨 뒤에 붙인다.
  const streaming = [...doc.querySelectorAll<HTMLElement>(SEL.streamingReply)].filter((el) => !el.closest(SEL.messageItem));
  streaming.forEach((el, i) => blocks.push(...readItem(el, `streaming-${i}`)));
  return {
    roomTitle: doc.querySelector(SEL.roomTitle)?.textContent?.trim() ?? "",
    blocks,
    generating: isGenerating(doc),
  };
}

function indexOf(el: HTMLElement): number {
  return Number(el.dataset.index ?? 0);
}

/** 메시지 항목 하나 → 블록 여러 개. 최신 AI 답변은 재생성 후보 슬라이드 중 보이는 것만 읽는다. */
function readItem(item: HTMLElement, itemId: string): Block[] {
  // 첫 장면의 프로필 선택 화면은 대사가 아니다(제타 원래 화면으로 고른다 — actions.isBlocked).
  if ((item.textContent ?? "").includes(SEL.profileSelectTitle)) return [];
  const scope = item.querySelector<HTMLElement>(SEL.activeSlide) ?? item;
  const blocks = readBlocks(scope, itemId);
  if (blocks.length === 0) {
    const text = scope.textContent?.trim() ?? "";
    // 해석하지 못한 형식도 사라지지 않게 남긴다. 로딩 표시만 있는 슬라이드는 제외.
    if (text && !scope.querySelector(SEL.loading)) blocks.push({ kind: "unknown", id: itemId, text });
  }
  return blocks;
}

/** 영역 안의 말풍선·서술 상자·이미지를 순서대로 블록으로 읽는다(대화 항목, 에피소드 카드의 오프닝 미리보기). */
export function readBlocks(scope: HTMLElement, idPrefix: string): Block[] {
  const parts = [...scope.querySelectorAll<HTMLElement>(`${SEL.chatBody}, ${SEL.imageButton}`)];
  return parts.map((el, i) => readPart(el, `${idPrefix}#${i}`));
}

function readPart(el: HTMLElement, id: string): Block {
  if (el.matches(SEL.imageButton)) {
    const img = el.querySelector("img");
    return {
      kind: "image",
      id,
      url: img?.src ?? "",
      width: Number(img?.getAttribute("width") ?? 0),
      height: Number(img?.getAttribute("height") ?? 0),
    };
  }

  const paragraphs = readParagraphs(el);
  const row = findRow(el);
  const avatar = row?.querySelector<HTMLImageElement>(SEL.avatar) ?? null;
  // 서술 상자는 아바타가 없다. (말풍선과 서술 상자는 같은 클래스를 공유해서 클래스로는 구분할 수 없다.)
  if (!avatar) return { kind: "narrator", id, paragraphs };

  return {
    // 유저 말풍선은 오른쪽 정렬 행이다. 제작자 프로필을 고른 방은 유저 아바타 주소가 캐릭터와 같은 형식이라 행 정렬도 본다.
    kind: avatar.matches(SEL.userAvatar) || row?.matches(SEL.userRow) ? "user" : "character",
    id,
    speaker: row?.querySelector(SEL.speakerName)?.textContent?.trim() ?? "",
    avatarUrl: avatar?.src ?? null,
    paragraphs,
  };
}

/**
 * 본문에서 위로 올라가며 아바타가 들어 있는 행(말풍선 한 줄)을 찾는다.
 * 본문이 둘 이상 들어 있는 부모까지 올라가면 이미 다른 블록과 섞인 것이므로 멈춘다(서술 상자는 행이 없다).
 */
function findRow(chat: HTMLElement): HTMLElement | null {
  let el = chat.parentElement;
  while (el) {
    if (el.querySelectorAll(SEL.chatBody).length > 1) return null;
    if (el.querySelector(SEL.avatar)) return el;
    if (el.matches(SEL.messageItem) || el.matches(SEL.streamingReply)) return null; // 항목 경계를 넘지 않는다
    el = el.parentElement;
  }
  return null;
}

/**
 * 본문 → 단락. 완성된 메시지는 *묘사*가 <em>, **강조**가 <strong>으로 그려져 있다.
 * 생성 중인 블록과 유저 원문은 태그 없이 별표가 남은 원문이라 parseMarkdown으로 읽는다.
 * 한 줄 안에 묘사와 대사가 섞이면 종류가 바뀌는 곳에서 단락을 나눈다.
 */
export function readParagraphs(chat: HTMLElement): Paragraph[] {
  if (chat.children.length === 0) return tidy(parseMarkdown(chat.textContent ?? ""));

  const lines = chat.querySelectorAll(":scope > p").length > 0 ? [...chat.querySelectorAll<HTMLElement>(":scope > p")] : [chat];
  const result: Paragraph[] = [];

  for (const line of lines) {
    let current: Paragraph | null = null;
    walk(line, false, false, (text, narration, strong) => {
      const kind = narration ? "narration" : "speech";
      if (!current || current.kind !== kind) {
        current = { kind, runs: [] };
        result.push(current);
      }
      appendRun(current.runs, { text, strong });
    });
  }

  return tidy(result);
}

function tidy(paragraphs: Paragraph[]): Paragraph[] {
  return paragraphs.map((p) => ({ ...p, runs: trimRuns(p.runs) })).filter((p) => p.runs.length > 0);
}

function walk(node: Node, narration: boolean, strong: boolean, emit: (text: string, narration: boolean, strong: boolean) => void) {
  for (const child of node.childNodes) {
    if (child.nodeType === Node.TEXT_NODE) {
      if (child.textContent) emit(child.textContent, narration, strong);
    } else if (child instanceof HTMLElement) {
      const tag = child.tagName;
      if (tag === "BR") emit("\n", narration, strong);
      else walk(child, narration || tag === "EM" || tag === "I", strong || tag === "STRONG" || tag === "B", emit);
    }
  }
}

function appendRun(runs: Run[], run: Run) {
  const last = runs[runs.length - 1];
  if (last && last.strong === run.strong) last.text += run.text;
  else runs.push(run);
}

/** 단락 앞뒤 공백을 지우고 빈 글자 묶음을 없앤다. */
function trimRuns(runs: Run[]): Run[] {
  const out = runs.map((r) => ({ ...r }));
  if (out[0]) out[0].text = out[0].text.trimStart();
  const last = out[out.length - 1];
  if (last) last.text = last.text.trimEnd();
  return out.filter((r) => r.text.length > 0);
}

/** 생성 중인 답변은 [data-streaming-reply="true"] 컨테이너 안에 채워지고, 끝나면 이 표시가 사라진다. */
function isGenerating(doc: Document): boolean {
  return doc.querySelector(SEL.streamingReply) !== null;
}
