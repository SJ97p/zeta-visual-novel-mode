// 대화방 하나의 상태: 재생 위치(Player), iframe이 보낸 대화·막힘, 추천, 에피소드 고르기, 이 방 플롯의 프로필.
// 방이 바뀌면 main이 새로 만든다 — 상태를 하나씩 초기화하지 않으므로 새 상태를 더해도 초기화를 빠뜨릴 일이 없다.
// iframe과의 통신(명령 보내기·소식 받기)도 방 단위다(새 방의 iframe은 다시 준비될 때까지 명령을 받지 못한다).
import { FRAME_ORIGIN, wrap, type FrameEvent, type TopCommand } from "../shared/protocol";
import type { Transcript } from "../shared/transcript";
import { Player } from "../script/player";
import { backgroundAt } from "../script/scene";
import { stageAt, type Stage } from "../script/stage";
import { debugLog, logTranscript } from "./debugLog";
import { EpisodeFlow } from "./episodeFlow";
import type { BackgroundView } from "./overlay";
import type { PlotProfile } from "./plotProfile";
import { preloadAll } from "./preload";
import { SuggestionState } from "./suggestions";
import { resolveBackground } from "./views";

function findSceneFrame(): HTMLIFrameElement | null {
  return document.querySelector<HTMLIFrameElement>('iframe[name^="zeta-scene-"]');
}

export class RoomSession {
  player = new Player();
  transcript: Transcript | null = null;
  /** 제타 원래 창(결제·플러그인 등)이 열려 있어 미연시 화면을 내려야 한다. */
  blocked = false;
  /** 이 방 플롯의 프로필(받은 뒤 채운다). 표지는 기본 배경, 스탠딩 품질을 바꿨을 때 다시 준비하는 데 쓴다. */
  profile: PlotProfile | null = null;
  readonly suggestions = new SuggestionState((open) => this.command({ type: "setSuggestionsOpen", open }));
  readonly episodes = new EpisodeFlow(
    (cmd) => this.command(cmd),
    () => this.restartPlayer(),
  );

  /**
   * iframe이 제타 대화 화면을 다 불러와 첫 소식을 보낸 뒤에만 명령을 보낸다.
   * 그 전에는 iframe 출처가 아직 달라 브라우저가 전달을 거절하고 경고를 남긴다(불러오면 iframe이 스스로 상태를 보내므로 놓칠 것은 없다).
   */
  private frameReady = false;
  private sceneCache = { lines: null as unknown, index: -2, cover: null as string | null, stage: stageAt([], -1), background: resolveBackground({ kind: "none" }, null) };

  command(cmd: TopCommand) {
    if (!this.frameReady) return;
    findSceneFrame()?.contentWindow?.postMessage(wrap(cmd), FRAME_ORIGIN);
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
    }
    if (event.type === "transcript") {
      this.transcript = event.transcript;
      logTranscript(event.transcript);
      this.player.update(event.transcript);
      // 대본에 나온 캐릭터 이미지·CG를 지금 미리 받아 둔다(보여 줄 차례가 오기 전에).
      preloadAll(this.player.lines.flatMap((l) => (l.kind === "image" ? [l.url] : l.kind === "text" ? [l.speaker?.imageUrl ?? null] : [])));
    } else if (event.type === "suggestions") {
      this.suggestions.receive(event.suggestions);
    } else if (event.type === "blocked") {
      this.blocked = event.blocked;
      debugLog(`막힘 ${event.blocked}`);
      // 보낸 메시지가 아직 대화에 안 들어왔는데 제타 창(결제·피스 안내 등)이 떴다 = 전송이 막혔다.
      if (this.blocked && this.player.waitingForSend) this.player.failSend();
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
    if (!this.episodes.choosing) this.player.advance();
  }

  /** 미연시 대화 화면이 보이는 동안 매 프레임. 대화 시작 전이면 먼저 에피소드를 묻는다. */
  tick(dt: number) {
    this.episodes.maybeAsk();
    if (!this.episodes.choosing) this.player.tick(dt);
  }

  /** 배치·배경. 보는 줄이 바뀔 때만 다시 계산한다(매 프레임 계산하지 않음). */
  scene(): { stage: Stage; background: BackgroundView } {
    const s = this.sceneCache;
    const cover = this.profile?.coverUrl ?? null;
    if (s.lines !== this.player.lines || s.index !== this.player.index || s.cover !== cover) {
      s.lines = this.player.lines;
      s.index = this.player.index;
      s.cover = cover;
      s.stage = stageAt(this.player.lines, this.player.index);
      s.background = resolveBackground(backgroundAt(this.player.lines, this.player.index), cover);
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
