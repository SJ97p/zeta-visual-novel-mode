// 제타 페이지 쪽 누끼 요청과 스탠딩 품질 설정.
// 실제 처리는 offscreen 문서가 하고(src/cutout/offscreen.ts), 결과(투명 WebP data URL)는 여기서 기억해 다시 쓴다.
import type { CutoutRequest, CutoutResponse } from "../../messages/cutoutProtocol";

// 스탠딩 품질: portrait = 저사양(가장자리만 흐린 초상화, 모델 없음) / cutout = 고품질(누끼, 모델 실행).
/** 스탠딩 품질(저사양 초상화·고품질 누끼)을 정하고 누끼 요청을 맡는다. 구현: SJ97p */
export type StandingMode = "portrait" | "cutout";

const MODE_KEY = "standingMode";
let mode: StandingMode = "portrait";

export function standingMode(): StandingMode {
  return mode;
}

export async function loadStandingMode(): Promise<StandingMode> {
  try {
    const stored = (await chrome.storage.local.get(MODE_KEY))[MODE_KEY];
    mode = stored === "cutout" ? "cutout" : "portrait";
  } catch {
    mode = "portrait";
  }
  return mode;
}

export async function saveStandingMode(next: StandingMode): Promise<void> {
  mode = next;
  try {
    await chrome.storage.local.set({ [MODE_KEY]: next });
  } catch {
    /* 저장이 막히면 이번 페이지에서만 적용된다 */
  }
}

const results = new Map<string, Promise<string | null>>();

/** 원본 이미지 주소 → 누끼 결과(data URL). 실패하면 null. 같은 주소는 한 번만 요청한다. */
export function getCutout(url: string): Promise<string | null> {
  let job = results.get(url);
  if (!job) {
    job = chrome.runtime
      .sendMessage<CutoutRequest, CutoutResponse>({ type: "cutout", url })
      .then((r) => r?.dataUrl ?? null)
      .catch(() => null);
    results.set(url, job);
    // 실패는 기억하지 않는다(다음에 다시 시도할 수 있게).
    void job.then((r) => {
      if (!r) results.delete(url);
    });
  }
  return job;
}
