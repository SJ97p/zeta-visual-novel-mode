// 제타 원래 UI를 대신 조작한다. 제타의 동작(전송·과금·횟수 제한)을 그대로 거치도록 버튼을 누르는 방식만 쓴다.
import type { Suggestions } from "../messages/protocol";
import { findOpenDialog } from "../zeta/dialogs";
import { readParagraphs } from "./reader";
import { SEL } from "./selectors";

// 입력창에 글을 넣고 전송 버튼을 누른다.
/** 제타 입력창·추천 답변·떠 있는 창을 읽고, 원래 버튼을 대신 눌러 전송·추천 고르기를 한다. 구현: SJ97p */
export async function send(doc: Document, text: string): Promise<boolean> {
  const box = doc.querySelector<HTMLTextAreaElement>(SEL.composerText);
  if (!box || !text.trim()) return false;
  setReactValue(box, text);
  return clickSendWhenReady(doc);
}

/** 추천 답변 패널을 원하는 상태로 맞춘다. 이미 그 상태면 제타 번개 버튼을 누르지 않는다. */
export function setSuggestionsOpen(doc: Document, open: boolean) {
  if (readSuggestions(doc).open === open) return;
  doc.querySelector<HTMLButtonElement>(SEL.suggestButton)?.click();
}

/** 추천 하나를 누르고(제타가 입력창에 채움) 바로 전송한다. */
export async function pickSuggestion(doc: Document, index: number): Promise<boolean> {
  const item = doc.querySelectorAll<HTMLButtonElement>(SEL.suggestionItem)[index];
  if (!item) return false;
  item.click();
  const box = doc.querySelector<HTMLTextAreaElement>(SEL.composerText);
  const filled = await waitFor(() => (box?.value.trim() ? true : null), 1500);
  return filled ? clickSendWhenReady(doc) : false;
}

export function readSuggestions(doc: Document): Suggestions {
  const items = [...doc.querySelectorAll<HTMLElement>(SEL.suggestionItem)].map((button) => {
    const body = button.firstElementChild instanceof HTMLElement ? button.firstElementChild : button;
    return readParagraphs(body);
  });
  const panel = doc.querySelector<HTMLElement>(SEL.suggestionPanel);
  const remaining = doc.querySelector<HTMLElement>("[data-remain-count]")?.dataset.remainCount;
  return {
    open: !!panel && !panel.classList.contains("invisible") && panel.getAttribute("aria-hidden") !== "true",
    loading: !!doc.querySelector(`${SEL.suggestionPanel} .swiper-slide-active [aria-label="Loading suggestions"]`),
    items,
    remaining: remaining !== undefined ? Number(remaining) : null,
    label: doc.querySelector(SEL.suggestButton)?.textContent?.trim() ?? "",
  };
}

/**
 * 제타 원래 UI를 보여 줘야 하는 상태:
 * - 포털에 늘 있는 빈 레이어 말고 다른 것이 열려 있음(플러그인 패널·모델 선택·피스 안내 등).
 *   에피소드 창은 예외 — 미연시 화면이 선택지로 대신 보여 주며 뒤에서 조작한다.
 * - 포털 밖이라도 화면에 대화상자가 떠 있음(광고·안내 등 예상하지 못한 창).
 * - 대화 맨 끝이 "프로필을 선택하세요" 화면(첫 장면). 선택·세부 내용 펼치기·설명 편집을 제타 그대로 쓰게 한다.
 */
export function isBlocked(doc: Document): boolean {
  const portal = doc.querySelector(SEL.portal);
  const portalOpen = !!portal && [...portal.children].some((child) => !child.matches(SEL.portalIdleLayer) && !child.querySelector(SEL.episodeDialog));
  return portalOpen || !!findOpenDialog(doc, `${SEL.episodeDialog}, ${SEL.suggestionPanel}`) || isChoosingProfile(doc);
}

/**
 * 대화 맨 끝(가장 큰 data-index 항목)에 프로필 선택 화면이 있으면 true.
 * 선택이 끝난 뒤 이 화면이 대화에 남아 있어도, 뒤에 메시지가 이어지면 맨 끝이 아니므로 막지 않는다.
 */
export function isChoosingProfile(doc: Document): boolean {
  const items = [...doc.querySelectorAll<HTMLElement>(`${SEL.messageLog} [data-index]`)];
  const last = items.reduce<HTMLElement | null>((a, b) => (!a || Number(b.dataset.index) > Number(a.dataset.index) ? b : a), null);
  return !!last && (last.textContent ?? "").includes(SEL.profileSelectTitle);
}

/**
 * React가 관리하는 입력창은 value만 바꾸면 상태에 반영되지 않는다.
 * 원래 setter로 값을 넣고 input 이벤트를 보내야 React의 onChange가 새 값을 받는다.
 */
function setReactValue(el: HTMLTextAreaElement, value: string) {
  const setter = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value")?.set;
  setter?.call(el, value);
  el.dispatchEvent(new Event("input", { bubbles: true }));
}

async function clickSendWhenReady(doc: Document): Promise<boolean> {
  const button = await waitFor(() => {
    const b = doc.querySelector<HTMLButtonElement>(SEL.sendButton);
    return b && !b.disabled ? b : null;
  }, 1500);
  button?.click();
  return !!button;
}

export function waitFor<T>(check: () => T | null, timeoutMs: number): Promise<T | null> {
  return new Promise((resolve) => {
    const started = performance.now();
    const loop = () => {
      const value = check();
      if (value) return resolve(value);
      if (performance.now() - started > timeoutMs) return resolve(null);
      setTimeout(loop, 50);
    };
    loop();
  });
}
