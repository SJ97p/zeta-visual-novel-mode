// 바깥 페이지(zeta-ai.io)에서 실행: iframe이 보내는 대화를 Player로 재생하고 Overlay로 그린다.
// 상태 소유: 대화 내용 = 제타 DOM(iframe이 읽어 보냄), 재생 위치·Auto·켜짐·로딩 연출 = 여기.
import { FRAME_ORIGIN, unwrap, wrap, type FrameEvent, type Suggestions, type TopCommand } from "../shared/protocol";
import type { Transcript } from "../shared/transcript";
import { Player } from "../script/player";
import { backgroundAt, placeImageName, type Background } from "../script/scene";
import { stageAt } from "../script/stage";
import { IntroSession } from "./intro";
import { Overlay, type BackgroundView, type ChoicesView, type IntroView } from "./overlay";
import { canonicalPlotId, clickStartChat, fetchPlotProfile, findFollowButton, readRenderedPlugins, rememberChips, withRememberedChips, plotIdFromPath, profileImages, readPlotProfile, waitRoomPlotId, type PlotProfile } from "./plotProfile";
import { preloadAll } from "./preload";
import { isPreparing, isTitleSkipped, missingImages, prepare, setTitleSkipped } from "./prepare";
import { loadStandingMode, saveStandingMode, standingMode } from "./cutout";

const ENABLED_KEY = "zeta-vn-enabled";

type Page = { kind: "room"; path: string } | { kind: "profile"; plotId: string } | { kind: "other" };

let page: Page = { kind: "other" };
let pageKey = "";
let firstPage = true;
let enabled = readEnabled();

// 대화방 재생
let player = new Player();
let transcript: Transcript | null = null;
let suggestions: Suggestions = { open: false, loading: false, items: [], remaining: null };
let blocked = false;
let plotCover: string | null = null;

// 로딩 연출(준비가 필요할 때만). context = 어디서 시작했는지(끝날 때 할 일이 다르다).
let intro: IntroSession | null = null;
let introContext: "room" | "profile" = "room";

function findSceneFrame(): HTMLIFrameElement | null {
  return document.querySelector<HTMLIFrameElement>('iframe[name^="zeta-scene-"]');
}

function command(cmd: TopCommand) {
  findSceneFrame()?.contentWindow?.postMessage(wrap(cmd), FRAME_ORIGIN);
}

// ── 추천 답변(선택지) ───────────────────────────────────────────
/**
 * 유저가 원하는 추천 패널 상태. 화면은 이 값을 바로 따르고(누르는 즉시 반응),
 * 제타에는 클릭이 멈춘 뒤 최종 상태만 한 번 보낸다(연타해도 제타 버튼이 여러 번 눌리지 않음).
 */
let suggestionsWanted = false;
let suggestionsTimer = 0;
const SUGGESTION_DEBOUNCE_MS = 200;
/** 이번 차례에 이미 받은 추천. 닫았다 다시 열 때 제타 신호를 기다리지 않고 바로 보여 준다. 보내면 비운다. */
let knownSuggestions: Suggestions["items"] = [];
let choices: ChoicesView = { visible: false, items: [], pending: 0, remaining: null };

function requestSuggestions(open: boolean) {
  suggestionsWanted = open;
  refreshChoices();
  clearTimeout(suggestionsTimer);
  suggestionsTimer = window.setTimeout(() => command({ type: "setSuggestionsOpen", open: suggestionsWanted }), SUGGESTION_DEBOUNCE_MS);
}

function resetSuggestions() {
  clearTimeout(suggestionsTimer);
  suggestionsWanted = false;
  knownSuggestions = [];
  refreshChoices();
}

/** 추천 3칸 중 준비된 것은 바로 보여 주고, 아직 생성 중인 칸은 빈 카드로 채운다. 바뀔 때만 새 객체를 만든다. */
const SUGGESTION_SLOTS = 3;
function refreshChoices() {
  const visible = suggestionsWanted;
  const fresh = suggestions.open && suggestions.items.length > 0;
  const items = fresh ? suggestions.items : visible ? knownSuggestions : [];
  const generating = suggestions.loading || (visible && items.length === 0);
  choices = {
    visible,
    items,
    pending: visible && generating ? Math.max(0, SUGGESTION_SLOTS - items.length) : 0,
    remaining: suggestions.remaining,
  };
}

// ── 화면과 조작 ─────────────────────────────────────────────────
function afterSend() {
  resetSuggestions();
  player.expectReply();
}

const overlay = new Overlay({
  advance: () => (intro ? intro.advance() : player.advance()),
  send: (text) => {
    command({ type: "send", text });
    afterSend();
  },
  toggleSuggestions: () => requestSuggestions(!suggestionsWanted),
  pickSuggestion: (index) => {
    command({ type: "pickSuggestion", index });
    afterSend();
  },
  openPlugins: () => command({ type: "openPluginPanel" }),
  setAuto: (on) => {
    player.setAuto(on);
    intro?.player.setAuto(on);
  },
  launch,
  exit: () => {
    setEnabled(false);
    intro = null;
  },
  skipIntro: finishIntro,
  startFromIntro: finishIntro,
  toggleSkipTitle: () => {
    if (!intro) return;
    titleSkipped = !titleSkipped;
    void setTitleSkipped(intro.profile.plotId, titleSkipped);
  },
  toggleFollow: () => {
    // 제타의 실제 팔로우 버튼을 대신 누른다(유저가 타이틀 화면에서 직접 누른 경우에만 불린다).
    if (page.kind === "profile") findFollowButton(document)?.click();
  },
  toggleStandingMode: () => {
    const next = standingMode() === "cutout" ? "portrait" : "cutout";
    void saveStandingMode(next).then(() => {
      // 고품질로 바꾸면 처리 방식이 달라져 준비 기록이 맞지 않으므로, 지금 방의 플롯을 다시 준비한다(짧은 로딩 또는 연출).
      if (page.kind === "room" && roomProfile && !intro) void startPreparation(roomProfile, "room");
    });
  },
});

/** 지금 대화방의 플롯 프로필(스탠딩 품질을 바꿨을 때 다시 준비하는 데 쓴다). */
let roomProfile: PlotProfile | null = null;
void loadStandingMode();

/** 지금 연출 중인 플롯의 "다음부터 타이틀 표시하지 않기" 상태(화면 표시용). */
let titleSkipped = false;

function setEnabled(on: boolean) {
  enabled = on;
  try {
    localStorage.setItem(ENABLED_KEY, on ? "1" : "0");
  } catch {
    /* 저장이 막혀도 이번 페이지에서는 동작한다 */
  }
}

/** 켜기 버튼. 대화방에서는 미연시 모드를 켜고, 플롯 프로필에서는 "미연시로 시작"(타이틀 연출 후 대화 시작). */
function launch() {
  setEnabled(true);
  if (page.kind === "room") void prepareRoom();
  if (page.kind === "profile") {
    const profile = readPlotProfile(document, page.plotId);
    void rememberChips(profile);
    void startPreparation(profile, "profile").then((started) => {
      if (!started) clickStartChat(document);
    });
  }
}

/** 로딩 연출 끝(건너뛰기·시작하기). 준비는 뒤에서 계속되고, 대화방에서 다시 연출을 틀지 않는다. */
function finishIntro() {
  if (!intro) return;
  const context = introContext;
  intro = null;
  if (context === "profile") clickStartChat(document);
}

/**
 * 연출을 띄울지 정하고, 띄우면 준비(기록에 없는 이미지만)를 시작한다. 연출을 띄우지 않으면 false.
 * - 플롯 프로필에서 시작: 항상 타이틀부터(이 플롯을 "다음부터 타이틀 표시하지 않기" 했으면 준비할 것이 있을 때만 짧은 로딩).
 * - 대화방에 바로 들어옴: 준비할 것이 있을 때만(타이틀 생략한 플롯이면 짧은 로딩).
 * 준비 기록·판정은 prepare.ts, 연출 진행은 IntroSession이 맡는다.
 */
async function startPreparation(profile: PlotProfile, context: "room" | "profile"): Promise<boolean> {
  const { plotId } = profile;
  const images = profileImages(profile);
  preloadAll(images);
  // 같은 페이지에서 이미 준비 중(프로필에서 시작해 대화방으로 넘어온 경우 등)이면 대화방에서는 다시 틀지 않는다.
  if (context === "room" && isPreparing(plotId)) return false;
  const mode = standingMode();
  const todo = isPreparing(plotId) ? [] : await missingImages(plotId, images, mode);
  const skipped = await isTitleSkipped(plotId);

  const needsWork = todo.length > 0 || isPreparing(plotId);
  let show: "full" | "quick" | null;
  if (context === "profile") show = skipped ? (needsWork ? "quick" : null) : "full";
  else show = needsWork ? (skipped ? "quick" : "full") : null;
  if (!show) return false;

  const session = new IntroSession(profile, show);
  session.player.setAuto(player.auto);
  intro = session;
  introContext = context;
  titleSkipped = skipped;
  // 스탠딩에 쓰는 이미지 = 캐릭터마다 첫 이미지(대화 아바타와 같은 파일). 고품질이면 이것들만 누끼한다.
  const standing = profile.characters.flatMap((c) => c.imageUrls.slice(0, 1));
  void prepare(plotId, images, todo, standing, mode, (p) => (session.progress = p)).then(() => (session.ready = true));
  return true;
}

/** 대화방에 들어왔을 때: 플롯 프로필을 읽어 기본 배경을 정하고, 준비가 필요하면 로딩 연출을 튼다. */
async function prepareRoom(previousPlotId: string | null = null) {
  const path = page.kind === "room" ? page.path : "";
  const plotId = await waitRoomPlotId(previousPlotId);
  if (!plotId || page.kind !== "room" || page.path !== path) return;
  const fetched = await fetchPlotProfile(plotId);
  const profile = fetched && (await withRememberedChips(fetched));
  // 받은 HTML에는 플러그인 칩 줄(아이콘)이 없다. 먼저 데이터 이름으로 보여 주고, 그려진 프로필에서 읽어 오면 바꾼다.
  if (profile && !profile.plugins.some((c) => c.icon)) {
    void readRenderedPlugins(plotId).then((plugins) => {
      if (!plugins) return;
      profile.plugins = plugins; // 로딩 연출이 같은 프로필 객체를 보고 있어 화면에 바로 반영된다
      void rememberChips(profile);
    });
  }
  if (!profile || page.kind !== "room" || page.path !== path) return;
  plotCover = profile.coverUrl;
  roomProfile = profile;
  if (enabled && !intro) await startPreparation(profile, "room");
}

// ── 제타(iframe)에서 오는 상태 ──────────────────────────────────
window.addEventListener("message", (e) => {
  const event = unwrap<FrameEvent>(e, FRAME_ORIGIN);
  if (!event) return;
  if (event.type === "transcript") {
    transcript = event.transcript;
    player.update(event.transcript);
    // 대본에 나온 캐릭터 이미지·CG를 지금 미리 받아 둔다(보여 줄 차례가 오기 전에).
    preloadAll(player.lines.flatMap((l) => (l.kind === "image" ? [l.url] : l.kind === "text" ? [l.speaker?.imageUrl ?? null] : [])));
  } else if (event.type === "suggestions") {
    suggestions = event.suggestions;
    if (suggestions.items.length) knownSuggestions = suggestions.items;
    refreshChoices();
  } else if (event.type === "blocked") {
    blocked = event.blocked;
    // 보낸 메시지가 아직 대화에 안 들어왔는데 제타 창(결제·피스 안내 등)이 떴다 = 전송이 막혔다.
    if (blocked && player.waitingForSend) player.failSend();
  }
});

// 진행 키: Enter·Space(입력창에 초점이 없을 때)
window.addEventListener(
  "keydown",
  (e) => {
    if (!overlay.acceptsKeys) return;
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      e.stopPropagation();
      if (intro) intro.advance();
      else player.advance();
    }
  },
  true,
);

// ── 매 프레임: 시간 흐름(타이핑·Auto) → 화면 반영 ───────────────
let last = performance.now();
function frame(now: number) {
  const dt = Math.min(now - last, 100);
  last = now;
  checkPage();

  const roomVisible = page.kind === "room" && enabled && !blocked;
  if (intro && enabled) {
    if (intro.phase === "story") intro.player.tick(dt);
    // 끝까지 봤거나 짧은 로딩이면 준비가 끝나는 대로 시작한다.
    if (intro.startWhenReady && intro.ready) finishIntro();
  } else if (roomVisible) {
    player.tick(dt);
  }
  if (player.takeSendFailure()) overlay.restoreDraft();

  overlay.render(intro && enabled ? introView(intro) : roomView(roomVisible));
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

function launcherLabel(): string | null {
  if (page.kind === "room") return enabled ? null : "미연시 모드";
  if (page.kind === "profile") return intro ? null : "미연시로 시작";
  return null;
}

function roomView(visible: boolean) {
  updateScene();
  return {
    launcher: launcherLabel(),
    visible,
    intro: null,
    title: transcript?.roomTitle ?? "",
    player,
    stage: scene.stage,
    background: scene.background,
    choices,
    standing: standingMode(),
  };
}

function introView(session: IntroSession) {
  const { profile, progress } = session;
  const character = session.character;
  const view: IntroView = {
    cast: character
      ? {
          index: session.castIndex,
          total: profile.characters.length,
          name: character.name,
          images: character.imageUrls,
          description: character.description,
        }
      : null,
    showTitle: session.phase === "title",
    title: profile.title,
    tagline: profile.tagline,
    tags: profile.tags,
    stats: profile.stats,
    plugins: profile.plugins,
    coverUrl: profile.coverUrl,
    creatorName: profile.creator.name,
    creatorHandle: profile.creator.handle,
    creatorBadges: profile.creator.badges,
    creatorIcon: profile.creator.iconUrl,
    // 팔로우는 플롯 프로필 화면에서 시작했을 때만(제타의 실제 팔로우 버튼이 그 화면에 있다).
    follow: introContext === "profile" && page.kind === "profile" ? (findFollowButton(document)?.textContent?.trim() ?? null) : null,
    progressText: progress.total ? `이미지 준비 중 ${progress.done}/${progress.total}` : "준비 중…",
    ready: session.ready,
    loading: session.phase === "loading",
    titleSkipped,
  };
  return {
    launcher: null,
    visible: true,
    intro: view,
    title: profile.title,
    player: session.player,
    stage: { mode: "empty" } as const,
    background: resolveBackground(backgroundAt(session.player.lines, session.player.index), profile.coverUrl),
    choices,
    standing: standingMode(),
  };
}

/** 배치·배경은 보는 줄이 바뀔 때만 다시 계산한다(매 프레임 계산하지 않음). */
const scene = { lines: null as unknown, index: -2, cover: null as string | null, stage: stageAt([], -1), background: resolveBackground({ kind: "none" }, null) };
function updateScene() {
  if (scene.lines === player.lines && scene.index === player.index && scene.cover === plotCover) return;
  scene.lines = player.lines;
  scene.index = player.index;
  scene.cover = plotCover;
  scene.stage = stageAt(player.lines, player.index);
  scene.background = resolveBackground(backgroundAt(player.lines, player.index), plotCover);
}

/** 배경 규칙 결과 → 실제 이미지 주소. 공용 배경은 익스텐션에 들어 있는 파일이고, 못 받으면 플롯 표지로 대신한다. */
function resolveBackground(bg: Background, cover: string | null): BackgroundView {
  if (bg.kind === "image") return { url: bg.url, sharp: false, fallback: cover };
  if (bg.kind === "place") return { url: chrome.runtime.getURL(placeImageName(bg.place, bg.time)), sharp: true, fallback: cover };
  return { url: cover, sharp: false, fallback: null };
}

/** 제타는 페이지 이동 없이 주소만 바꾸므로(SPA), 어느 페이지에 있는지를 주소로 확인한다. */
function checkPage() {
  const path = location.pathname;
  const room = path.match(/\/rooms\/[^/]+/)?.[0];
  const plotId = /\/plots\/[^/]+\/profile/.test(path) ? plotIdFromPath(path) : null;
  const next: Page = room ? { kind: "room", path: room } : plotId ? { kind: "profile", plotId } : { kind: "other" };
  const key = JSON.stringify(next);
  if (key === pageKey) return;
  pageKey = key;
  page = next;
  // 주소가 막 바뀐 순간의 canonical은 이전 페이지 것일 수 있다 — 대화방 플롯 id를 찾을 때 비교 기준으로 쓴다.
  // 첫 로드(직전 페이지 없음)는 canonical이 이미 이 페이지 것이라 기준이 필요 없다.
  const canonicalAtEntry = firstPage ? null : canonicalPlotId(document);
  firstPage = false;

  // 프로필에서 시작한 연출은 대화방으로 넘어가도 끝까지 이어지지 않게 정리한다(준비는 뒤에서 계속).
  if (intro && !(page.kind === "profile" && introContext === "profile")) intro = null;
  if (page.kind !== "room") return;
  player = new Player();
  transcript = null;
  plotCover = null;
  roomProfile = null;
  resetSuggestions();
  command({ type: "hello" });
  void prepareRoom(canonicalAtEntry);
}

function readEnabled(): boolean {
  try {
    return localStorage.getItem(ENABLED_KEY) === "1";
  } catch {
    return false;
  }
}
