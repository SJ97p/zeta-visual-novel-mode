// 플롯 준비(캐시) 기록. "이 플롯의 어떤 이미지를 어떤 처리 방식으로 준비했는지"를 익스텐션 저장소에 남기고,
// 기록에 없는 이미지(새로 생겼거나 바뀐 것)만 준비한다.
// 처리 방식(스탠딩 품질 모드·버전)이 바뀌면 모든 이미지를 다시 준비한다.
import { getCutout, type StandingMode } from "../images/cutout";
import { preload } from "../images/preload";

/**
 * 준비 처리 방식. 모드마다 다르고, 처리 내용을 바꾸면 숫자를 올린다 → 해당 모드의 모든 플롯이 한 번씩 다시 준비된다.
 * 저사양(portrait): 이미지 받기·디코딩 / 고품질(cutout): + 캐릭터 대표 이미지 누끼.
 */
export function processKey(mode: StandingMode): string {
  return mode === "cutout" ? "cutout-2" : "preload-1";
}

interface PrepRecord {
  version: string;
  images: string[];
}

const prepKey = (plotId: string) => `prep:${plotId}`;
const skipTitleKey = (plotId: string) => `skipTitle:${plotId}`;

/** 아직 준비하지 않은 이미지(기록에 없거나 처리 방식이 바뀐 것). 비어 있으면 준비할 것이 없다. */
export async function missingImages(plotId: string, images: string[], mode: StandingMode): Promise<string[]> {
  try {
    const stored = (await chrome.storage.local.get(prepKey(plotId)))[prepKey(plotId)] as PrepRecord | undefined;
    if (!stored || stored.version !== processKey(mode)) return images;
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

/** 진행 중인 준비가 끝나기를 기다린다. 없으면 바로 끝난다. */
export async function whenPrepared(plotId: string): Promise<void> {
  await running.get(plotId);
}

// todo를 받아 두고, 고품질 모드면 그중 standing(스탠딩에 쓰는 캐릭터 대표 이미지 = 대화 아바타와 같은 파일)에 든 것은
// 누끼까지 처리한다. 끝나면 기록을 all(지금 플롯의 이미지 전부)에서 받지 못한 것을 뺀 목록으로 갱신한다
// (받지 못한 것은 다음에 다시 준비한다). 기록에서 사라진 이미지(제작자가 지운 것)는 빠진다.
/** 플롯 이미지를 준비(받기·고품질이면 누끼)하고 준비 기록과 진행률을 남긴다. 구현: SJ97p */
export function prepare(
  plotId: string,
  all: string[],
  todo: string[],
  standing: string[],
  mode: StandingMode,
  onProgress: (p: Progress) => void,
): Promise<void> {
  const existing = running.get(plotId);
  if (existing) return existing;
  const cutouts = mode === "cutout" ? todo.filter((url) => standing.includes(url)) : [];
  const total = todo.length + cutouts.length;
  let done = 0;
  const step = () => onProgress({ done: ++done, total });
  onProgress({ done, total });
  const missed = new Set<string>();
  const receive = async (url: string) => {
    if (!(await preload(url, true))) missed.add(url);
    step();
  };
  const job = Promise.all(todo.map(receive))
    .then(async () => {
      // 누끼는 offscreen 문서에서 한 장씩 처리된다. 실패한 장은 화면에서 초상화로 대신한다.
      for (const url of cutouts) {
        await getCutout(url);
        step();
      }
    })
    .then(async () => {
      const record: PrepRecord = { version: processKey(mode), images: all.filter((url) => !missed.has(url)) };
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
