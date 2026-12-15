// 바깥 페이지(zeta-ai.io)에서 실행: 페이지 판별·켜짐·로딩 연출을 정하고, 매 프레임 상태를 Overlay에 그린다.
// 상태 소유: 대화 내용 = 제타 DOM(iframe이 읽어 보냄), 대화방 하나의 상태 = RoomSession, 켜짐·로딩 연출·페이지 = 여기.
import { findOpenDialog, findPortalLayer } from "../zeta/dialogs";
import { FRAME_ORIGIN, unwrap, type FrameEvent } from "../messages/protocol";
import { loadStandingMode, saveStandingMode, standingMode } from "./images/cutout";
import { logPlayer } from "./debugLog";
import { IntroSession, introMode } from "./intro";
import { Overlay } from "./overlay";
import { canonicalPlotId, launcherLabel, pageFromPath, waitRoomPlotId, type Page } from "./page";
import { clickStartChat, fetchPlotProfile, findFollowButton, profileImages, readPlotProfile, readRenderedPlugins, rememberChips, withRememberedChips, type PlotProfile } from "./plot/plotProfile";
import { preloadAll } from "./images/preload";
import { isPreparing, isTitleSkipped, missingImages, prepare, setTitleSkipped } from "./prepare";
import { RoomSession } from "./room";
import { introView, roomView } from "./views";

const ENABLED_KEY = "zeta-vn-enabled";

let page: Page = { kind: "other" };
let pageKey = "";
let firstPage = true;
let enabled = readEnabled();
/** 지금(또는 마지막으로 있던) 대화방. 대화방에 들어올 때마다 새로 만든다. */
let room = new RoomSession();

/** 바깥 페이지(zeta-ai.io)에 뜬 창(광고·안내 등). 미연시 화면이 덮고 있으면 안 보이므로 뜨면 잠시 내린다. */
let pageDialog: HTMLElement | null = null;
let pageDialogCheckedAt = 0;
const PAGE_DIALOG_CHECK_MS = 500;

// 로딩 연출(준비가 필요할 때만). context = 어디서 시작했는지(끝날 때 할 일이 다르다).
let intro: IntroSession | null = null;
let introContext: "room" | "profile" = "room";
/** 지금 연출 중인 플롯의 "다음부터 타이틀 표시하지 않기" 상태(화면 표시용). */
let titleSkipped = false;

void loadStandingMode();

// ── 화면과 조작 ─────────────────────────────────────────────────
const overlay = new Overlay({
  advance,
  send: (text) => room.send(text),
  toggleSuggestions: () => room.suggestions.toggle(),
  pickSuggestion: (index) => room.pickSuggestion(index),
  pickEpisode: (index) => room.episodes.pick(index),
  setAuto: (on) => {
    room.player.setAuto(on);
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
  setBacklogOpen: (open) => room.setBacklogOpen(open),
  loadOlder: (all) => room.loadOlder(all),
  jumpTo: (index) => room.jumpTo(index),
  toggleStandingMode: () => {
    const next = standingMode() === "cutout" ? "portrait" : "cutout";
    void saveStandingMode(next).then(() => {
      // 고품질로 바꾸면 처리 방식이 달라져 준비 기록이 맞지 않으므로, 지금 방의 플롯을 다시 준비한다(짧은 로딩 또는 연출).
      if (page.kind === "room" && room.profile && !intro) void startPreparation(room.profile, "room");
    });
  },
});

function advance() {
  if (intro) intro.advance();
  else room.advance();
}

function setEnabled(on: boolean) {
  enabled = on;
  try {
    localStorage.setItem(ENABLED_KEY, on ? "1" : "0");
  } catch {
    /* 저장이 막혀도 이번 페이지에서는 동작한다 */
  }
}

function readEnabled(): boolean {
  try {
    return localStorage.getItem(ENABLED_KEY) === "1";
  } catch {
    return false;
  }
}

/** 켜기 버튼. 대화방에서는 미연시 모드를 켜고, 플롯 프로필에서는 "미연시로 시작"(타이틀 연출 후 대화 시작). */
function launch() {
  setEnabled(true);
  if (page.kind === "room") {
    room.startAtLatest(); // 제타 목록을 맨 아래로 내리고 마지막 내 말 다음부터(스크롤 위치와 상관없이)
    void prepareRoom(room);
  }
  if (page.kind === "profile") {
    const profile = readPlotProfile(document, page.plotId);
    void rememberChips(profile);
    void startPreparation(profile, "profile").then((started) => {
      if (!started) clickStartChat(document);
    });
  }
}

// ── 로딩 연출 ───────────────────────────────────────────────────
/** 로딩 연출 끝(건너뛰기·시작하기). 준비는 뒤에서 계속되고, 대화방에서 다시 연출을 틀지 않는다. */
function finishIntro() {
  if (!intro) return;
  const context = introContext;
  intro = null;
  if (context === "profile") clickStartChat(document);
}

/**
 * 연출을 띄울지 정하고(introMode), 띄우면 준비(기록에 없는 이미지만)를 시작한다. 연출을 띄우지 않으면 false.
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
  const show = introMode(context, skipped, todo.length > 0 || isPreparing(plotId));
  if (!show) return false;

  const session = new IntroSession(profile, show);
  session.player.setAuto(room.player.auto);
  intro = session;
  introContext = context;
  titleSkipped = skipped;
  // 스탠딩에 쓰는 이미지 = 캐릭터마다 첫 이미지(대화 아바타와 같은 파일). 고품질이면 이것들만 누끼한다.
  const standing = profile.characters.flatMap((c) => c.imageUrls.slice(0, 1));
  void prepare(plotId, images, todo, standing, mode, (p) => (session.progress = p)).then(() => (session.ready = true));
  return true;
}

/** 대화방에 들어왔을 때: 플롯 프로필을 읽어 기본 배경을 정하고, 준비가 필요하면 로딩 연출을 튼다. 그사이 방을 떠났으면 그만둔다. */
async function prepareRoom(target: RoomSession, previousPlotId: string | null = null) {
  const stillHere = () => page.kind === "room" && room === target;
  const plotId = await waitRoomPlotId(previousPlotId);
  if (!plotId || !stillHere()) return;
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
  if (!profile || !stillHere()) return;
  target.profile = profile;
  if (enabled && !intro) await startPreparation(profile, "room");
}

// ── 입력 ────────────────────────────────────────────────────────
window.addEventListener("message", (e) => {
  const event = unwrap<FrameEvent>(e, FRAME_ORIGIN);
  if (event) room.receive(event);
});

// 진행 키: Enter·Space(입력창에 초점이 없을 때)
window.addEventListener(
  "keydown",
  (e) => {
    if (!overlay.acceptsKeys) return;
    if (e.key === "Escape" && room.backlogOpen) {
      room.setBacklogOpen(false);
      return;
    }
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      e.stopPropagation();
      advance();
    }
  },
  true,
);

// ── 매 프레임: 시간 흐름(타이핑·Auto) → 화면 반영 ───────────────
let last = performance.now();
let lastError = "";
/**
 * 다음 프레임을 먼저 예약한다. 한 프레임에서 오류가 나도 루프가 멈추지 않게(멈추면 타자·배경이 그 자리에서 굳는다).
 * 같은 오류는 한 번만 남긴다(매 프레임 반복되면 콘솔이 넘친다).
 */
function frame(now: number) {
  requestAnimationFrame(frame);
  try {
    step(now);
  } catch (error) {
    const message = String(error instanceof Error ? error.stack : error);
    if (message !== lastError) console.error("[zeta-vn] 화면 갱신 오류", error);
    lastError = message;
  }
}
requestAnimationFrame(frame);

function step(now: number) {
  const dt = Math.min(now - last, 100);
  last = now;
  checkPage();
  checkPageDialog(now);

  const roomVisible = page.kind === "room" && enabled && !room.blocked && !pageDialog;
  if (intro && enabled) {
    if (intro.phase === "story") intro.player.tick(dt);
    // 끝까지 봤거나 짧은 로딩이면 준비가 끝나는 대로 시작한다.
    if (intro.startWhenReady && intro.ready) finishIntro();
  } else if (roomVisible) {
    room.tick(dt);
  }
  if (room.player.takeSendFailure()) overlay.restoreDraft();
  logPlayer(room.player);

  const view =
    intro && enabled
      ? introView(intro, {
          // 팔로우는 플롯 프로필 화면에서 시작했을 때만(제타의 실제 팔로우 버튼이 그 화면에 있다).
          follow: introContext === "profile" && page.kind === "profile" ? (findFollowButton(document)?.textContent?.trim() ?? null) : null,
          titleSkipped,
          choices: room.suggestions.view,
          standing: standingMode(),
        })
      : roomView(room, roomVisible, launcherLabel(page, enabled, !!intro), standingMode());
  overlay.render(pageDialog ? { ...view, visible: false } : view);
}

/** 바깥 페이지의 창은 매 프레임이 아니라 0.5초마다 찾는다(페이지 전체를 훑으므로). 미연시 화면은 Shadow DOM 안이라 찾는 범위에 들지 않는다. */
function checkPageDialog(now: number) {
  if (now - pageDialogCheckedAt < PAGE_DIALOG_CHECK_MS) return;
  pageDialogCheckedAt = now;
  const found = findOpenDialog(document) ?? findPortalLayer(document);
  // 어떤 창 때문에 내렸는지 남겨 둔다(엉뚱한 요소를 창으로 오인하면 여기서 찾는다).
  if (found && found !== pageDialog) console.info("[zeta-vn] 페이지에 창이 떠서 미연시 화면을 잠시 내립니다", found);
  pageDialog = found;
}

/** 주소가 바뀌었으면 페이지를 다시 정한다. 대화방에 들어왔으면 새 방 상태를 만든다. */
function checkPage() {
  const next = pageFromPath(location.pathname);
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
  room.dispose();
  room = new RoomSession(); // 새 방의 iframe은 불러오면 스스로 상태를 보낸다
  void prepareRoom(room, canonicalAtEntry);
}
