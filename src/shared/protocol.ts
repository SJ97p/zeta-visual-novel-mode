// iframe(frame) ↔ 바깥 페이지(top) 사이의 메시지 약속.
// 둘은 출처가 달라서 window.postMessage로 주고받고, 받는 쪽은 출처와 channel을 확인한다.
import type { Block, Paragraph, Transcript } from "./transcript";

export const CHANNEL = "zeta-vn";
export const TOP_ORIGIN = "https://zeta-ai.io";
export const FRAME_ORIGIN = "https://frame.pingpong.ai";

export interface Suggestions {
  /** 패널이 열려 있으면 true. */
  open: boolean;
  loading: boolean;
  /** 추천 하나 = 단락 목록(메시지와 같은 서식). */
  items: Paragraph[][];
  /** 오늘 남은 무료 횟수. 모르면 null. */
  remaining: number | null;
  /** 제타 번개 버튼에 적힌 글(예: "무료"). 미연시 입력 바의 추천 버튼에 그대로 쓴다. */
  label: string;
}

/** 에피소드 하나("에피소드 변경" 창의 카드). preview = 카드에 보이는 첫 이미지와 오프닝 미리보기. */
export interface Episode {
  title: string;
  subtitle: string;
  preview: Block[];
}

/** frame → top */
export type FrameEvent =
  | { type: "transcript"; transcript: Transcript }
  | { type: "suggestions"; suggestions: Suggestions }
  /** 제타의 바텀시트·모달(플러그인, 모델 선택, 피스 안내 등)이 열려 있으면 true → 미연시 화면을 잠시 내린다. */
  | { type: "blocked"; blocked: boolean }
  /** 대화 시작 전이고 "에피소드 변경" 버튼이 있으면 true(에피소드를 고를 수 있음). */
  | { type: "episodeChoice"; available: boolean }
  /** openEpisodes 답. current = 지금 골라져 있는 에피소드(모르면 -1). 못 읽었으면 items가 빈 배열. */
  | { type: "episodes"; items: Episode[]; current: number }
  /** startEpisode 답. ok = 시작하기를 눌렀고 오프닝이 바뀌었다. */
  | { type: "episodeStarted"; ok: boolean };

/** top → frame */
export type TopCommand =
  | { type: "hello" } // top이 준비됐으니 현재 상태를 모두 보내 달라
  | { type: "send"; text: string }
  /** 추천 패널을 이 상태로 맞춘다(이미 그 상태면 아무것도 하지 않음 — 연타해도 제타 버튼은 한 번만 눌린다). */
  | { type: "setSuggestionsOpen"; open: boolean }
  | { type: "pickSuggestion"; index: number }
  /** 에피소드 창을 열고 목록을 보내 달라(창은 열어 둔다). */
  | { type: "openEpisodes" }
  | { type: "startEpisode"; index: number }
  | { type: "closeEpisodes" };

type Envelope<T> = { channel: typeof CHANNEL; payload: T };

export function wrap<T>(payload: T): Envelope<T> {
  return { channel: CHANNEL, payload };
}

/** 다른 출처·다른 용도의 postMessage는 null. */
export function unwrap<T>(event: MessageEvent, expectedOrigin: string): T | null {
  if (event.origin !== expectedOrigin) return null;
  const data = event.data as Partial<Envelope<T>> | null;
  if (!data || data.channel !== CHANNEL || data.payload === undefined) return null;
  return data.payload;
}
