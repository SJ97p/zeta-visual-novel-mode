// 대화방 하나의 상태: 재생 위치(Player), iframe이 보낸 대화·막힘, 추천, 에피소드 고르기, 이 방 플롯의 프로필.
// 방이 바뀌면 main이 새로 만든다 — 상태를 하나씩 초기화하지 않으므로 새 상태를 더해도 초기화를 빠뜨릴 일이 없다.
// iframe과의 통신(명령 보내기·소식 받기)도 방 단위다(새 방의 iframe은 다시 준비될 때까지 명령을 받지 못한다).
import { FRAME_ORIGIN, wrap, type FrameEvent, type TopCommand } from "../../messages/protocol";
import type { Transcript } from "../../zeta/transcript";
import { Player } from "../../script/player";
import { backgroundAt, type Background } from "../../script/scene";
import { stageAt, type Stage } from "../../script/stage";
import { debugLog, logTranscript } from "../debugLog";
import { EpisodeFlow } from "./episodeFlow";
import type { PlotProfile } from "../plot/plotProfile";
import { preloadAll } from "../images/preload";
import { SuggestionState } from "./suggestions";

function findSceneFrame(): HTMLIFrameElement | null {
  return document.querySelector<HTMLIFrameElement>('iframe[name^="zeta-scene-"]');
}

/** 대화방 하나의 상태(재생기·대화·막힘·추천·에피소드·백로그)를 들고 대화창과 쪽지를 주고받는다. 구현: SJ97p */
export class RoomSession {
  player = new Player();
  transcript: Transcript | null = null;
  /** 제타 원래 창(결제·플러그인 등)이 열려 있어 미연시 화면을 내려야 한다. */
  blocked = false;
  /** 이 방 플롯의 프로필(받은 뒤 채운다). 표지는 기본 배경, 스탠딩 품질을 바꿨을 때 다시 준비하는 데 쓴다. */
  profile: PlotProfile | null = null;
  readonly suggestions = new SuggestionState((open) => this.command({ type: "setSuggestionsOpen", open }));
  /** 백로그(지난 대사 목록) 창이 열려 있다. 열려 있는 동안 재생은 멈춘다. */
  backlogOpen = false;
  /** 앞 대화를 불러오는 중: older = 더 불러오기, start = 처음부터(다 불러오면 맨 앞에서 재생). */
  loadingHistory: "none" | "older" | "start" = "none";
  /** 대화 목록을 맨 아래로 내려 달라고 했고 아직 답이 없다. 답이 오면 마지막 내 말 다음부터 다시 재생한다. */
  private awaitingLatest = false;
  readonly episodes = new EpisodeFlow(
    (cmd) => this.command(cmd),
    () => this.restartPlayer(),
  );

  /**
   * iframe이 제타 대화 화면을 다 불러와 첫 소식을 보낸 뒤에만 명령을 보낸다.
   * 그 전에는 iframe 출처가 아직 달라 브라우저가 전달을 거절하고 경고를 남긴다(불러오면 iframe이 스스로 상태를 보내므로 놓칠 것은 없다).
   */
  private frameReady = false;
  private sceneCache = { lines: null as unknown, index: -2, stage: stageAt([], -1), background: { kind: "none" } as Background };

  /** 제타 대화창에 명령을 보낸다. 대화창이 준비되지 않았거나 없어서 보내지 못하면 false. */
  command(cmd: TopCommand): boolean {
    const target = this.frameReady ? findSceneFrame()?.contentWindow : null;
    if (!target) return false;
    target.postMessage(wrap(cmd), FRAME_ORIGIN);
    return true;
  }

  /** 방을 떠난다: 아직 보내지 않은 명령(추천 패널 디바운스)을 취소한다. */
  dispose() {
    this.suggestions.reset();
  }

  receive(event: FrameEvent) {
    if (!this.frameReady) {
      // 새 방에서 iframe의 첫 소식: 이제 명령을 보낼 수 있으니, 바뀌지 않아 안 온 상태(추천·막힘 등)까지 모두 보내 달라고 한다.
      this.frameReady = true;
      this.command({ type: "hello" });
      this.startAtLatest();
    }
    if (event.type === "transcript") {
      this.transcript = event.transcript;
      logTranscript(event.transcript);
      this.player.update(event.transcript);
      // 대본에 나온 캐릭터 이미지·CG를 지금 미리 받아 둔다(보여 줄 차례가 오기 전에).
      preloadAll(this.player.lines.flatMap((l) => (l.kind === "image" ? [l.url] : l.kind === "text" && !l.speaker?.cutoutOnly ? [l.speaker?.imageUrl ?? null] : [])));
    } else if (event.type === "suggestions") {
      this.suggestions.receive(event.suggestions);
    } else if (event.type === "blocked") {
      this.blocked = event.blocked;
      debugLog(`막힘 ${event.blocked}`);
      // 보낸 메시지가 아직 대화에 안 들어왔는데 제타 창(결제·피스 안내 등)이 떴다 = 전송이 막혔다.
      if (this.blocked && this.player.waitingForSend) this.player.failSend();
    } else if (event.type === "atLatest") {
      if (this.awaitingLatest) this.restartPlayer();
      this.awaitingLatest = false;
    } else if (event.type === "historyLoaded") {
      if (this.loadingHistory === "start") this.jumpTo(0);
      this.loadingHistory = "none";
    } else {
      this.episodes.receive(event);
    }
  }

  send(text: string) {
    this.command({ type: "send", text });
    this.afterSend();
  }

  pickSuggestion(index: number) {
    this.command({ type: "pickSuggestion", index });
    this.afterSend();
  }

  advance() {
    if (!this.episodes.choosing && !this.backlogOpen) this.player.advance();
  }

  /**
   * 미연시를 켤 때(새 방에 들어왔을 때 포함): 제타 대화 목록을 맨 아래로 내린 뒤 마지막 내 말 다음부터 다시 재생한다.
   * 목록이 위로 스크롤돼 있으면 그려진 말이 옛것이라 시작점이 틀어지기 때문이다(기능 요구 13).
   */
  startAtLatest() {
    this.awaitingLatest = true;
    this.command({ type: "scrollToLatest" });
  }

  setBacklogOpen(open: boolean) {
    this.backlogOpen = open;
  }

  /** 앞 대화 불러오기. all = 첫 대화까지 불러온 뒤 맨 앞에서 재생. 불러오는 중에는 다시 보내지 않는다. 보내지 못했으면 기다리지 않는다(다시 누를 수 있게). */
  loadOlder(all: boolean) {
    if (this.loadingHistory !== "none") return;
    if (this.command({ type: "loadOlder", all })) this.loadingHistory = all ? "start" : "older";
  }

  /** 백로그에서 고른 줄부터 재생하고 백로그를 닫는다. */
  jumpTo(index: number) {
    this.player.jumpTo(index);
    this.backlogOpen = false;
  }

  /** 미연시 대화 화면이 보이는 동안 매 프레임. 대화 시작 전이면 먼저 에피소드를 묻는다. */
  tick(dt: number) {
    this.episodes.maybeAsk();
    if (!this.episodes.choosing && !this.backlogOpen) this.player.tick(dt);
  }

  /** 배치·배경 규칙 결과. 보는 줄이 바뀔 때만 다시 계산한다(매 프레임 계산하지 않음). 그림 주소는 views.ts가 정한다. */
  scene(): { stage: Stage; background: Background } {
    const s = this.sceneCache;
    if (s.lines !== this.player.lines || s.index !== this.player.index) {
      s.lines = this.player.lines;
      s.index = this.player.index;
      s.stage = stageAt(this.player.lines, this.player.index);
      s.background = backgroundAt(this.player.lines, this.player.index);
    }
    return s;
  }

  private afterSend() {
    debugLog("보냄");
    this.suggestions.reset();
    this.player.expectReply();
  }

  /** 에피소드를 골랐다: 바뀐 오프닝을 처음부터 재생한다(Auto 설정은 유지). */
  private restartPlayer() {
    const auto = this.player.auto;
    this.player = new Player();
    this.player.setAuto(auto);
    if (this.transcript) this.player.update(this.transcript);
  }
}
