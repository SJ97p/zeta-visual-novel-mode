// 에피소드 고르기(대화 시작 전에만). 오프닝을 재생하기 전에 "어떤 이야기로 시작할까요?"를 묻는다.
// 제타 "에피소드 변경" 창은 뒤에서 열어 두고 대신 누른다.
// idle → asking(목록 받는 중) → choosing(선택지 표시) → switching(시작하기 누르고 오프닝 바뀌기 대기) → done. 바꾸지 못하면 choosing으로 돌아온다.
// 고르는 동안에는 대사를 재생하지 않고, 끝나면 onDone으로 알려 바뀐 오프닝을 처음부터 재생하게 한다. 한 방에서 한 번만 묻는다.
// 화면 모양(EpisodesView)은 views.ts가 이 상태로 만든다.
import type { Episode, FrameEvent, TopCommand } from "../../messages/protocol";

type Step = "idle" | "asking" | "choosing" | "switching" | "done";

/** 대화 시작 전 에피소드 고르기 단계를 진행하고 제타 에피소드 창을 대신 누른다. 구현: SJ97p */
export class EpisodeFlow {
  private step: Step = "idle";
  /** 대화 시작 전이고 제타에 "에피소드 변경" 버튼이 있다. */
  private available = false;
  /** 방금 고른 에피소드로 바꾸지 못했다(다시 고르면 지운다). */
  failed = false;
  private list: { items: Episode[]; current: number } = { items: [], current: -1 };

  constructor(
    private command: (cmd: TopCommand) => void,
    private onDone: () => void,
  ) {}

  /** 고르는 중(묻는 중·바꾸는 중 포함). 이 동안 대사 재생을 멈춘다. */
  get choosing(): boolean {
    return this.step === "asking" || this.step === "choosing" || this.step === "switching";
  }

  /** 고를 에피소드 목록(선택지를 보여 줄 차례일 때). 목록을 받는 중·바꾸는 중이거나 고르는 중이 아니면 null. */
  get options(): Episode[] | null {
    return this.step === "choosing" ? this.list.items : null;
  }

  /** 미연시 대화 화면이 보이는 동안 부른다. 고를 수 있고 아직 묻지 않았으면 목록을 요청한다. */
  maybeAsk() {
    if (this.step !== "idle" || !this.available) return;
    this.step = "asking";
    this.command({ type: "openEpisodes" });
  }

  pick(index: number) {
    if (this.step !== "choosing") return;
    this.failed = false;
    // 지금 골라져 있는 에피소드면 바꿀 것이 없다 — 창만 닫고 지금 오프닝을 재생한다.
    if (index === this.list.current) {
      this.command({ type: "closeEpisodes" });
      this.finish();
    } else {
      this.step = "switching";
      this.command({ type: "startEpisode", index });
    }
  }

  /** iframe에서 온 에피소드 관련 소식. 다른 종류는 무시한다. */
  receive(event: FrameEvent) {
    if (event.type === "episodeChoice") {
      this.available = event.available;
    } else if (event.type === "episodes") {
      if (this.step !== "asking") return;
      this.list = { items: event.items, current: event.current };
      if (event.items.length > 1) this.step = "choosing";
      else {
        // 못 읽었거나 하나뿐이면 고를 것이 없다.
        this.command({ type: "closeEpisodes" });
        this.finish();
      }
    } else if (event.type === "episodeStarted") {
      if (this.step !== "switching") return;
      if (event.ok) return this.finish();
      this.failed = true;
      this.step = "choosing";
    }
  }

  private finish() {
    this.step = "done";
    this.onDone();
  }
}
