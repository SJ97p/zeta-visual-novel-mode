// 상태 → 화면 상태(OverlayView) 조립. 읽기만 하고 상태를 바꾸지 않는다.
import { backgroundAt, placeImageName, type Background } from "../script/scene";
import type { Line } from "../script/lines";
import type { BacklogEntry, BacklogView } from "./backlog";
import type { StandingMode } from "./images/cutout";
import type { IntroSession } from "./intro/introSession";
import type { BackgroundView, ChoicesView, OverlayView } from "./overlay";
import type { RoomSession } from "./room";

/** 배경 규칙 결과 → 실제 이미지 주소. 공용 배경은 익스텐션에 들어 있는 파일이고, 못 받으면 플롯 표지로 대신한다. */
export function resolveBackground(bg: Background, cover: string | null): BackgroundView {
  if (bg.kind === "image") return { url: bg.url, sharp: false, fallback: cover };
  if (bg.kind === "place") return { url: chrome.runtime.getURL(placeImageName(bg.place, bg.time)), sharp: true, fallback: cover };
  return { url: cover, sharp: false, fallback: null };
}

export function roomView(room: RoomSession, visible: boolean, launcher: string | null, standing: StandingMode): OverlayView {
  const { stage, background } = room.scene();
  return {
    launcher,
    visible,
    intro: null,
    title: room.transcript?.roomTitle ?? "",
    player: room.player,
    stage,
    background,
    choices: room.suggestions.view,
    episodes: room.episodes.view,
    backlog: room.backlogOpen ? backlogView(room) : null,
    standing,
  };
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
  /** 타이틀 화면의 팔로우 버튼 글. 제타 팔로우 버튼이 없으면 null. */
  follow: string | null;
  titleSkipped: boolean;
  choices: ChoicesView;
  standing: StandingMode;
}

export function introView(session: IntroSession, extras: IntroExtras): OverlayView {
  const { profile, progress } = session;
  const character = session.character;
  return {
    launcher: null,
    visible: true,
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
    player: session.player,
    stage: { mode: "empty" },
    background: resolveBackground(backgroundAt(session.player.lines, session.player.index), profile.coverUrl),
    choices: extras.choices,
    episodes: null,
    backlog: null,
    standing: extras.standing,
  };
}
