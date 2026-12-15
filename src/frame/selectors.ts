// 제타 iframe DOM 셀렉터 모음. 제타가 바뀌면 여기만 고친다(근거: Docs/ZetaDom.md).
// 자동 생성 클래스 대신 data-testid·aria-label·role처럼 의미 있는 속성을 우선 쓴다.
/** 대화창에서 읽고 누르는 제타 DOM 셀렉터를 한 표에 모은다. 구현: SJ97p */
export const SEL = {
  roomTitle: '[data-testid="chat-header-profile"]',
  messageLog: '[role="log"][aria-label="Chat messages"]',
  /**
   * 대화 목록(가상 스크롤)의 행 하나. 키 형식이 상태마다 다르다:
   * 저장된 말 message-…, 보낸 직후 아직 저장 전인 내 말 pending-user-message, 이번 접속에서 받은 답 local-reply-N.
   * 그래서 키 앞부분이 아니라 "data-index와 data-key가 있는 행"으로 찾는다.
   */
  messageItem: "[data-index][data-key]",
  /** 대화 목록 맨 앞 행(AI 생성 안내)의 data-key. 대사가 아니고, 이 행이 보이면 첫 대화까지 온 것이다. */
  firstGuideKey: "first-guide",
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
  suggestionPanel: '[data-testid="bottom-panel-slot"]',
  suggestionItem: '[data-testid="bottom-panel-slot"] .swiper-slide-active button',
  portal: "#portal-container",
  /** 첫 장면의 대화 프로필 선택 화면 제목(글자로 찾는다 — 전용 속성을 아직 확인하지 못함). */
  profileSelectTitle: "프로필을 선택하세요",
  /** 포털에 항상 있는 크기 0 레이어. 이것 말고 다른 자식이 있으면 무언가 열린 상태. */
  portalIdleLayer: '[data-testid="action-panel-pop-layer"]',

  /** 첫 장면 아래 "에피소드 변경" 버튼(글자로 찾는다 — 전용 속성 미확인). 에피소드가 여럿인 플롯에만 있다. */
  episodeButtonText: "에피소드 변경",
  episodeDialog: '[role="dialog"][aria-label="에피소드 전체 보기"]',
  /** 에피소드 카드 하나. aria-label = 제목. 가로 스크롤 줄에 나란히 있다. */
  episodeCard: "article[aria-label]",
  episodeSubtitle: "header p",
  episodeClose: 'button[aria-label="Close intro selection"]',
  /** 맨 아래 "<제목>로 시작하기" 버튼. 보이는 카드에 따라 글이 바뀐다. */
  episodeStartSuffix: "로 시작하기",
} as const;
