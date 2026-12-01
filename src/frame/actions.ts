// 제타 원래 UI를 대신 조작한다. 제타의 동작(전송·과금·횟수 제한)을 그대로 거치도록 버튼을 누르는 방식만 쓴다.
import type { Suggestions } from "../shared/protocol";
import { readParagraphs } from "./reader";
import { SEL } from "./selectors";

/** 입력창에 글을 넣고 전송 버튼을 누른다. */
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

export function openPluginPanel(doc: Document) {
  const button = doc.querySelector<HTMLButtonElement>(SEL.pluginButton) ?? doc.querySelector<HTMLButtonElement>(SEL.pluginButtonFallback);
  button?.click();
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
  };
}

/** 포털에 늘 있는 빈 레이어 말고 다른 것이 열려 있으면 제타 원래 UI를 보여 줘야 한다. */
export function isBlocked(doc: Document): boolean {
  const portal = doc.querySelector(SEL.portal);
  if (!portal) return false;
  return [...portal.children].some((child) => !child.matches(SEL.portalIdleLayer));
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

function waitFor<T>(check: () => T | null, timeoutMs: number): Promise<T | null> {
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
