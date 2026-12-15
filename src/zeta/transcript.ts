// 제타 대화 화면에서 읽어 낸 대화 내용. 원본은 항상 제타 DOM이고, 이 구조는 그 읽기 결과다.
// iframe(frame) → 바깥 페이지(top)로 그대로 전달되므로 직렬화 가능한 값만 둔다.

/** 한 단락 안의 글자 묶음. strong = 제타의 **강조** 서식. */
export interface Run {
  text: string;
  strong: boolean;
}

/** 제타 표기 규칙: *묘사* → narration(기울임·흐림), 일반 텍스트 → speech(대사). */
export interface Paragraph {
  kind: "narration" | "speech";
  runs: Run[];
}

/** 화면의 한 덩어리(말풍선·서술 상자·이미지). 한 메시지 안에 여러 블록이 들어올 수 있다. */
export type Block =
  | {
      kind: "character" | "user";
      id: string;
      speaker: string;
      avatarUrl: string | null;
      paragraphs: Paragraph[];
    }
  | { kind: "narrator"; id: string; paragraphs: Paragraph[] }
  | { kind: "image"; id: string; url: string; width: number; height: number }
  | { kind: "unknown"; id: string; text: string };

/** 제타 대화 화면에서 읽은 대화(방 제목, 말 목록, 생성 중 여부)를 담는다. 구현: SJ97p */
export interface Transcript {
  roomTitle: string;
  /** 오래된 것 → 최신 순서. 지금 그려진 말 + iframe이 이번 접속에서 본 말(가상 스크롤로 사라져도 남긴다 — frame/history.ts). */
  blocks: Block[];
  /** AI 답변 생성 중이면 true. 마지막 블록이 아직 채워지는 중일 수 있다. */
  generating: boolean;
  /** 첫 대화까지 들어 있으면 true(백로그에서 더 불러올 것이 없다). 모르면 생략. */
  atStart?: boolean;
}
