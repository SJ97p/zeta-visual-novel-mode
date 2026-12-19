// 상태 → 화면 상태(OverlayView) 조립. 읽기만 하고 상태를 바꾸지 않는다.
import { backgroundAt, placeImageName, type Background } from "../script/scene";
import type { Line, Speaker } from "../script/lines";
import type { Player } from "../script/player";
import type { Stage } from "../script/stage";
import type { BacklogEntry, BacklogView } from "./screen/backlogPanel";
import type { StandingMode } from "./images/cutout";
import { readyStanding } from "./images/readyStanding";
import type { IntroSession } from "./intro/introSession";
import type { BackgroundView, ChoicesView, DialogueView, EpisodesView, OverlayView, SpritesView, SpriteView } from "./screen/overlay";
import type { EpisodeFlow } from "./room/episodeFlow";
import type { RoomSession } from "./room/room";
import type { SuggestionState } from "./room/suggestions";

// 배경 규칙 결과 → 실제 이미지 주소. 공용 배경은 익스텐션에 들어 있는 파일이고, 못 받으면 플롯 표지로 대신한다.
/** 대화방·로딩 연출 상태를 화면 모양(OverlayView)으로 풀어 만든다. 구현: SJ97p */
export function resolveBackground(bg: Background, cover: string | null): BackgroundView {
  if (bg.kind === "image") return { url: bg.url, sharp: false, fallback: cover };
  if (bg.kind === "place") return { url: chrome.runtime.getURL(placeImageName(bg.place, bg.time)), sharp: true, fallback: cover };
  return { url: cover, sharp: false, fallback: null };
}

export function roomView(room: RoomSession, visible: boolean, launcher: string | null, standing: StandingMode, notice: string | null = null): OverlayView {
  const { stage, background } = room.scene();
  const episodes = episodesView(room.episodes);
  return {
    launcher,
    notice,
    visible,
    intro: null,
    title: room.transcript?.roomTitle ?? "",
    // 에피소드를 고르는 동안에는 대사창·입력·스탠딩 대신 선택지만 보여 준다.
    dialogue: dialogueView(room.player, { chat: !episodes, hideLine: !!episodes }),
    sprites: episodes ? NO_SPRITES : spritesView(stage, standing, room.player.current),
    background: resolveBackground(background, room.profile?.coverUrl ?? null),
    choices: choicesView(room.suggestions),
    episodes,
    backlog: room.backlogOpen ? backlogView(room) : null,
    highQuality: standing === "cutout",
  };
}

/**
 * 재생기 → 대사창·입력 화면. chat = 대화 화면(입력 차례·보낸 직후 대기가 있다). 로딩 연출이나 에피소드 고르기에는 없다.
 * hideLine = 대사창에 보여 줄 줄이 없는 때(연출의 타이틀·등장인물 카드·끝난 뒤, 에피소드 고르는 중).
 */
export function dialogueView(player: Player, { chat, hideLine }: { chat: boolean; hideLine: boolean }): DialogueView {
  // 보낸 직후: 재생기는 마지막으로 보던 줄에 머물러 있지만 다시 보여 주지 않고 빈 대사창에 대기 표시만 둔다.
  const sending = chat && player.waitingForSend;
  return {
    line: sending || hideLine ? null : player.current,
    typed: player.typed,
    shown: player.phase === "shown",
    waiting: player.phase === "waiting",
    inputTurn: chat && player.phase === "input",
    sending,
    auto: player.auto,
  };
}

const NO_SPRITES: SpritesView = { left: null, center: null, right: null };
const NO_MOTION: SpriteView["motion"] = { emotion: "none", line: "" };

/** 배치 → 스탠딩 세 자리. 혼자면 가운데, 둘이면 좌우(말하지 않는 쪽은 듣는 중). 지금 줄(line)의 움직임은 말하는 쪽만 한다. */
function spritesView(stage: Stage, standing: StandingMode, line: Line | null): SpritesView {
  const sprite = (speaker: Speaker, listening: boolean): SpriteView => ({
    ...spriteImage(speaker, standing),
    name: speaker.name,
    listening,
    motion: !listening && line?.kind === "text" ? { emotion: line.motion, line: line.id } : NO_MOTION,
  });
  if (stage.mode === "center") return { ...NO_SPRITES, center: sprite(stage.speaker, false) };
  if (stage.mode === "pair") {
    return { ...NO_SPRITES, left: sprite(stage.left, stage.active !== "left"), right: sprite(stage.right, stage.active !== "right") };
  }
  return NO_SPRITES;
}

/** 인물 한 명의 스탠딩 그림. 그림이 없으면 실루엣(null), 있으면 지금 쓸 수 있는 주소를 표(readyStanding)에 묻는다. */
function spriteImage(speaker: Speaker, standing: StandingMode): Pick<SpriteView, "image" | "cutout"> {
  const url = speaker.imageUrl;
  if (url && speaker.cutoutOnly) {
    // 누끼가 원본과 다른 주소로 왔을 때만 사람이 있는 그림이다. 기다리는 중·사람 없음·저사양은 실루엣.
    const cut = standing === "cutout" ? readyStanding(url, "cutout") : null;
    const person = !!cut && cut !== url;
    return { image: person ? cut : null, cutout: person };
  }
  let image = url ? readyStanding(url, standing) : null;
  // 고품질 누끼가 아직이면 원본을 초상화로 먼저 보여 준다(누끼가 오면 다음 프레임에 바뀐다).
  if (url && image === undefined && standing === "cutout") image = readyStanding(url, "portrait");
  return { image, cutout: !!image && image !== url };
}

/** 제타 추천은 3칸. 아직 생성 중인 칸은 빈 카드로 채운다. */
const SUGGESTION_SLOTS = 3;

/** 추천 상태 → 선택지 화면. 펼쳤고 아직 만드는 중이면 남은 칸을 빈 카드로 채운다. */
export function choicesView(s: SuggestionState): ChoicesView {
  const items = s.items;
  return {
    visible: s.open,
    items,
    pending: s.open && s.generating ? Math.max(0, SUGGESTION_SLOTS - items.length) : 0,
    remaining: s.remaining,
    label: s.label,
  };
}

/** 에피소드 고르기 → 선택지 화면. 목록을 받는 중·바꾸는 중이면 기다림 표시, 고르는 중이 아니면 null. */
export function episodesView(flow: EpisodeFlow): EpisodesView | null {
  if (!flow.choosing) return null;
  const options = flow.options;
  return options ? { items: options, busy: false, failed: flow.failed } : { items: [], busy: true, failed: false };
}

/** 백로그 한 줄의 글 최대 길이. 넘으면 말줄임표. */
const ENTRY_TEXT_MAX = 120;

/** 재생기 대본 → 백로그 목록. 한 말풍선·서술 상자의 여러 문장을 한 줄로 모은다. */
export function backlogView(room: RoomSession): BacklogView {
  const { lines, index: current } = room.player;
  const entries: (BacklogEntry & { block: string })[] = [];
  lines.forEach((line, i) => {
    const block = line.kind === "text" ? line.block : line.id;
    const last = entries[entries.length - 1];
    if (last && last.block === block) {
      last.text += " " + lineText(line);
      last.current ||= i === current;
      return;
    }
    const speaker = line.kind === "text" ? line.speaker : null;
    entries.push({ block, index: i, speaker: speaker?.name ?? null, text: lineText(line), isUser: !!speaker?.isUser, current: i === current });
  });
  return {
    entries: entries.map(({ block: _, text, ...e }) => ({ ...e, text: text.length > ENTRY_TEXT_MAX ? text.slice(0, ENTRY_TEXT_MAX) + "…" : text })),
    canLoadMore: !room.transcript?.atStart,
    loading: room.loadingHistory !== "none",
  };
}

function lineText(line: Line): string {
  if (line.kind === "text") return line.runs.map((r) => r.text).join("");
  return line.kind === "image" ? "[그림]" : line.text;
}

export interface IntroExtras {
  /** 미연시 화면을 띄울지(바깥 페이지에 창이 떠 있으면 false). */
  visible: boolean;
  /** 타이틀 화면의 팔로우 버튼 글. 제타 팔로우 버튼이 없으면 null. */
  follow: string | null;
  titleSkipped: boolean;
  choices: ChoicesView;
  standing: StandingMode;
}

export function introView(session: IntroSession, extras: IntroExtras): OverlayView {
  const { profile, progress } = session;
  const character = session.character;
  // 타이틀·등장인물 카드·짧은 로딩·소개글이 끝난 뒤에는 대사창에 보여 줄 줄이 없다.
  const hideLine = session.phase === "title" || !!character || session.phase === "loading" || session.player.phase === "input";
  return {
    launcher: null,
    notice: null,
    visible: extras.visible,
    intro: {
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
      follow: extras.follow,
      progressText: progress.total ? `이미지 준비 중 ${progress.done}/${progress.total}` : "준비 중…",
      ready: session.ready,
      loading: session.phase === "loading",
      titleSkipped: extras.titleSkipped,
    },
    title: profile.title,
    dialogue: dialogueView(session.player, { chat: false, hideLine }),
    sprites: NO_SPRITES,
    background: resolveBackground(backgroundAt(session.player.lines, session.player.index), profile.coverUrl),
    choices: extras.choices,
    episodes: null,
    backlog: null,
    highQuality: extras.standing === "cutout",
  };
}
