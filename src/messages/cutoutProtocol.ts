// 누끼 요청 약속. 제타 페이지(콘텐츠 스크립트) → 백그라운드 → offscreen 문서(모델 실행) 순서로 전달된다.
// 콘텐츠 스크립트는 offscreen 문서를 직접 만들 수 없어서 백그라운드가 중계한다.

// 콘텐츠 스크립트 → 백그라운드
/** 누끼 요청과 결과가 바깥 화면 → 백그라운드 → offscreen으로 오가는 쪽지 모양을 정한다. 구현: SJ97p */
export interface CutoutRequest {
  type: "cutout";
  url: string;
}

/** 백그라운드 → offscreen. target으로 구분한다(같은 메시지가 모든 익스텐션 화면에 전달되므로). */
export interface OffscreenCutoutRequest {
  target: "offscreen";
  type: "cutout";
  url: string;
}

/** 투명 배경 WebP data URL. 실패하면 null(화면은 초상화 방식으로 대신한다). */
export interface CutoutResponse {
  dataUrl: string | null;
}
