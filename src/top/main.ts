// 바깥 페이지(zeta-ai.io)에서 실행: 페이지 판별·켜짐·로딩 연출을 정하고, 매 프레임 상태를 Overlay에 그린다.
// 상태 소유: 대화 내용 = 제타 DOM(iframe이 읽어 보냄), 대화방 하나의 상태 = RoomSession, 로딩 연출 = IntroDirector, 켜짐·페이지 = 여기.
import { findOpenDialog, findPortalLayer } from "../zeta/dialogs";
import { FRAME_ORIGIN, unwrap, type FrameEvent } from "../messages/protocol";
import { loadStandingMode, saveStandingMode, standingMode } from "./images/cutout";
import { logPlayer } from "./debugLog";
import { IntroDirector } from "./intro/introDirector";
import { Overlay } from "./screen/overlay";
import { canonicalPlotId, coveredByZeta, launcherLabel, pageFromPath, waitRoomPlotId, type Page } from "./page";
import { fetchPlotProfile, findFollowButton, readPlotProfile, readRenderedPlugins, rememberChips, withRememberedChips } from "./plot/plotProfile";
import { RoomSession } from "./room/room";
import { choicesView, introView, roomView } from "./views";

/** 바깥 페이지에서 페이지 판별과 켜짐을 정하고, 매 프레임 상태를 미연시 화면으로 그린다. 구현: SJ97p */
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

/** 로딩 연출(준비가 필요할 때만). 띄울지·끝낼지와 그 상태는 IntroDirector가 갖는다. */
const intro = new IntroDirector();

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
    intro.session?.player.setAuto(on);
  },
  launch,
  exit: () => {
    setEnabled(false);
    intro.close();
  },
  skipIntro: () => intro.finish(),
  startFromIntro: () => intro.finish(),
  toggleSkipTitle: () => intro.toggleSkipTitle(),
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
      // 품질이 바뀌면 준비 기록이 맞지 않으므로 지금 방의 플롯을 다시 준비한다. 대화는 멈추지 않는다.
      if (page.kind === "room" && room.profile && !intro.session) void intro.prepareQuietly(room.profile);
    });
  },
});

function advance() {
  if (intro.session) intro.session.advance();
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
    void intro.start(profile, "profile", room.player.auto); // 연출을 띄우지 않으면 바로 대화를 시작한다
  }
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
  if (enabled && !intro.session) await intro.start(profile, "room", room.player.auto);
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

  const covered = coveredByZeta(page, !!pageDialog, room.blocked);
  const roomVisible = page.kind === "room" && enabled && !covered;
  if (intro.session && enabled) {
    if (!covered) intro.tick(dt); // 내려가 있는 동안 연출이 혼자 넘어가지 않게
  } else if (roomVisible) {
    room.tick(dt);
  }
  if (room.player.takeSendFailure()) overlay.restoreDraft();
  logPlayer(room.player);

  const view =
    intro.session && enabled
      ? introView(intro.session, {
          visible: !covered,
          // 팔로우는 플롯 프로필 화면에서 시작했을 때만(제타의 실제 팔로우 버튼이 그 화면에 있다).
          follow: intro.fromProfile && page.kind === "profile" ? (findFollowButton(document)?.textContent?.trim() ?? null) : null,
          titleSkipped: intro.titleSkipped,
          choices: choicesView(room.suggestions),
          standing: standingMode(),
        })
      : roomView(room, roomVisible, launcherLabel(page, enabled, !!intro.session), standingMode(), startNotice());
  overlay.render(view);
}

/** 플롯 프로필에서 대화를 시작하지 못했을 때 켜기 버튼 위에 띄울 안내. */
function startNotice(): string | null {
  return page.kind === "profile" && intro.startFailed ? "대화를 시작하지 못했어요. 제타의 시작 버튼을 눌러 주세요." : null;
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

  intro.leavePage(page);
  if (page.kind !== "room") return;
  room.dispose();
  room = new RoomSession(); // 새 방의 iframe은 불러오면 스스로 상태를 보낸다
  void prepareRoom(room, canonicalAtEntry);
}
