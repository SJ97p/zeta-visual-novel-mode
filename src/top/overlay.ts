// 미연시 화면(보여 주기만 담당). 진행 규칙은 Player·stage가 정하고, 여기서는 그 상태를 DOM에 옮기고
// 사용자 조작을 콜백으로 넘긴다. Shadow DOM 안에 그려 제타 페이지 스타일과 섞이지 않게 한다.
// 잔렉을 줄이려고: 모든 요소는 처음에 한 번만 만들어 재사용하고, 바뀐 부분만 고치며,
// 이미지는 미리 받아 둔(preload) 것만 갈아 끼운다(받는 동안에는 이전 그림을 유지).
import type { Paragraph, Run } from "../shared/transcript";
import type { Line, Speaker } from "../script/lines";
import type { Player } from "../script/player";
import type { Stage } from "../script/stage";
import { getCutout, type StandingMode } from "./cutout";
import { sanitizeSvg, type Chip, type RichNode } from "./plotProfile";
import css from "./overlay.css";
import { preload } from "./preload";

export interface OverlayHandlers {
  advance(): void;
  send(text: string): void;
  toggleSuggestions(): void;
  pickSuggestion(index: number): void;
  openPlugins(): void;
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
}

export interface OverlayView {
  /** 켜기 버튼 이름. null이면 버튼을 숨긴다. */
  launcher: string | null;
  /** 미연시 화면을 띄울지(꺼짐·제타 원래 창이 열림·대화방 밖이면 false). */
  visible: boolean;
  intro: IntroView | null;
  title: string;
  player: Player;
  stage: Stage;
  background: BackgroundView;
  choices: ChoicesView;
  /** 스탠딩 품질: 저사양(초상화) / 고품질(누끼). */
  standing: StandingMode;
}

/** 깔 배경. sharp = 장면 공용 배경(장소가 보이게 약하게 흐림), 아니면 CG·표지(강하게 흐림). url을 못 받으면 fallback. */
export interface BackgroundView {
  url: string | null;
  sharp: boolean;
  fallback: string | null;
}

type Slot = "left" | "center" | "right";
const SLOTS: Slot[] = ["left", "center", "right"];
/** 선택지 카드 수(제타 추천은 3개). 카드는 미리 만들어 두고 내용만 바꾼다. */
const CHOICE_CARDS = 3;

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

  private shownLineId = "";
  private bgKey = "";
  private cgUrl = "";
  private lastChoices: ChoicesView | null = null;
  private cardKeys: string[] = [];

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
          <button class="suggest" title="추천 답변(제타 번개)">⚡ 추천</button>
          <button class="star" title="별표 넣기(묘사)">*</button>
          <textarea rows="1" placeholder="대사를 입력하세요. *행동이나 상황*은 별표로 감싸요. (Enter 전송, Shift+Enter 줄바꿈)"></textarea>
          <button class="primary send">보내기</button>
        </div>
        <div class="choices" hidden><div class="hint"></div></div>
        <div class="cg"><img alt=""></div>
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
          <button class="auto">Auto</button>
          <button class="standing" title="저사양: 그림 가장자리만 흐리게 / 고품질: 캐릭터 누끼(처음에 처리 시간이 걸림)"></button>
          <button class="plugins">플러그인</button>
          <button class="exit">원래 화면</button>
        </div>
      </div>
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
    for (const el of [this.input, this.choices, $(".controls"), $(".introbar")]) el.addEventListener("click", (e) => e.stopPropagation());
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
    $(".controls .plugins").addEventListener("click", () => this.handlers.openPlugins());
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
    this.cg.addEventListener("wheel", (e) => e.stopPropagation(), { passive: true });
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
    setHidden(this.root, !view.visible);
    if (this.root.hidden) return;

    const { player, intro } = view;
    // 연출의 타이틀·등장인물 카드·끝난 뒤에는 대사창에 보여 줄 줄이 없다.
    const line = intro && (intro.showTitle || intro.cast || intro.loading || player.phase === "input") ? null : player.current;
    setText(this.titleEl, view.title);
    toggle(this.autoButton, "on", player.auto);
    setText(this.$(".standing"), view.standing === "cutout" ? "스탠딩: 고품질" : "스탠딩: 저사양");
    toggle(this.$(".standing"), "on", view.standing === "cutout");
    setHidden(this.$(".controls .plugins"), !!intro);
    this.renderBackground(view.background);
    this.renderStage(intro?.showTitle ? { mode: "empty" } : view.stage, view.standing);
    this.renderCg(line);
    this.renderIntro(intro);

    // 연출 중에는 입력 차례가 없다(소개 끝 = 준비 완료/시작 대기).
    const inputTurn = !intro && player.phase === "input";
    setHidden(this.input, !inputTurn);
    setHidden(this.box, inputTurn || !line || line.kind === "image" || (!!intro && player.phase === "input"));
    if (inputTurn && !view.choices.visible && this.shadow.activeElement !== this.textarea) this.textarea.focus();
    this.renderChoices(inputTurn ? view.choices : null);

    if (line && line.kind !== "image") this.renderLine(line, player.typed);
    toggle(this.box, "shown", player.phase === "shown");
    toggle(this.box, "waiting", player.phase === "waiting");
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

  private renderStage(stage: Stage, standing: StandingMode) {
    const want: Record<Slot, { speaker: Speaker; listening: boolean } | null> = { left: null, center: null, right: null };
    if (stage.mode === "center") want.center = { speaker: stage.speaker, listening: false };
    if (stage.mode === "pair") {
      want.left = { speaker: stage.left, listening: stage.active !== "left" };
      want.right = { speaker: stage.right, listening: stage.active !== "right" };
    }
    for (const slot of SLOTS) this.sprites[slot].show(want[slot], standing);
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

  /** 카드 3장은 미리 만들어 두고, 내용이 바뀐 칸만 고친다. */
  private renderChoices(choices: ChoicesView | null) {
    const visible = !!choices?.visible;
    setHidden(this.choices, !visible);
    if (!visible || !choices || choices === this.lastChoices) return;
    this.lastChoices = choices;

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

/** 스탠딩 한 자리. 이미지·실루엣 요소를 하나씩 들고 재사용한다. */
class SpriteSlot {
  private img = document.createElement("img");
  private silhouette = document.createElement("img");
  private key = "";

  constructor(private el: HTMLElement) {
    this.img.decoding = "async";
    this.silhouette.className = "silhouette";
    this.silhouette.alt = "";
    this.silhouette.src = SILHOUETTE_URL;
    this.el.append(this.img, this.silhouette);
    this.useSilhouette();
  }

  show(want: { speaker: Speaker; listening: boolean } | null, standing: StandingMode) {
    toggle(this.el, "on", !!want);
    toggle(this.el, "listening", !!want?.listening);
    if (!want) return;
    const { speaker } = want;
    const key = `${speaker.name}|${speaker.imageUrl}|${standing}`;
    if (key === this.key) return;
    this.key = key;
    const url = speaker.imageUrl;
    if (!url) {
      this.useSilhouette();
      return;
    }
    // 고품질이면 누끼 결과(준비 단계에서 만들어 둔 것은 바로 온다), 실패하면 초상화. 받는 동안 이전 그림 유지.
    const source = standing === "cutout" ? getCutout(url).then((cut) => cut ?? preload(url).then((ok) => (ok ? url : null))) : preload(url).then((ok) => (ok ? url : null));
    void source.then((src) => {
      if (this.key !== key) return;
      if (!src) return this.useSilhouette();
      this.img.alt = speaker.name;
      this.img.src = src;
      this.useImage(src !== url ? "cutout" : "portrait");
    });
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
