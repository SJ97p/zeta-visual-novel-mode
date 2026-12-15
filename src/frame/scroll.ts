// 제타 대화 목록 스크롤. 목록은 아래에서 위로 쌓여(column-reverse) 맨 아래가 scrollTop 0, 위로 갈수록 음수다(2026-12-04 실제 DOM).
// 앞 대화는 서버에서 더 받아오지 않고 이미 다 있어서, 위로 스크롤하면 그 자리의 행이 그려진다(번호도 그대로).
import { SEL } from "./selectors";

/** 스크롤 한 번에 움직일 양(목록 높이 대비). 한 화면보다 조금 덜 움직여 건너뛰는 행이 없게 한다. */
const STEP = 0.8;
/** 스크롤 뒤 제타가 그 자리의 행을 그릴 때까지 기다리는 시간(ms). */
const SETTLE_MS = 450;
/** "더 불러오기" 한 번에 올라갈 스크롤 횟수(대략 20개 안팎의 말). */
const STEPS_PER_LOAD = 6;

function log(doc: Document): HTMLElement | null {
  return doc.querySelector<HTMLElement>(SEL.messageLog);
}

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

// 맨 아래(최신)로 내리고 그려질 때까지 기다린다.
/** 제타 대화 목록을 맨 아래로 내리거나 위로 올려 앞 대화가 그려지게 한다. 구현: SJ97p */
export async function scrollToLatest(doc: Document) {
  const el = log(doc);
  if (!el) return;
  el.scrollTop = 0;
  await wait(SETTLE_MS);
}

let loading = false;

/**
 * 위로 스크롤하며 앞 대화를 그리게 한다(그려진 행은 History가 모은다). 끝나면 맨 아래로 돌아온다.
 * all = 첫 대화(first-guide 행)가 보일 때까지. 아니면 STEPS_PER_LOAD번만. 이미 불러오는 중이면 아무것도 하지 않는다.
 */
export async function loadOlder(doc: Document, all: boolean) {
  const el = log(doc);
  if (!el || loading) return;
  loading = true;
  try {
    let stuck = 0;
    for (let step = 0; all || step < STEPS_PER_LOAD; step++) {
      if (doc.querySelector(`[data-key="${SEL.firstGuideKey}"]`)) break;
      const before = el.scrollTop;
      el.scrollBy({ top: -el.clientHeight * STEP, behavior: "instant" });
      await wait(SETTLE_MS);
      if (el.scrollTop === before && ++stuck >= 3) break; // 더 올라가지 않는다(맨 위)
    }
  } finally {
    await scrollToLatest(doc);
    loading = false;
  }
}
