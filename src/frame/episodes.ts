// 제타 "에피소드 변경" 창을 대신 조작한다(첫 장면에서 어떤 이야기로 시작할지 고르기).
// 창 구조: Docs/ZetaDom.md "에피소드 변경". 카드를 넘기는 점은 버튼이 아니라서 가로 스크롤로 넘긴다.
import type { Episode } from "../messages/protocol";
import type { Transcript } from "../zeta/transcript";
import { waitFor } from "./actions";
import { readBlocks, readTranscript } from "./reader";
import { SEL } from "./selectors";

// 대화를 시작하기 전(유저 말이 아직 없음)이고 "에피소드 변경" 버튼이 있으면 true.
/** 제타 "에피소드 변경" 창을 열어 목록을 읽고, 고른 에피소드로 시작하기를 대신 누른다. 구현: SJ97p */
export function canChooseEpisode(doc: Document, transcript: Transcript): boolean {
  return !!findEpisodeButton(doc) && !transcript.blocks.some((b) => b.kind === "user");
}

/** 에피소드 창을 열고 목록을 읽는다. 창은 닫지 않는다(고른 뒤 바로 시작하기를 누르려고). current = 지금 시작하기 버튼이 가리키는 카드. */
export async function openEpisodes(doc: Document): Promise<{ items: Episode[]; current: number }> {
  if (!doc.querySelector(SEL.episodeDialog)) findEpisodeButton(doc)?.click();
  const dialog = await waitFor(() => (doc.querySelector(`${SEL.episodeDialog} ${SEL.episodeCard}`) ? doc.querySelector<HTMLElement>(SEL.episodeDialog) : null), 3000);
  if (!dialog) return { items: [], current: -1 };
  const items = readEpisodes(dialog);
  const label = startButton(dialog)?.textContent?.trim() ?? "";
  return { items, current: items.findIndex((e) => label === e.title + SEL.episodeStartSuffix) };
}

export function readEpisodes(dialog: ParentNode): Episode[] {
  return [...dialog.querySelectorAll<HTMLElement>(SEL.episodeCard)].map((card, i) => ({
    title: card.getAttribute("aria-label") ?? "",
    subtitle: card.querySelector(SEL.episodeSubtitle)?.textContent?.trim() ?? "",
    // 카드 안의 첫 이미지와 오프닝 미리보기(대화와 같은 서식이라 대화 읽기를 그대로 쓴다).
    preview: readBlocks(card, `episode-${i}`),
  }));
}

export function closeEpisodes(doc: Document) {
  doc.querySelector<HTMLButtonElement>(`${SEL.episodeDialog} ${SEL.episodeClose}`)?.click();
}

/**
 * index번째 카드로 넘기고, 시작하기 버튼이 그 카드 제목으로 바뀐 것을 확인한 뒤에만 누른다(다른 에피소드로 잘못 시작하지 않게).
 * 누른 뒤 대화(오프닝)가 바뀔 때까지 기다린다. 확인 창이 끼어들 수 있어 넉넉히 기다린다.
 * 창이 닫혀 있으면(앞서 실패해 다시 고른 경우 등) 먼저 연다.
 */
export async function startEpisode(doc: Document, index: number): Promise<boolean> {
  if (!doc.querySelector(SEL.episodeDialog)) await openEpisodes(doc);
  const dialog = doc.querySelector<HTMLElement>(SEL.episodeDialog);
  const card = dialog?.querySelectorAll<HTMLElement>(SEL.episodeCard)[index];
  if (!dialog || !card) return false;
  const wanted = (card.getAttribute("aria-label") ?? "") + SEL.episodeStartSuffix;
  scrollToCard(card);
  const button = await waitFor(() => {
    const b = startButton(dialog);
    return b?.textContent?.trim() === wanted ? b : null;
  }, 3000);
  if (!button) {
    closeEpisodes(doc);
    return false;
  }
  const before = openingKey(doc);
  button.click();
  return !!(await waitFor(() => (openingKey(doc) !== before ? true : null), 20_000));
}

function findEpisodeButton(doc: Document): HTMLButtonElement | null {
  return [...doc.querySelectorAll<HTMLButtonElement>("button")].find((b) => b.textContent?.trim() === SEL.episodeButtonText) ?? null;
}

/** 창 맨 아래의 "…로 시작하기" 버튼. */
function startButton(dialog: HTMLElement): HTMLButtonElement | null {
  return [...dialog.querySelectorAll<HTMLButtonElement>("button")].find((b) => b.textContent?.trim().endsWith(SEL.episodeStartSuffix)) ?? null;
}

/** 카드가 가로 줄 가운데 오도록 그 줄만 스크롤한다(scrollIntoView는 바깥 페이지까지 움직일 수 있어 쓰지 않는다). */
function scrollToCard(card: HTMLElement) {
  const row = card.parentElement;
  if (!row) return;
  const r = row.getBoundingClientRect();
  const c = card.getBoundingClientRect();
  row.scrollBy?.({ left: c.left - r.left - (r.width - c.width) / 2, behavior: "instant" });
}

/** 오프닝이 바뀌었는지 비교할 값(대화 블록 내용). */
function openingKey(doc: Document): string {
  return JSON.stringify(readTranscript(doc).blocks);
}
