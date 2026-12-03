# 제타 웹 DOM 조사 결과

<!-- doc-toc:start — 자동 생성(AI-Kit update_doc_toc.py). 직접 고치지 않는다. -->
**목차(행 범위)** — 전체를 읽지 말고 필요한 절만 행 범위로 읽는다.
- L23–28 페이지 구조
- L29–51 메시지 목록
  - L34–45 메시지 종류
  - L46–51 본문 서식
- L52–79 입력 영역 (`[data-testid="chat-bottom-dock"]`)
  - L62–67 추천 답변(번개)
  - L68–70 강조 서식
  - L71–79 포털(바텀시트·모달)
- L80–82 헤더
- L83–89 이미지 주소
- L90–96 스트리밍(답변 생성 중)
- L97–99 플러그인 화면
- L100–112 플롯 프로필(타이틀) 페이지
- L113–117 아직 확인하지 않은 것
<!-- doc-toc:end -->

조사일 2026-12-01. 도구: `tools/dom-probe/`(개발용 익스텐션, iframe HTML 스냅샷). 제타가 업데이트되면 바뀔 수 있으니 셀렉터는 이 문서와 코드의 셀렉터 모음 한 곳에서만 관리한다.

## 페이지 구조
- `zeta-ai.io/ko/rooms/<roomId>`(Next.js)는 겉 틀이다. 대화 화면 전체(헤더·메시지·입력창·바텀시트)는 `iframe[name^="zeta-scene-"]`, `src=https://frame.pingpong.ai/v1/index.html#run=<id>&host=https://zeta-ai.io` 안에 그려진다.
- iframe은 `sandbox="allow-scripts allow-same-origin"`, 크기는 가운데 세로 칸(예: 480px 폭) 그대로다. 다른 출처라 바깥 페이지 스크립트로는 안을 읽을 수 없다 → 익스텐션 콘텐츠 스크립트를 `frame.pingpong.ai`에 `all_frames: true`로 넣어야 한다(조사 도구로 동작 확인).
- iframe 앱은 React. 바깥 ↔ iframe postMessage는 로드 때 `{"_custom_type_":"HTTP_CONFIG_INJECTED"}` 하나만 관찰됨(데이터는 iframe이 직접 받아 옴).
- 모달·바텀시트는 `#portal-container`에 열린다.

## 메시지 목록
- 컨테이너: `div[role="log"][aria-label="Chat messages"]`. `flex-col-reverse` + **가상 스크롤**(각 항목 `data-index`, absolute 배치). 화면 근처 메시지만 DOM에 있다 → 최근 메시지 읽기에는 충분, 전체 이력(백로그)은 DOM만으로 보장되지 않는다.
- 항목: `div[data-key^="message-MESSAGE-"]`, 안에 `id="message-MESSAGE-<숫자>-<꼬리>"`. 관찰상 `data-index`가 클수록 최신이고, id 숫자는 최신일수록 작아진다(시작 이미지·첫 메시지 `...7308`, 최신 `...3589`). 순서는 `data-index`로 판단한다.
- 첫 항목 `data-key="first-guide"`는 "답변은 모두 AI가 생성한 내용이에요" 안내.

### 메시지 종류
| 종류 | 식별 | 내용 위치 |
|---|---|---|
| 캐릭터 발화 | 좌측 행 `div.flex.flex-row.items-start.gap-1\.5`(`pl-2`), 아바타 `button > img[alt=<이름>]` | 이름 `span.caption1`(text-white/70), 본문 `.chat` |
| 유저 발화 | 행에 `ml-auto`, 이름 `span.caption1.text-primary-200/70` | 본문 `.chat`(텍스트 직접), 아바타 `img[src*="user-plot-chat-profile-image"]` |
| 상황 서술(내레이터) | 아바타 없는 행(아이콘 + `.chat.text-gray-200`). `.message-context-menu-trigger`는 말풍선에도 붙어 있어 구분에 못 쓴다 | 화자 없음, 전부 `em` |
| 이미지 | `button[aria-label="View image"] > img` | `src`(예: `plot-intro-image/...`), width/height 속성 있음 |
| 플롯 시작 안내 | `first-guide` | 무시 |

- **한 메시지 항목 안에 여러 화자 블록**이 들어올 수 있다(AI 응답 한 번에 캐릭터 발화 + 상황 서술 + 다른 캐릭터 발화). 항목 단위가 아니라 행(블록) 단위로 읽어야 한다.
- **최신 AI 응답은 swiper 안**: `.swiper-slide-active`가 현재 보이는 후보, 다른 슬라이드는 재생성 후보 또는 로딩(`[data-testid="message-loading"]`). 활성 슬라이드만 읽는다.

### 본문 서식
- `.chat` 안은 `<p>` 단락 목록. 제타가 `*묘사*`를 이미 `<em class="... text-white/70">`로 바꿔 렌더한다(원문 `*`는 DOM에 없음).
  - `p > em` = 묘사, `p`의 일반 텍스트 = 대사.
  - 강조(`**`)는 이번 스냅샷에 없음 → `strong`으로 렌더되는지 확인 필요.
- 유저 메시지 본문은 `<p>` 없이 텍스트가 바로 들어갈 수 있다.

## 입력 영역 (`[data-testid="chat-bottom-dock"]`)
| 요소 | 셀렉터 |
|---|---|
| 입력 상자 | `[data-testid="composer-input-box"]` |
| `+`(플러그인 패널) | `[data-testid="action-panel-open-button"]`(aria-label `Open chat actions`). 최근에 쓴 플러그인이 있으면 같은 자리 `[data-testid="action-panel-button"]` 안에 그 플러그인 바로가기 버튼(aria-label=플러그인 이름, 예: `웹툰`)이 보일 수 있다 |
| 번개(추천 답변) | `button[aria-label="Suggested replies"]` |
| 텍스트 | `textarea[name="message"]`(maxlength 5000) |
| 별표 삽입 | `button[aria-label="Insert asterisk"]` |
| 전송 | `button[data-testid="chat-send-button"]` |

### 추천 답변(번개)
- 바텀시트가 아니라 입력 영역 아래 `[data-testid="bottom-panel-slot"]`에 펼쳐진다.
- 그 안 swiper의 `.swiper-slide-active` 안 `button` 하나가 추천 하나(보통 3개). 본문은 메시지와 같은 서식(`p`, `em`, `strong`). 추천이 `@캐릭터이름:`으로 시작하기도 한다(특정 캐릭터에게 말 걸기 표기로 추정).
- 로딩 중 자리: `[aria-label="Loading suggestions"]`. 다른 추천 받기: `button[aria-label="See other suggestions"]`. 남은 무료 횟수: `[data-remain-count]`(예: 45, "오늘 45/50회 무료").
- 제타 원래 동작은 추천 클릭 → 입력창에 채우기(사용자 설명). 미연시 모드는 채운 뒤 전송 버튼까지 누른다.

### 강조 서식
- `**텍스트**` → `<strong class="font-bold">`(추천 답변에서 확인). 메시지 본문도 같은 렌더러로 추정.

### 포털(바텀시트·모달)
- `#portal-container` 안에 항상 `[data-testid="action-panel-pop-layer"]`(크기 0)가 있다. 그 밖의 자식이 생기면 무언가 열린 것이다.
- 플러그인 패널: `section[role="dialog"][aria-modal="true"]`, 제목 `플러그인`, 그리드 `[data-testid="action-panel-grid"]`, 항목 `button[aria-label=<플러그인 이름>]`(일기·메시지·엔딩·티어 리스트·제타그램·웹툰·익명 게시판·휴대폰 몰래 보기 — 플롯마다 다를 수 있음).
- AI 모델 선택: `section[role="dialog"][aria-label="AI 모델 선택"]`. 모델별 턴당 피스 차감(zeta 무료, koji 5피스/턴, luca 10피스/턴).
- 피스 부족 안내: 포털 안 고정 상자(제목 "피스를 충전할까요?", 버튼 "괜찮아요"/"피스 충전"). 유료 모델에서 피스가 없으면 전송이 이 안내로 막힌다.
- → 미연시 모드는 "포털에 pop-layer 외 자식이 있으면 미연시 화면을 잠시 내린다" 한 규칙으로 플러그인·모델 선택·피스 안내를 모두 원래 UI로 보여 준다.

- 최신 AI 응답 아래 도구 줄: `Report message`, `Edit message`, `Regenerate with a request`, `Regenerate answers` (aria-label).

## 헤더
- 제목 버튼 `[data-testid="chat-header-profile"]`(플롯 프로필 열기), 모델 선택 `[data-testid="chat-header-model"]`, 메뉴 `button[aria-label="Open chat menu"]`, 뒤로 `button[aria-label="Go back"]`.

## 이미지 주소
- 캐릭터 아바타: `image.zeta-ai.io/profile-image-generation/<id>/<img>.png` 또는 `profile-image/<plotId>/...`. **대화 아바타와 플롯 프로필의 캐릭터 카드 이미지는 같은 파일**이고 쿼리(`?w=64`, `?w=384`)로 크기만 다르다. 쿼리를 빼면 원본(관찰: 1024×1024)을 받는다.
- 이미지 서버가 다른 출처 픽셀 읽기를 허용한다(`crossOrigin="anonymous"` + canvas `getImageData` 성공, zeta-ai.io 페이지에서 확인) → 브라우저 안 배경 제거 가능.
- 유저 프로필: `user-plot-chat-profile-image/<id>`(직접 만든 프로필) 또는 제작자 프로필을 고르면 캐릭터와 같은 `profile-image/...` 형식.
- 시작 이미지: `plot-intro-image/<plotId>/...`, 플롯 표지: `plot-cover-image/<plotId>/...`.
- 플롯 프로필 화면은 iframe이 아니라 바깥 페이지 `/ko/plots/<plotId>/profile?fromRoom=true`로 이동한다(헤더 제목 클릭). 캐릭터 한 명이 이미지 여러 장을 가질 수 있다. 대화방 페이지 HTML에 `plots/<plotId>` 링크가 있다.

## 스트리밍(답변 생성 중)
- 생성 중인 답변은 `div[data-streaming-reply="true"]` 안에 블록이 하나씩 추가되며 채워진다. 이 표시가 사라지면 생성 완료.
- 이 컨테이너는 `[data-key^="message-"]` 항목 **바깥**에 있다(실제 기록을 리더에 넣었을 때 생성 중 블록이 빠져 있었음 — 정확한 부모는 미확인). 리더는 항목 바깥 컨테이너를 따로 찾아 맨 뒤에 붙인다. 생성이 끝나면 정식 항목이 되어 id가 바뀌므로 재생기는 글 내용으로 보던 줄을 다시 찾는다.
- **지금 쓰이는 블록은 서식 없는 원문**(`span.chat` 또는 `div.chat`에 `*마왕이 옥좌에서…` 같은 별표 포함 텍스트가 글자 단위로 늘어남). 다음 블록이 시작되면 앞 블록이 `p/em/strong` 구조로 바뀐다 → 리더는 태그 없는 본문을 원문 표기 파서(`src/frame/markdown.ts`)로 읽는다.
- 생성 중에도 화자 행(아바타·이름)은 블록 시작과 함께 먼저 나타난다.
- 유저 메시지 본문도 태그 없는 원문(`**싸워볼테냐??**`)으로 남는다.

## 플러그인 화면
- 플러그인을 고르면 포털 안에 `div[role="dialog"][aria-modal="true"][aria-label=<플러그인 이름>]`이 열린다(예: 휴대폰 몰래 보기, `[data-testid="phone-peek-panel"]`). 닫으면 사라진다 → 포털 규칙으로 함께 처리된다.

## 플롯 프로필(타이틀) 페이지
- 바깥 페이지 `/<locale>/plots/<plotId>/profile`(대화방에서 오면 `?fromRoom=true`). 서버가 보내는 HTML에 아래 내용이 모두 들어 있어 `fetch` + `DOMParser`로도 같은 셀렉터로 읽힌다(대화방에서 바로 들어온 경우). 읽기 코드: `src/top/plotProfile.ts`.
- 머리 부분: 해시태그 링크(`a[href*="/search?keyword="]`) 줄의 부모가 차례로 제목 · 한 줄 소개(`p`) · 태그 줄 · 배지 줄(언리밋·대화 수 "24.0만"·추천 대화 프로필·설정집·댓글 수, 칩 = `[class*="rounded-6"]`) · 플러그인 칩 줄(화면에서만) · 제작자 줄(아이콘 링크, "닉네임"·"@핸들" 링크, 배지 예: Contest Winner, 로그인 시 "팔로우/팔로잉" 버튼) · 댓글 안내를 담는다. 서버 HTML에서는 첫 `h3`도 제목이지만 화면에서는 아니다.
- 배지·칩마다 SVG 아이콘이 들어 있다(서버 HTML의 배지 줄에도 있음). 플러그인 칩 줄은 화면에서만 생기지만, 서버 HTML에 함께 오는 데이터의 **첫 `plugins` 배열**이 이 플롯의 플러그인 id 목록이고 순서도 칩 줄과 같다(뒤의 배열은 추천 플롯). 확인한 id → 칩 이름: anonymous-board 게시판, zetagram 제타그램, character-diary 일기, cartoonify 웹툰, dream 꿈, ending 엔딩, message 메시지, phone-peek 휴대폰 몰래 보기, rank-chart 티어. 달력·시계·주사위·BGM·퀘스트의 id는 미확인. 대화방에서는 이 데이터로 먼저 보여 주고, 같은 사이트의 프로필 페이지를 보이지 않는 프레임으로 열어 그려진 칩 줄(아이콘 포함)을 읽어 바꾼다(`readRenderedPlugins`, 실측 약 0.7초). 플러그인 칩 아이콘은 `stroke="currentColor"` SVG.
- 표지: `img`(src/srcset)에 `plot-cover-image/`.
- 제작자: `a[href*="/creators/"]` 두 개 — 하나는 아이콘 `img`(`user-profile-image/`), 하나는 "닉네임@핸들" 글.
- 소개: `h3` "소개" 바로 다음 요소. 자식이 이미지 상자(`img`, `plot-about-image/`, width/height 속성)와 글 상자(`whitespace-pre-wrap`, 안에 텍스트·`pre`). 소개가 전부 이미지(웹툰 컷)인 플롯도 있다.
- 캐릭터: `h3` "캐릭터"의 부모 안, 이름 `.heading2`, 같은 카드에 이미지 버튼들(`img`, 첫 장 = 대화 아바타와 같은 파일)과 설명 `p`(줄바꿈 포함). 캐릭터당 이미지 여러 장 가능(관찰 최대 4장).
- 캐릭터 카드는 두 모양: 이미지 있는 카드(이미지 줄 → `.heading2` 이름 → 설명 상자)와 이미지 없는 카드(`button` 안에 기본 아이콘 `default-profile-light` + 이름이 든 작은 줄 → 설명 상자). 카드 = 캐릭터 칸 바로 아래 상자, 설명 = 이름이 든 줄 다음 상자들. 설명은 마크다운 렌더 결과라 플롯마다 서식이 다르다(관찰: `p`만 / `p`+`blockquote`+`strong` / `h1`+`ul`+`hr`+`pre`).
- 시작 버튼: `[data-testid="plot-profile-start-chat"]`("이어서 대화하기"). 서버 HTML에는 없고 화면에서만 생긴다.

- 대화방의 플롯 id: 서버 HTML·RSC 응답에는 없고(방마다 같은 껍데기), 화면이 그려진 뒤 `<link rel="canonical">`(= 그 방 플롯의 프로필 주소)에 생긴다. 페이지 이동 없이 방을 옮기면 잠깐 이전 페이지 값이 남아 있어(이전 방 표지가 배경으로 뜬 버그의 원인), 들어온 순간 값에서 바뀌기를 기다린다(`waitRoomPlotId`, 3초 안에 안 바뀌면 같은 플롯으로 본다).

## 아직 확인하지 않은 것
- 같은 플롯의 다른 방으로 옮길 때 3초 대기 후 플롯 id를 정하는 동작(기본 배경이 3초 늦게 뜰 수 있음).
- 추천 답변을 클릭했을 때 입력창에 채워지는 방식(React 입력 이벤트로 값이 반영되는지) — 구현하며 확인.
- textarea에 값을 넣고 전송 버튼을 누르는 방식이 React 상태에 반영되는지 — 구현하며 확인.
