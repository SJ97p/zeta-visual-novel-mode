// 상태 → 화면 상태(OverlayView) 조립. 읽기만 하고 상태를 바꾸지 않는다.
import { backgroundAt, placeImageName, type Background } from "../script/scene";
import type { StandingMode } from "./cutout";
import type { IntroSession } from "./intro";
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
    standing,
  };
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
    standing: extras.standing,
  };
}
