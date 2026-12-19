// 미연시 화면(보여 주기만 담당). 진행 규칙은 Player·stage가 정하고 views.ts가 화면 모양으로 풀어 주면,
// 여기서는 그것을 DOM에 옮기고 사용자 조작을 콜백으로 넘긴다. Shadow DOM 안에 그려 제타 페이지 스타일과 섞이지 않게 한다.
// 잔렉을 줄이려고: 모든 요소는 처음에 한 번만 만들어 재사용하고, 바뀐 부분만 고치며,
// 배경·CG는 미리 받아 둔(preload) 것만, 스탠딩은 받은 주소만 갈아 끼운다(준비되는 동안에는 이전 그림을 유지).
import type { Episode } from "../../messages/protocol";
import type { Block, Paragraph, Run } from "../../zeta/transcript";
import type { Emotion } from "../../script/emotion";
import type { Line } from "../../script/lines";
import { BacklogPanel, type BacklogView } from "./backlogPanel";
import type { Chip, RichNode } from "../plot/plotProfile";
import css from "./overlay.css";
import { sanitizeSvg } from "./sanitizeSvg";
import { preload } from "../images/preload";

export interface OverlayHandlers {
  advance(): void;
  send(text: string): void;
  toggleSuggestions(): void;
  pickSuggestion(index: number): void;
  /** 첫 장면 에피소드 선택지에서 하나를 골랐다. */
  pickEpisode(index: number): void;
  setAuto(on: boolean): void;
  /** 켜기 버튼(대화방: 미연시 모드 켜기, 플롯 프로필: 미연시로 시작). */
  launch(): void;
  /** "원래 화면" 버튼: 미연시 모드 끄기. */
  exit(): void;
  /** 로딩 연출 건너뛰기 / 준비 완료 후 시작. */
  skipIntro(): void;
  startFromIntro(): void;
  /** "다음부터 타이틀 표시하지 않기" 켜고 끄기(이 플롯만). */
  toggleSkipTitle(): void;
  /** 스탠딩 품질 바꾸기(저사양 ↔ 고품질). */
  toggleStandingMode(): void;
  /** 타이틀 화면의 팔로우 — 제타 팔로우 버튼을 대신 누른다. */
  toggleFollow(): void;
  /** 백로그 열기·닫기, 앞 대화 불러오기(all = 처음부터), 고른 줄부터 재생. */
  setBacklogOpen(open: boolean): void;
  loadOlder(all: boolean): void;
  jumpTo(index: number): void;
}

/** 로딩 연출(기능 요구 10) 표시 상태. 연출 중이 아니면 null. */
export interface IntroView {
  showTitle: boolean;
  title: string;
  tagline: string;
  tags: string[];
  /** 배지 줄(언리밋·대화 수·댓글 등)과 플러그인 칩 줄. 아이콘은 제타 칩의 SVG. */
  stats: Chip[];
  plugins: Chip[];
  coverUrl: string | null;
  creatorName: string;
  creatorHandle: string;
  creatorBadges: string[];
  creatorIcon: string | null;
  /** 팔로우 버튼 글("팔로우"/"팔로잉"). 제타 팔로우 버튼이 없으면(대화방에서 시작·로그아웃) null. */
  follow: string | null;
  /** 예: "캐릭터 이미지 준비 중 2/4" */
  progressText: string;
  ready: boolean;
  /** 등장인물 카드(소개 3단계). 그 단계가 아니면 null. */
  cast: CastView | null;
  /** 타이틀 없이 준비 진행 상황만 보이는 짧은 로딩. */
  loading: boolean;
  /** 이 플롯을 "다음부터 타이틀 표시하지 않기" 했는지. */
  titleSkipped: boolean;
}

export interface CastView {
  index: number;
  total: number;
  name: string;
  images: string[];
  /** 설명(서식 포함: 단락·인용 상자·굵게 등). */
  description: RichNode[];
}

/** 선택지(추천 답변) 표시 상태. pending = 아직 생성 중이라 빈 카드로 보여 줄 칸 수. */
export interface ChoicesView {
  visible: boolean;
  items: Paragraph[][];
  pending: number;
  remaining: number | null;
  /** 추천 버튼 글(제타 번개 버튼과 같게, 예: "무료"). */
  label: string;
}

/** 대화 시작 전 "어떤 이야기로 시작할까요?" 선택지. busy = 목록을 받는 중이거나 고른 에피소드로 바꾸는 중. */
export interface EpisodesView {
  items: Episode[];
  busy: boolean;
  /** 방금 고른 에피소드로 바꾸지 못했다. */
  failed: boolean;
}

export interface OverlayView {
  /** 켜기 버튼 이름. null이면 버튼을 숨긴다. */
  launcher: string | null;
  /** 켜기 버튼 위에 띄울 안내. 없으면 null. */
  notice: string | null;
  /** 미연시 화면을 띄울지(꺼짐·제타 원래 창이 열림·대화방 밖이면 false). */
  visible: boolean;
  intro: IntroView | null;
  title: string;
  dialogue: DialogueView;
  sprites: SpritesView;
  background: BackgroundView;
  choices: ChoicesView;
  /** 에피소드 고르는 중이면 대사창·입력 대신 이 선택지를 보여 준다. */
  episodes: EpisodesView | null;
  /** 백로그를 열었으면 그 목록. */
  backlog: BacklogView | null;
  /** 스탠딩 품질이 고품질(누끼)인지(품질 버튼 표시용). 아니면 저사양(초상화). */
  highQuality: boolean;
}

/** 대사창·입력 표시 상태. views.ts가 재생기(Player)에서 풀어 만든다. */
export interface DialogueView {
  /** 대사창(그림 줄이면 CG)에 보여 줄 줄. 없으면 null. */
  line: Line | null;
  /** 그 줄에서 찍어 보인 글자 수. */
  typed: number;
  /** 줄을 다 찍었다(다음 표시). */
  shown: boolean;
  /** 다음 줄이나 대답을 기다린다(대기 표시). */
  waiting: boolean;
  /** 입력 차례(입력창·추천을 보여 준다). */
  inputTurn: boolean;
  /** 보낸 직후 내 말이 아직 제타 대화에 안 들어옴: 빈 대사창에 대기 표시만 둔다. */
  sending: boolean;
  auto: boolean;
}

export type Slot = "left" | "center" | "right";

/** 스탠딩 한 자리. image: 주소 = 이걸 그린다 / null = 실루엣 / undefined = 아직 준비 중(그리던 그림 유지). */
export interface SpriteView {
  name: string;
  image: string | null | undefined;
  /** image가 누끼 결과(배경 투명, 아래 맞춤)인지. 아니면 원본 그림 가장자리를 흐린 초상화. */
  cutout: boolean;
  /** 말하는 쪽이 아니라 듣는 쪽이다. */
  listening: boolean;
  /** 이 줄(line)에서 할 움직임. 줄이나 감정이 바뀔 때 한 번 튼다. */
  motion: { emotion: Emotion; line: string };
}

/** 스탠딩 세 자리. 빈 자리는 null. */
export type SpritesView = Record<Slot, SpriteView | null>;

/** 깔 배경. sharp = 장면 공용 배경(장소가 보이게 약하게 흐림), 아니면 CG·표지(강하게 흐림). url을 못 받으면 fallback. */
export interface BackgroundView {
  url: string | null;
  sharp: boolean;
  fallback: string | null;
}

const SLOTS: Slot[] = ["left", "center", "right"];
/** 선택지 카드 수(제타 추천은 3개). 카드는 미리 만들어 두고 내용만 바꾼다. */
const CHOICE_CARDS = 3;

/** 화면 모양을 받아 Shadow DOM에 미연시 화면을 그리고, 누른 것을 콜백으로 넘긴다. 구현: SJ97p */
export class Overlay {
  private shadow: ShadowRoot;
  private $: <T extends HTMLElement>(sel: string) => T;
  private root: HTMLElement;
  private bg: HTMLElement;
  private sprites = {} as Record<Slot, SpriteSlot>;
  private cg: HTMLElement;
  private cgImg: HTMLImageElement;
  private flash: HTMLElement;
  private box: HTMLElement;
  private name: HTMLElement;
  private text: TypedText;
  private input: HTMLElement;
  private textarea: HTMLTextAreaElement;
  private choices: HTMLElement;
  private cards: HTMLButtonElement[] = [];
  private choicesHint: HTMLElement;
  private autoButton: HTMLButtonElement;
  private titleEl: HTMLElement;
  private launcher: HTMLButtonElement;
  private backlog: BacklogPanel;
  private historyButton: HTMLButtonElement;

  private shownLineId = "";
  private bgKey = "";
  private cgUrl = "";
  private cardKeys: string[] = [];
  private episodesKey = "";
  /** 에피소드 카드 중 지금 보이는 한 장(화면 표시 상태라 여기서 들고 있다). */
  private episodePage = 0;

  constructor(private handlers: OverlayHandlers) {
    const host = document.createElement("zeta-vn-root");
    document.documentElement.append(host);
    this.shadow = host.attachShadow({ mode: "open" });
    this.shadow.innerHTML = `
      <style>${css}</style>
      <div class="root" hidden>
        <div class="bg"></div>
        <div class="stage">
          <div class="sprite left"></div><div class="sprite center"></div><div class="sprite right"></div>
        </div>
        <div class="title"></div>
        <div class="box"><div class="name"></div><div class="text"></div><div class="next"></div></div>
        <div class="input" hidden>
          <!-- 제타 입력 바와 같은 구성: 번개(추천) · 입력칸 · 별표 · 둥근 전송 -->
          <button class="suggest" title="추천 답변(제타 번개)">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M13 2 4 14h6l-1 8 9-12h-6z"/></svg><span class="suggest-label">추천</span>
          </button>
          <textarea rows="1" placeholder="내용 입력하기" title="*행동이나 상황*은 별표로 감싸요. Enter 전송, Shift+Enter 줄바꿈"></textarea>
          <button class="star" title="별표 넣기(묘사)" aria-label="별표 넣기">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" d="M12 4v16M5.1 8l13.8 8M5.1 16l13.8-8"/></svg>
          </button>
          <button class="send" aria-label="보내기">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M8 5.5v13l10.5-6.5z"/></svg>
          </button>
        </div>
        <div class="choices" hidden><div class="hint"></div></div>
        <div class="episodes" hidden>
          <div class="question">어떤 이야기로 시작할까요?</div>
          <div class="carousel">
            <button class="nav prev" aria-label="이전 이야기">‹</button>
            <div class="viewport"><div class="track"></div></div>
            <button class="nav next" aria-label="다음 이야기">›</button>
          </div>
          <div class="dots"></div>
          <div class="hint" role="status"></div>
        </div>
        <div class="cg"><img alt=""></div>
        <div class="backlog" hidden>
          <div class="backlog-head">
            <span class="backlog-title">지난 대화</span>
            <button class="backlog-more">더 불러오기</button>
            <button class="backlog-start">처음부터</button>
            <button class="backlog-close">닫기</button>
          </div>
          <div class="backlog-list"></div>
          <div class="backlog-hint">누른 곳부터 다시 재생합니다</div>
        </div>
        <div class="titlecard" hidden>
          <img class="cover" alt="">
          <div class="title-info">
            <div class="plot-title"></div>
            <div class="tagline"></div>
            <div class="tags"></div>
            <div class="chips stats"></div>
            <div class="chips plugin-chips"></div>
            <div class="creator">
              <img alt="">
              <div class="creator-text"><span class="creator-name"></span><span class="creator-handle"></span></div>
              <span class="creator-badges"></span>
              <button class="follow" hidden></button>
            </div>
            <div class="press">클릭해서 시작</div>
          </div>
        </div>
        <div class="loadingmsg" hidden></div>
        <div class="cast" hidden>
          <div class="cast-art"><img class="cast-main" alt=""><div class="cast-thumbs"></div></div>
          <div class="cast-info">
            <div class="cast-count"></div>
            <div class="cast-name"></div>
            <div class="cast-desc"></div>
            <div class="cast-next">클릭해서 다음 인물 ▶</div>
          </div>
        </div>
        <div class="flash"></div>
        <div class="introbar" hidden>
          <span class="progress"></span>
          <button class="skiptitle" title="이 작품은 다음부터 타이틀 연출 없이 바로 시작합니다">다음부터 타이틀 표시하지 않기</button>
          <button class="skip">건너뛰기</button>
          <button class="primary start" hidden>준비 완료 · 시작하기</button>
        </div>
        <div class="controls">
          <button class="history" title="지난 대화 보기 — 누른 곳부터 다시 재생">기록</button>
          <button class="auto">Auto</button>
          <button class="standing" title="저사양: 그림 가장자리만 흐리게 / 고품질: 캐릭터 누끼(처음에 처리 시간이 걸림)"></button>
          <button class="exit">원래 화면</button>
        </div>
      </div>
      <div class="notice" role="alert" hidden></div>
      <button class="launcher">미연시 모드</button>`;

    this.$ = <T extends HTMLElement>(sel: string) => this.shadow.querySelector<T>(sel)!;
    const $ = this.$;
    this.root = $(".root");
    this.bg = $(".bg");
    for (const slot of SLOTS) this.sprites[slot] = new SpriteSlot($(`.sprite.${slot}`));
    this.cg = $(".cg");
    this.cgImg = $<HTMLImageElement>(".cg img");
    this.flash = $(".flash");
    this.box = $(".box");
    this.name = $(".name");
    this.text = new TypedText($(".text"));
    this.input = $(".input");
    this.textarea = $("textarea");
    this.choices = $(".choices");
    this.choicesHint = $(".choices .hint");
    this.autoButton = $(".auto");
    this.titleEl = $(".title");
    this.launcher = $(".launcher");
    this.historyButton = $(".history");
    this.backlog = new BacklogPanel($(".backlog"), {
      close: () => this.handlers.setBacklogOpen(false),
      loadOlder: (all) => this.handlers.loadOlder(all),
      jumpTo: (index) => this.handlers.jumpTo(index),
    });

    for (let i = 0; i < CHOICE_CARDS; i++) {
      const card = document.createElement("button");
      card.className = "choice";
      card.dataset.index = String(i);
      card.hidden = true;
      this.choices.insertBefore(card, this.choicesHint);
      this.cards.push(card);
      this.cardKeys.push("");
    }
    this.bindEvents();
  }

  private bindEvents() {
    const $ = this.$;
    // 화면 아무 곳이나 클릭 = 진행. 버튼·입력·선택지 클릭은 진행으로 번지지 않게 막는다.
    this.root.addEventListener("click", () => this.handlers.advance());
    for (const el of [this.input, this.choices, $(".episodes"), $(".controls"), $(".introbar")]) el.addEventListener("click", (e) => e.stopPropagation());
    $(".skip").addEventListener("click", () => this.handlers.skipIntro());
    $(".skiptitle").addEventListener("click", () => this.handlers.toggleSkipTitle());
    $(".follow").addEventListener("click", (e) => {
      e.stopPropagation(); // 타이틀 진행 클릭으로 번지지 않게
      this.handlers.toggleFollow();
    });
    // 썸네일을 누르면 큰 그림만 바꾼다(다음 인물로 넘어가지 않게 진행 클릭을 막는다).
    $(".cast-thumbs").addEventListener("click", (e) => {
      const thumb = (e.target as HTMLElement).closest<HTMLImageElement>("img");
      if (!thumb) return;
      e.stopPropagation();
      setImage($<HTMLImageElement>(".cast-main"), thumb.dataset.full ?? null);
    });
    $(".cast-desc").addEventListener("wheel", (e) => e.stopPropagation(), { passive: true });
    $(".start").addEventListener("click", () => this.handlers.startFromIntro());

    this.launcher.addEventListener("click", () => this.handlers.launch());
    $(".exit").addEventListener("click", () => this.handlers.exit());
    this.historyButton.addEventListener("click", () => this.handlers.setBacklogOpen(!this.historyButton.classList.contains("on")));
    $(".standing").addEventListener("click", () => this.handlers.toggleStandingMode());
    this.autoButton.addEventListener("click", () => this.handlers.setAuto(!this.autoButton.classList.contains("on")));
    $(".suggest").addEventListener("click", () => this.handlers.toggleSuggestions());
    $(".star").addEventListener("click", () => this.insertAtCursor("*"));
    $(".send").addEventListener("click", () => this.submit());
    this.textarea.addEventListener("keydown", (e) => {
      e.stopPropagation(); // 입력 중 Enter·Space가 진행 키로 쓰이지 않게
      if (e.key === "Enter" && !e.shiftKey && !e.isComposing) {
        e.preventDefault();
        this.submit();
      }
    });
    this.choices.addEventListener("click", (e) => {
      const card = (e.target as HTMLElement).closest<HTMLElement>(".choice:not(.pending)");
      if (card) this.handlers.pickSuggestion(Number(card.dataset.index));
    });
    $(".episodes").addEventListener("click", (e) => {
      const target = e.target as HTMLElement;
      const start = target.closest<HTMLElement>(".episode-start");
      if (start) this.handlers.pickEpisode(Number(start.dataset.index));
      // 좌우 넘기기: 한 번에 한 장씩. 점을 누르면 그 장으로.
      const nav = target.closest<HTMLElement>(".nav");
      if (nav) this.showEpisodePage(this.episodePage + (nav.classList.contains("next") ? 1 : -1));
      const dot = target.closest<HTMLElement>(".dot");
      if (dot) this.showEpisodePage(Number(dot.dataset.index));
    });
    this.bindEpisodeSwipe();
    this.cg.addEventListener("wheel", (e) => e.stopPropagation(), { passive: true });
  }

  /**
   * 에피소드 카드 스와이프(터치·마우스 끌기). 가로로 끈 만큼 카드를 따라 움직이고,
   * 놓았을 때 카드 너비의 1/5 넘게 끌었으면 옆 장으로, 아니면 제자리로. 세로로 끌면 카드 안 스크롤에 맡긴다.
   * 트랙패드 가로 스크롤(deltaX)도 한 번에 한 장씩 넘긴다.
   */
  private bindEpisodeSwipe() {
    const viewport = this.$(".episodes .viewport");
    const track = this.$(".episodes .track");
    let start: { x: number; y: number; id: number } | null = null;
    let dragging = false;
    viewport.addEventListener("pointerdown", (e) => {
      if ((e.target as HTMLElement).closest("button")) return;
      start = { x: e.clientX, y: e.clientY, id: e.pointerId };
      dragging = false;
    });
    viewport.addEventListener("pointermove", (e) => {
      if (!start || e.pointerId !== start.id) return;
      const dx = e.clientX - start.x;
      if (!dragging) {
        if (Math.abs(dx) < 8 || Math.abs(dx) < Math.abs(e.clientY - start.y)) return;
        dragging = true;
        viewport.setPointerCapture(e.pointerId);
        track.classList.add("dragging");
      }
      track.style.transform = `translateX(calc(${-100 * this.episodePage}% + ${dx}px))`;
    });
    const end = (e: PointerEvent) => {
      if (!start || e.pointerId !== start.id) return;
      const dx = e.clientX - start.x;
      start = null;
      if (!dragging) return;
      dragging = false;
      track.classList.remove("dragging");
      const threshold = viewport.clientWidth / 5;
      this.showEpisodePage(this.episodePage + (dx < -threshold ? 1 : dx > threshold ? -1 : 0));
    };
    viewport.addEventListener("pointerup", end);
    viewport.addEventListener("pointercancel", end);
    let wheelLock = 0;
    viewport.addEventListener(
      "wheel",
      (e) => {
        if (Math.abs(e.deltaX) <= Math.abs(e.deltaY) || Math.abs(e.deltaX) < 20 || performance.now() < wheelLock) return;
        wheelLock = performance.now() + 500; // 한 번 쓸어도 휠 이벤트가 여러 번 오므로 한 장만 넘긴다
        this.showEpisodePage(this.episodePage + (e.deltaX > 0 ? 1 : -1));
      },
      { passive: true },
    );
  }

  /** 미연시 화면이 떠 있고 입력창에 초점이 없을 때만 키보드로 진행한다. */
  get acceptsKeys(): boolean {
    return !this.root.hidden && this.shadow.activeElement !== this.textarea;
  }

  private submit() {
    const text = this.textarea.value.trim();
    if (!text) return;
    this.handlers.send(text);
    this.lastSent = text;
    this.textarea.value = "";
  }

  private lastSent = "";

  /** 전송이 실패했을 때(결제 창 등) 보냈던 글을 입력창에 되돌린다. 그사이 새로 쓴 글이 있으면 건드리지 않는다. */
  restoreDraft() {
    if (!this.lastSent || this.textarea.value) return;
    this.textarea.value = this.lastSent;
    this.lastSent = "";
  }

  private insertAtCursor(s: string) {
    const t = this.textarea;
    t.setRangeText(s, t.selectionStart, t.selectionEnd, "end");
    t.focus();
  }

  render(view: OverlayView) {
    setText(this.launcher, view.launcher ?? "");
    setHidden(this.launcher, view.launcher === null);
    setText(this.$(".notice"), view.notice ?? "");
    setHidden(this.$(".notice"), view.notice === null);
    setHidden(this.root, !view.visible);
    if (this.root.hidden) return;

    const { dialogue, intro } = view;
    const { line, sending, inputTurn } = dialogue;
    const episodes = intro ? null : view.episodes;
    setText(this.titleEl, view.title);
    toggle(this.autoButton, "on", dialogue.auto);
    setText(this.$(".standing"), view.highQuality ? "스탠딩: 고품질" : "스탠딩: 저사양");
    toggle(this.$(".standing"), "on", view.highQuality);
    this.renderBackground(view.background);
    this.renderSprites(view.sprites);
    this.renderCg(line);
    this.renderIntro(intro);
    this.renderEpisodes(episodes);
    // 백로그는 대화 화면에서만(연출·에피소드 고르기 중에는 버튼도 숨긴다).
    const backlog = intro || episodes ? null : view.backlog;
    this.backlog.render(backlog);
    setHidden(this.historyButton, !!intro || !!episodes);
    toggle(this.historyButton, "on", !!backlog);

    setHidden(this.input, !inputTurn);
    // 입력 차례에도 마지막 줄은 대사창에 남겨 둔다(그 말을 보면서 대답하도록). 입력창은 대사창 위로 올린다(아래 placeInput).
    setHidden(this.box, !sending && (!line || line.kind === "image"));
    if (sending) this.clearLine();
    if (inputTurn && !view.choices.visible && this.shadow.activeElement !== this.textarea) this.textarea.focus();
    this.renderChoices(inputTurn ? view.choices : null);
    setText(this.$(".suggest-label"), view.choices.label || "추천");

    if (line && line.kind !== "image") this.renderLine(line, dialogue.typed);
    toggle(this.box, "shown", dialogue.shown);
    toggle(this.box, "waiting", dialogue.waiting);
    this.placeInput(inputTurn);
  }

  /** 대사창이 보이면 입력창을 그 바로 위에 둔다(대사창 높이는 글 길이에 따라 달라서 매번 잰다). 없으면 CSS 기본 위치(화면 아래). */
  private placeInput(inputTurn: boolean) {
    const above = inputTurn && !this.box.hidden;
    this.input.style.bottom = above ? `calc(2vh + ${this.box.offsetHeight + 12}px)` : "";
  }

  private introKey = "";
  private castKey = "";
  private renderIntro(intro: IntroView | null) {
    const $ = this.$;
    setHidden($(".introbar"), !intro);
    setHidden($(".titlecard"), !intro?.showTitle);
    this.renderCast(intro?.cast ?? null);
    setHidden($(".loadingmsg"), !intro?.loading);
    if (!intro) return;
    setText($(".progress"), intro.ready ? "" : intro.progressText);
    setText($(".loadingmsg"), intro.progressText);
    setHidden($(".start"), !intro.ready || intro.loading);
    setHidden($(".skiptitle"), intro.loading);
    toggle($(".skiptitle"), "on", intro.titleSkipped);
    setText($(".skiptitle"), intro.titleSkipped ? "✓ 다음부터 타이틀 표시하지 않음" : "다음부터 타이틀 표시하지 않기");
    // 팔로우 상태는 제타 버튼을 따라 바뀌므로 매번 맞춘다(바뀔 때만 DOM을 건드림).
    const follow = $<HTMLButtonElement>(".follow");
    setHidden(follow, intro.follow === null);
    if (intro.follow !== null) {
      setText(follow, intro.follow);
      toggle(follow, "on", intro.follow.startsWith("팔로잉"));
    }
    const key = JSON.stringify([intro.title, intro.tagline, intro.tags, intro.stats, intro.plugins, intro.coverUrl, intro.creatorName, intro.creatorHandle, intro.creatorBadges, intro.creatorIcon]);
    if (key === this.introKey) return;
    this.introKey = key;
    setText($(".plot-title"), intro.title);
    setText($(".tagline"), intro.tagline);
    fillPills($(".tags"), intro.tags.map((text) => ({ text, icon: null })), "tag");
    fillPills($(".chips.stats"), intro.stats, "chip", (c) => (c.text === "언리밋" ? "chip unlimit" : "chip"));
    fillPills($(".plugin-chips"), intro.plugins, "chip");
    setText($(".creator-name"), intro.creatorName);
    setText($(".creator-handle"), intro.creatorHandle);
    setText($(".creator-badges"), intro.creatorBadges.join(" · "));
    setImage($<HTMLImageElement>(".creator img"), intro.creatorIcon);
    setImage($<HTMLImageElement>(".titlecard .cover"), intro.coverUrl);
  }

  /** 등장인물 카드: 인물이 바뀔 때만 다시 채운다(이미지는 준비 단계에서 미리 받아 둔 것). */
  private renderCast(cast: CastView | null) {
    const $ = this.$;
    const card = $(".cast");
    setHidden(card, !cast);
    if (!cast) {
      this.castKey = "";
      return;
    }
    const key = `${cast.index}|${cast.name}`;
    if (key === this.castKey) return;
    this.castKey = key;
    setText($(".cast-count"), `등장인물 ${cast.index + 1} / ${cast.total}`);
    setText($(".cast-name"), cast.name);
    const desc = $(".cast-desc");
    desc.replaceChildren(...buildRich(cast.description));
    desc.scrollTop = 0;
    setImage($<HTMLImageElement>(".cast-main"), cast.images[0] ?? null);
    $(".cast-thumbs").replaceChildren(
      ...(cast.images.length > 1 ? cast.images : []).map((url) => {
        const img = document.createElement("img");
        img.dataset.full = url;
        img.alt = "";
        setImage(img, url);
        return img;
      }),
    );
    restartAnimation(card, "enter");
  }

  /** 배경은 다 받아진 뒤에 갈아 끼운다(받는 동안 이전 배경 유지). 못 받으면 fallback(플롯 표지). */
  private renderBackground(view: BackgroundView) {
    const key = `${view.url}|${view.sharp}|${view.fallback}`;
    if (key === this.bgKey) return;
    this.bgKey = key;
    const apply = (url: string | null, sharp: boolean) => {
      if (this.bgKey !== key) return;
      this.bg.style.backgroundImage = url ? `url("${url}")` : "";
      toggle(this.bg, "sharp", sharp && !!url);
    };
    if (!view.url) return apply(view.fallback, false);
    void preload(view.url).then((ok) => {
      if (ok) return apply(view.url, view.sharp);
      if (!view.fallback) return apply(null, false);
      void preload(view.fallback).then((fallbackOk) => apply(fallbackOk ? view.fallback : null, false));
    });
  }

  private renderSprites(sprites: SpritesView) {
    for (const slot of SLOTS) this.sprites[slot].show(sprites[slot]);
  }

  private renderCg(line: Line | null) {
    const on = line?.kind === "image";
    toggle(this.cg, "on", on);
    if (line?.kind !== "image" || line.url === this.cgUrl) return;
    this.cgUrl = line.url;
    const url = line.url;
    void preload(url).then(() => {
      if (this.cgUrl !== url) return;
      toggle(this.cg, "tall", line.tall);
      this.cgImg.src = url;
      this.cg.scrollTop = 0;
    });
  }

  /** 대사창을 비운다. 다음 줄은 처음부터 다시 그린다. */
  private clearLine() {
    if (this.shownLineId === "") return;
    this.shownLineId = "";
    setText(this.name, "");
    this.text.showPlain("");
  }

  private renderLine(line: Exclude<Line, { kind: "image" }>, typed: number) {
    if (line.id !== this.shownLineId) {
      this.shownLineId = line.id;
      this.box.classList.remove("emo-shake", "emo-flash");
      if (line.kind === "unknown") {
        setText(this.name, "");
        this.text.showPlain(line.text);
        return;
      }
      setText(this.name, line.style === "speech" ? (line.speaker?.name ?? "") : "");
      toggle(this.name, "user", !!line.speaker?.isUser);
      this.text.start(`text ${line.style} emo-${line.emotion}`, line.runs);
      if (line.emotion === "shake" || line.emotion === "flash") restartAnimation(this.box, `emo-${line.emotion}`);
      if (line.emotion === "flash") restartAnimation(this.flash, "on");
    } else if (line.kind === "text") {
      this.text.update(line.runs); // 생성 중인 줄: 새로 들어온 글자만 뒤에 붙인다
    }
    if (line.kind === "text") this.text.reveal(typed);
  }

  /** 에피소드 카드: 제타 창처럼 좌우로 넘기는 카드에 제목·한 줄 설명·첫 이미지·오프닝 미리보기. 목록이 바뀔 때만 다시 만든다. */
  private renderEpisodes(episodes: EpisodesView | null) {
    const panel = this.$(".episodes");
    setHidden(panel, !episodes);
    if (!episodes) return;
    toggle(panel, "busy", episodes.busy);
    setText(this.$(".episodes .hint"), episodes.busy ? "이야기를 준비하는 중…" : episodes.failed ? "이야기를 바꾸지 못했어요. 다시 골라 주세요." : "");
    toggle(this.$(".episodes .hint"), "failed", episodes.failed);
    const key = JSON.stringify(episodes.items);
    if (key === this.episodesKey) return;
    this.episodesKey = key;
    this.$(".episodes .track").replaceChildren(...episodes.items.map((episode, i) => buildEpisodeCard(episode, i)));
    this.$(".episodes .dots").replaceChildren(
      ...episodes.items.map((episode, i) => {
        const dot = el("button", "dot");
        dot.dataset.index = String(i);
        dot.setAttribute("aria-label", episode.title);
        return dot;
      }),
    );
    this.showEpisodePage(0);
  }

  /** 카드는 한 줄(track)에 나란히 두고 한 장 너비만큼 옮겨 한 장만 보이게 한다. 몇 장이든 화면 폭은 그대로다. */
  private showEpisodePage(page: number) {
    const count = this.$(".episodes .track").children.length;
    this.episodePage = Math.max(0, Math.min(page, count - 1));
    this.$(".episodes .track").style.transform = `translateX(${-100 * this.episodePage}%)`;
    this.$<HTMLButtonElement>(".episodes .prev").disabled = this.episodePage === 0;
    this.$<HTMLButtonElement>(".episodes .next").disabled = this.episodePage >= count - 1;
    [...this.$(".episodes .dots").children].forEach((d, i) => toggle(d, "on", i === this.episodePage));
    setHidden(this.$(".episodes .dots"), count < 2);
  }

  /** 카드 3장은 미리 만들어 두고, 내용이 바뀐 칸만 고친다. */
  private renderChoices(choices: ChoicesView | null) {
    const visible = !!choices?.visible;
    setHidden(this.choices, !visible);
    if (!visible || !choices) return;

    this.cards.forEach((card, i) => {
      const item = choices.items[i];
      const pending = !item && i < choices.items.length + choices.pending;
      const key = item ? JSON.stringify(item) : pending ? "pending" : "";
      setHidden(card, key === "");
      if (key === this.cardKeys[i]) return;
      this.cardKeys[i] = key;
      toggle(card, "pending", pending);
      if (item) {
        card.replaceChildren();
        appendParagraphs(card, item);
      } else if (pending) {
        card.textContent = "선택지를 떠올리는 중…";
      }
    });
    setText(this.choicesHint, choices.remaining !== null ? `오늘 남은 무료 추천 ${choices.remaining}회 · 고르면 바로 전송돼요` : "");
  }
}

/** 이미지가 없는 캐릭터·유저용 실루엣(Codex로 만든 투명 PNG → public/sprites/silhouette.webp). */
const SILHOUETTE_URL = chrome.runtime.getURL("sprites/silhouette.webp");

/** 스탠딩 한 자리. 이미지·실루엣 요소를 하나씩 들고 재사용한다. 움직임은 둘을 감싼 body에 준다(그림이 바뀌어도 다시 틀지 않게). */
class SpriteSlot {
  private body = document.createElement("div");
  private img = document.createElement("img");
  private silhouette = document.createElement("img");
  private key = "";
  private motionKey = "";

  constructor(private el: HTMLElement) {
    this.body.className = "body";
    this.img.decoding = "async";
    this.silhouette.className = "silhouette";
    this.silhouette.alt = "";
    this.silhouette.src = SILHOUETTE_URL;
    this.body.append(this.img, this.silhouette);
    this.el.append(this.body);
    this.useSilhouette();
  }

  /** 받은 주소만 그린다. 아직 준비 중(undefined)이면 그리던 그림을 그대로 둔다. */
  show(want: SpriteView | null) {
    toggle(this.el, "on", !!want);
    toggle(this.el, "listening", !!want?.listening);
    if (want) this.move(want.motion);
    if (!want || want.image === undefined) return;
    const key = `${want.name}|${want.image}`;
    if (key === this.key) return;
    this.key = key;
    if (!want.image) return this.useSilhouette();
    this.img.alt = want.name;
    this.img.src = want.image;
    this.useImage(want.cutout ? "cutout" : "portrait");
  }

  private move({ emotion, line }: SpriteView["motion"]) {
    const key = `${line}|${emotion}`;
    if (key === this.motionKey) return;
    this.motionKey = key;
    this.body.className = "body";
    if (emotion !== "none") restartAnimation(this.body, `move-${emotion}`);
  }

  private useSilhouette() {
    this.img.hidden = true;
    this.silhouette.hidden = false;
    toggle(this.el, "portrait", false);
    toggle(this.el, "cutout", false);
  }

  /** portrait = 원본 그림 가장자리를 흐린 초상화, cutout = 누끼(배경 투명, 아래 맞춤). */
  private useImage(kind: "portrait" | "cutout") {
    this.img.hidden = false;
    this.silhouette.hidden = true;
    toggle(this.el, "portrait", kind === "portrait");
    toggle(this.el, "cutout", kind === "cutout");
  }
}

/**
 * 한 글자씩 나타나는 대사. 글자마다 span을 만들고 typed까지 켠다.
 * 같은 줄에 글이 더 들어오면(생성 중) 이미 만든 글자는 그대로 두고 새 글자만 붙인다.
 */
class TypedText {
  private chars: HTMLElement[] = [];
  private text = "";
  private runs: Run[] = [];
  private revealed = 0;

  constructor(private el: HTMLElement) {}

  start(className: string, runs: Run[]) {
    this.el.className = className;
    this.el.replaceChildren();
    this.chars = [];
    this.text = "";
    this.runs = [];
    this.revealed = 0;
    this.append(runs);
  }

  update(runs: Run[]) {
    const text = runs.map((r) => r.text).join("");
    if (text === this.text) return;
    if (text.startsWith(this.text) && sameRunPrefix(this.runs, runs)) {
      this.append(runs);
      return;
    }
    // 앞부분이 달라졌으면(원문 → 서식 변환 등) 다시 만들되, 이미 보인 글자는 애니메이션 없이 바로 보인다.
    const revealed = this.revealed;
    this.start(this.el.className, runs);
    for (let i = 0; i < Math.min(revealed, this.chars.length); i++) this.chars[i]!.classList.add("on", "settled");
    this.revealed = Math.min(revealed, this.chars.length);
  }

  reveal(typed: number) {
    for (; this.revealed < typed && this.revealed < this.chars.length; this.revealed++) this.chars[this.revealed]!.classList.add("on");
  }

  showPlain(text: string) {
    this.el.className = "text";
    this.el.replaceChildren();
    const span = document.createElement("span");
    span.className = "unknown";
    span.textContent = text;
    this.el.append(span);
    this.chars = [];
    this.text = text;
    this.runs = [];
    this.revealed = 0;
  }

  /** runs에서 아직 만들지 않은 글자만 span으로 만들어 붙인다. */
  private append(runs: Run[]) {
    let pos = 0;
    runs.forEach((run, ri) => {
      const chars = [...run.text];
      const start = Math.max(0, this.chars.length - pos);
      pos += chars.length;
      if (start >= chars.length) return;
      // 강조 묶음은 <strong> 하나에 담는다. 같은 묶음에 글자가 더 들어오면 그 <strong>에 이어 붙인다.
      let parent: HTMLElement = this.el;
      if (run.strong) {
        const last = this.el.lastElementChild as HTMLElement | null;
        if (last?.tagName === "STRONG" && last.dataset.run === String(ri)) {
          parent = last;
        } else {
          parent = document.createElement("strong");
          parent.dataset.run = String(ri);
          this.el.append(parent);
        }
      }
      for (const ch of chars.slice(start)) {
        const span = document.createElement("span");
        span.className = "ch";
        span.textContent = ch;
        span.style.setProperty("--i", String(this.chars.length));
        parent.append(span);
        this.chars.push(span);
      }
    });
    this.runs = runs.map((r) => ({ ...r }));
    this.text = runs.map((r) => r.text).join("");
  }
}

/** 기존 글자 묶음들이 새 목록의 앞부분과 같은 구조인지(마지막 묶음은 글이 늘어날 수 있다). */
function sameRunPrefix(old: Run[], next: Run[]): boolean {
  if (old.length > next.length) return false;
  return old.every((r, i) => {
    const n = next[i]!;
    if (r.strong !== n.strong) return false;
    return i === old.length - 1 ? n.text.startsWith(r.text) : n.text === r.text;
  });
}

function appendParagraphs(parent: HTMLElement, paragraphs: Paragraph[]) {
  for (const p of paragraphs) {
    const el = document.createElement(p.kind === "narration" ? "em" : "span");
    for (const run of p.runs) {
      const part = document.createElement(run.strong ? "strong" : "span");
      part.textContent = run.text;
      el.append(part);
    }
    parent.append(el, " ");
  }
}

function buildEpisodeCard(episode: Episode, index: number): HTMLElement {
  const card = el("div", "episode");
  const body = el("div", "episode-body");
  const header = el("header");
  header.append(el("h3", "", episode.title), el("p", "", episode.subtitle));
  body.append(header, ...episode.preview.flatMap(buildPreviewBlock));
  const start = el("button", "episode-start", `${episode.title}로 시작하기`);
  start.dataset.index = String(index);
  card.append(body, start);
  return card;
}

/** 오프닝 미리보기 한 덩어리: 이미지 / 서술 상자 / 아바타·이름·말풍선. */
function buildPreviewBlock(block: Block): HTMLElement[] {
  if (block.kind === "image") {
    const img = el("img", "ep-image") as HTMLImageElement;
    img.src = block.url;
    img.alt = "";
    return [img];
  }
  if (block.kind === "narrator") {
    const box = el("div", "ep-narration");
    appendParagraphs(box, block.paragraphs);
    return [box];
  }
  if (block.kind === "unknown") return [];
  const row = el("div", "ep-line");
  const avatar = el("img", "ep-avatar") as HTMLImageElement;
  avatar.alt = "";
  if (block.avatarUrl) avatar.src = block.avatarUrl;
  const bubble = el("div", "ep-bubble");
  appendParagraphs(bubble, block.paragraphs);
  const text = el("div");
  text.append(el("div", "ep-name", block.speaker), bubble);
  row.append(avatar, text);
  return [row];
}

function el(tag: string, className = "", text = ""): HTMLElement {
  const e = document.createElement(tag);
  if (className) e.className = className;
  if (text) e.textContent = text;
  return e;
}

/** 서식 나무 → 요소. 허용 태그(RichTag)만 새로 만들고 글자는 텍스트로만 넣는다(페이지 HTML을 그대로 쓰지 않음). */
function buildRich(nodes: RichNode[]): Node[] {
  return nodes.map((node) => {
    if (typeof node === "string") return document.createTextNode(node);
    const el = document.createElement(node.tag === "h" ? "h4" : node.tag); // 제목은 크기 구분 없이 h4 하나로
    el.append(...buildRich(node.children));
    return el;
  });
}

/** 작은 둥근 상자들로 채운다(해시태그·배지·플러그인 칩). 아이콘은 정리(sanitizeSvg)한 SVG만 넣는다. 비어 있으면 줄을 숨긴다. */
function fillPills(row: HTMLElement, items: Chip[], className: string, classOf?: (item: Chip) => string) {
  row.hidden = items.length === 0;
  row.replaceChildren(
    ...items.map((item) => {
      const pill = document.createElement("span");
      pill.className = classOf?.(item) ?? className;
      const icon = item.icon ? sanitizeSvg(item.icon) : null;
      if (icon) pill.append(icon);
      pill.append(item.text);
      return pill;
    }),
  );
}

/** 미리 받아 둔 이미지를 넣는다. 주소가 없으면 숨긴다. */
function setImage(img: HTMLImageElement, url: string | null) {
  img.hidden = !url;
  if (!url) return;
  void preload(url).then(() => {
    if (img.src !== url) img.src = url;
  });
}

// 매 프레임 불려도 실제로 바뀔 때만 DOM을 건드리는 작은 도우미들(불필요한 스타일 재계산 방지).
function setHidden(el: HTMLElement, hidden: boolean) {
  if (el.hidden !== hidden) el.hidden = hidden;
}
function setText(el: HTMLElement, text: string) {
  if (el.textContent !== text) el.textContent = text;
}
function toggle(el: Element, cls: string, on: boolean) {
  if (el.classList.contains(cls) !== on) el.classList.toggle(cls, on);
}
function restartAnimation(el: Element, cls: string) {
  el.classList.remove(cls);
  void (el as HTMLElement).offsetWidth;
  el.classList.add(cls);
}
