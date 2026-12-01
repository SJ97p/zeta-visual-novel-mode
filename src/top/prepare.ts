// 플롯 준비(캐시) 기록. "이 플롯의 어떤 이미지를 어떤 처리 방식으로 준비했는지"를 익스텐션 저장소에 남기고,
// 기록에 없는 이미지(새로 생겼거나 바뀐 것)만 준비한다(Docs/Intent/VisualNovelMode.md 기능 요구 10).
// 처리 방식 버전이 바뀌면 모든 이미지를 다시 준비한다.
import { preload } from "./preload";

/** 준비 처리 방식 버전. 2차에 누끼(배경 제거)를 붙이면 2로 올린다 → 모든 플롯이 한 번씩 전부 다시 준비된다. */
export const PREP_VERSION = 1;

interface PrepRecord {
  version: number;
  images: string[];
}

const prepKey = (plotId: string) => `prep:${plotId}`;
const skipTitleKey = (plotId: string) => `skipTitle:${plotId}`;

/** 아직 준비하지 않은 이미지(기록에 없거나 처리 버전이 바뀐 것). 비어 있으면 준비할 것이 없다. */
export async function missingImages(plotId: string, images: string[]): Promise<string[]> {
  try {
    const stored = (await chrome.storage.local.get(prepKey(plotId)))[prepKey(plotId)] as PrepRecord | undefined;
    if (!stored || stored.version !== PREP_VERSION) return images;
    const done = new Set(stored.images);
    return images.filter((url) => !done.has(url));
  } catch {
    return images;
  }
}

export interface Progress {
  done: number;
  total: number;
}

/** 같은 페이지 안에서 이미 진행 중인 준비는 다시 시작하지 않고 그 결과를 기다린다. */
const running = new Map<string, Promise<void>>();

export function isPreparing(plotId: string): boolean {
  return running.has(plotId);
}

/**
 * todo만 준비하고, 끝나면 기록을 all(지금 플롯의 이미지 전부)로 갱신한다.
 * 기록에서 사라진 이미지(제작자가 지운 것)는 기록에서도 빠진다.
 */
export function prepare(plotId: string, all: string[], todo: string[], onProgress: (p: Progress) => void): Promise<void> {
  const existing = running.get(plotId);
  if (existing) return existing;
  let done = 0;
  onProgress({ done, total: todo.length });
  const job = Promise.all(
    todo.map((url) =>
      preload(url).then(() => {
        done += 1;
        onProgress({ done, total: todo.length });
      }),
    ),
  )
    .then(async () => {
      const record: PrepRecord = { version: PREP_VERSION, images: all };
      try {
        await chrome.storage.local.set({ [prepKey(plotId)]: record });
      } catch {
        /* 기록 저장에 실패해도 이번 준비 결과는 쓴다(다음에 다시 준비할 뿐) */
      }
    })
    .finally(() => running.delete(plotId));
  running.set(plotId, job);
  return job;
}

/** "다음부터 타이틀 표시하지 않기"(플롯마다). */
export async function isTitleSkipped(plotId: string): Promise<boolean> {
  try {
    return (await chrome.storage.local.get(skipTitleKey(plotId)))[skipTitleKey(plotId)] === true;
  } catch {
    return false;
  }
}

export async function setTitleSkipped(plotId: string, skip: boolean): Promise<void> {
  try {
    if (skip) await chrome.storage.local.set({ [skipTitleKey(plotId)]: true });
    else await chrome.storage.local.remove(skipTitleKey(plotId));
  } catch {
    /* 저장이 막히면 이번에만 적용된다 */
  }
}
