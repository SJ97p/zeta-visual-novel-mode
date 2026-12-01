// 제타 iframe DOM 셀렉터 모음. 제타가 바뀌면 여기만 고친다(근거: Docs/ZetaDom.md).
// 자동 생성 클래스 대신 data-testid·aria-label·role처럼 의미 있는 속성을 우선 쓴다.
export const SEL = {
  roomTitle: '[data-testid="chat-header-profile"]',
  messageLog: '[role="log"][aria-label="Chat messages"]',
  messageItem: '[data-key^="message-"]',
  activeSlide: ".swiper-slide-active",
  /** 말풍선·서술 상자의 본문. 블록 하나에 하나씩 있다. */
  chatBody: ".chat",
  imageButton: 'button[aria-label="View image"]',
  userAvatar: 'img[src*="user-plot-chat-profile-image"]',
  /** 유저 말풍선 행은 오른쪽 정렬(ml-auto). */
  userRow: ".ml-auto",
  avatar: "button > img",
  speakerName: "span.caption1",
  loading: '[data-testid="message-loading"]',
  /** 생성 중인 답변 컨테이너. 생성이 끝나면 사라진다. */
  streamingReply: '[data-streaming-reply="true"]',

  composerText: 'textarea[name="message"]',
  sendButton: '[data-testid="chat-send-button"]',
  suggestButton: 'button[aria-label="Suggested replies"]',
  /** `+` 버튼. 없으면(최근 플러그인 바로가기가 자리를 차지한 경우 등) 같은 자리의 버튼을 쓴다. */
  pluginButton: '[data-testid="action-panel-open-button"]',
  pluginButtonFallback: '[data-testid="action-panel-button"] button',
  suggestionPanel: '[data-testid="bottom-panel-slot"]',
  suggestionItem: '[data-testid="bottom-panel-slot"] .swiper-slide-active button',
  portal: "#portal-container",
  /** 포털에 항상 있는 크기 0 레이어. 이것 말고 다른 자식이 있으면 무언가 열린 상태. */
  portalIdleLayer: '[data-testid="action-panel-pop-layer"]',
} as const;
