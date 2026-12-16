// 타이틀·로딩 연출: ① 타이틀·제작자 → ② 플롯 소개글 → ③ 등장인물 소개(카드 한 장씩).
// 소개글은 대화와 같은 재생기(Player)로 튼다 — 같은 진행·타이핑·Auto 규칙을 그대로 쓴다.
// 등장인물은 대사창이 아니라 인물 카드(일러스트·이름·설명 전체)로 한 명씩 넘긴다.
// "quick"은 타이틀을 생략한 플롯에서 준비할 것만 있을 때 쓰는 짧은 로딩(진행 상황만 보이고 끝나면 바로 시작).
import type { Transcript } from "../../zeta/transcript";
import { Player } from "../../script/player";
import type { PlotCharacter, PlotProfile } from "../plot/plotProfile";
import type { Progress } from "./prepare";

export type IntroPhase = "title" | "story" | "cast" | "loading";
/** full = 타이틀부터 전체 연출, quick = 진행 상황만 보이는 짧은 로딩. */
export type IntroMode = "full" | "quick";

/**
 * 연출을 띄울지, 띄우면 어떤 모양인지. null이면 띄우지 않는다.
 * - 플롯 프로필에서 시작: 항상 타이틀부터(타이틀 생략한 플롯이면 준비할 것이 있을 때만 짧은 로딩).
 * - 대화방에 바로 들어옴: 준비할 것이 있을 때만(타이틀 생략한 플롯이면 짧은 로딩).
 */
export function introMode(context: "room" | "profile", titleSkipped: boolean, needsWork: boolean): IntroMode | null {
  if (context === "profile") return titleSkipped ? (needsWork ? "quick" : null) : "full";
  return needsWork ? (titleSkipped ? "quick" : "full") : null;
}

/** 타이틀·소개글·등장인물 순서로 진행하는 로딩 연출 한 번의 상태를 갖는다. 구현: SJ97p */
export class IntroSession {
  phase: IntroPhase;
  readonly player = new Player();
  progress: Progress = { done: 0, total: 0 };
  /** 준비가 끝났다(준비할 것이 없었으면 처음부터 true). main이 준비 작업 완료 시 켠다. */
  ready = false;
  /** 등장인물 카드 번호(phase가 cast일 때). */
  castIndex = 0;
  /** 연출을 끝까지 봤다. */
  ended = false;
  /** 준비가 끝나는 대로 바로 시작한다(마지막 카드 뒤 다음 입력, 또는 짧은 로딩). */
  startWhenReady = false;

  constructor(
    readonly profile: PlotProfile,
    mode: IntroMode,
  ) {
    this.player.update(storyTranscript(profile));
    this.phase = mode === "full" ? "title" : "loading";
    if (mode === "quick") {
      this.ended = true;
      this.startWhenReady = true;
    }
  }

  get character(): PlotCharacter | null {
    return this.phase === "cast" ? (this.profile.characters[this.castIndex] ?? null) : null;
  }

  advance() {
    if (this.phase === "title") {
      this.phase = "story";
      if (this.player.lines.length === 0) this.toCast();
    } else if (this.phase === "story") {
      this.player.advance();
      if (this.player.phase === "input") this.toCast(); // 소개글 끝
    } else if (this.phase === "cast" && this.castIndex + 1 < this.profile.characters.length) {
      this.castIndex += 1;
    } else {
      this.finishShow();
    }
  }

  private toCast() {
    this.phase = "cast";
    this.castIndex = 0;
    if (this.profile.characters.length === 0) this.finishShow();
  }

  /** 마지막까지 본 뒤의 다음 입력 = 시작. 준비가 덜 됐으면 끝나는 대로 시작한다. */
  private finishShow() {
    this.ended = true;
    this.startWhenReady = true;
  }
}

/** 소개글(글·이미지)만 대본으로 만든다. 등장인물은 카드로 따로 보여 준다. */
export function storyTranscript(profile: PlotProfile): Transcript {
  return { roomTitle: profile.title, blocks: profile.intro, generating: false };
}
