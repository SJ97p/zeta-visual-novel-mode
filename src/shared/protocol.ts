// iframe(frame) ↔ 바깥 페이지(top) 사이의 메시지 약속.
// 둘은 출처가 달라서 window.postMessage로 주고받고, 받는 쪽은 출처와 channel을 확인한다.
import type { Paragraph, Transcript } from "./transcript";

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
}

/** frame → top */
export type FrameEvent =
  | { type: "transcript"; transcript: Transcript }
  | { type: "suggestions"; suggestions: Suggestions }
  /** 제타의 바텀시트·모달(플러그인, 모델 선택, 피스 안내 등)이 열려 있으면 true → 미연시 화면을 잠시 내린다. */
  | { type: "blocked"; blocked: boolean };

/** top → frame */
export type TopCommand =
  | { type: "hello" } // top이 준비됐으니 현재 상태를 모두 보내 달라
  | { type: "send"; text: string }
  /** 추천 패널을 이 상태로 맞춘다(이미 그 상태면 아무것도 하지 않음 — 연타해도 제타 버튼은 한 번만 눌린다). */
  | { type: "setSuggestionsOpen"; open: boolean }
  | { type: "pickSuggestion"; index: number }
  | { type: "openPluginPanel" };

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
