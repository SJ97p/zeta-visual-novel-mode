// 미연시 재생 상태(어느 줄을 몇 글자까지 보여 주는지). DOM을 모르고, 시간은 tick(ms)으로만 흐른다.
// 대화 원본은 제타 DOM이고 여기에는 그 읽기 결과(lines)와 "어디까지 봤는지"만 있다.
import type { Transcript } from "../zeta/transcript";
import { toLines, withReplyIds, type Line } from "./lines";

export type Phase =
  | "typing" // 지금 줄을 한 글자씩 출력 중(생성 중인 줄이면 글이 더 들어오기를 기다리는 중일 수도 있다)
  | "shown" // 지금 줄 출력 완료, 다음 입력 대기
  | "waiting" // 끝까지 봤고 AI가 아직 생성 중
  | "input"; // 끝까지 봤고 유저 차례

/** 초당 글자 수. 감정 "slow"는 절반 속도. */
const CHARS_PER_SEC = 40;
/**
 * 생성 중인 줄은 글이 띄엄띄엄 들어온다. 다 따라잡고 멈췄다 다시 찍으면 멈칫거려 보이므로,
 * 남은 글자를 이 시간에 나눠 찍을 만큼 속도를 늦춘다(남은 글이 적을수록 천천히, 아무리 늦어도 MIN 속도).
 */
const STREAM_BUFFER_SEC = 0.6;
const STREAM_MIN_CHARS_PER_SEC = 8;
/** 강조(**) 구간이 시작되기 전에 쉬는 시간 — "한 박자 늦게 등장". */
const STRONG_PAUSE_MS = 250;
/** Auto: 출력이 끝난 뒤 다음 줄로 넘어가기까지 기본 대기 + 글자당 대기. 이미지(CG)는 고정. */
const AUTO_BASE_MS = 900;
const AUTO_PER_CHAR_MS = 35;
const AUTO_IMAGE_MS = 2500;
/** 보낸 뒤 답이 시작되지 않으면 이 시간 뒤 다시 유저 차례로 돌린다(마지막 안전장치). */
const REPLY_TIMEOUT_MS = 60_000;
/** 보낸 메시지가 이 시간 안에 대화에 안 들어오면 전송 실패(피스 부족 결제 창 등)로 본다. 정상이면 거의 바로 들어온다. */
const SEND_CONFIRM_MS = 8_000;

/** 대본을 어느 줄 몇 글자까지 보여 줬는지와 유저 차례·Auto·전송 대기를 정한다. 구현: SJ97p */
export class Player {
  lines: Line[] = [];
  index = -1;
  phase: Phase = "input";
  /** 지금 줄에서 보여 줄 글자 수. */
  typed = 0;
  auto = false;
  generating = false;

  private started = false;
  private budgetMs = 0; // 타이핑용 누적 시간
  private shownMs = 0; // Auto용: 출력 완료 후 흐른 시간
  /** 유저가 보낸 뒤 AI 답변이 끝날 때까지 true. 이 동안 끝에 닿아도 입력 차례가 아니라 대기다. */
  private awaitingReply = false;
  private awaitingMs = 0;
  /**
   * 보낼 때 대화에 있던 내 말들의 id. 이 밖의 내 말이 생기면 보낸 글이 들어온 것이다.
   * (개수로 세면 안 된다: 제타 대화는 가상 스크롤이라 새 말이 들어오는 동안 오래된 말이 목록에서 빠질 수 있다.)
   */
  private userIdsAtSend = new Set<string>();
  private sendFailed = false;
  /**
   * 보던 줄이 대본에서 잠깐 사라졌을 때 그 줄 id. 답변이 임시 칸에서 정식 메시지로 바뀌는 사이
   * 한 순간 답이 통째로 빠질 수 있는데, 다시 나타나면 그 줄로 돌아간다(앞쪽 줄로 물러나 이미 본 줄을 다시 출력하지 않게).
   */
  private lostId: string | null = null;

  get current(): Line | null {
    return this.lines[this.index] ?? null;
  }

  /** 제타 대화가 바뀔 때마다 부른다. 보고 있던 줄은 유지한다. */
  update(transcript: Transcript) {
    const prev = this.current;
    this.lines = withReplyIds(toLines(transcript));
    this.generating = transcript.generating;

    if (!this.started) {
      this.started = true;
      this.enter(startIndex(this.lines));
      return;
    }

    const wanted = this.lostId ?? prev?.id;
    const found = wanted ? this.lines.findIndex((l) => l.id === wanted) : -1;
    if (found >= 0) {
      this.index = found;
      this.lostId = null;
    } else {
      if (prev) this.lostId ??= prev.id;
      this.index = relocate(this.lines, prev, this.index);
    }
    const line = this.current;
    if (line) {
      this.typed = Math.min(this.typed, lengthOf(line));
      // 생성 중인 줄에 글이 더 들어왔으면 이어서 타이핑한다.
      if ((this.phase === "shown" || this.phase === "waiting") && this.typed < lengthOf(line)) this.phase = "typing";
    }

    // 보낸 메시지가 대화에 들어오고, 그 뒤 AI 답변이 생성까지 끝났으면 대기를 푼다.
    if (this.awaitingReply && !this.generating && this.hasNewUserLine() && hasReplyAfterLastUser(this.lines)) {
      this.awaitingReply = false;
    }

    // 끝에서 기다리던 중 새 줄이 생겼으면 이어서 재생한다.
    if ((this.phase === "waiting" || this.phase === "input") && this.index + 1 < this.lines.length) this.enter(this.index + 1);
    else this.settleAtEnd();
  }

  /** 백로그에서 고른 줄부터 다시 재생한다(끝까지 가면 평소처럼 대기·입력 차례). */
  jumpTo(index: number) {
    if (index < 0 || index >= this.lines.length) return;
    this.lostId = null;
    this.enter(index);
  }

  /** 유저가 메시지(또는 추천)를 보냈다. 답이 올 때까지 입력창 대신 대기 표시를 보여 준다. */
  expectReply() {
    this.awaitingReply = true;
    this.awaitingMs = 0;
    this.userIdsAtSend = new Set(userLineIds(this.lines));
    this.lostId = null; // 새 차례: 지난 답변에서 잃은 줄은 더 찾지 않는다
    if (this.phase === "input") this.phase = "waiting";
  }

  /** 보냈는데 내 메시지가 아직 대화에 안 들어왔다(전송이 실제로 됐는지 모르는 상태). */
  get waitingForSend(): boolean {
    return this.awaitingReply && !this.hasNewUserLine();
  }

  private hasNewUserLine(): boolean {
    return userLineIds(this.lines).some((id) => !this.userIdsAtSend.has(id));
  }

  /** 전송 실패로 판단: 대기를 풀고 다시 유저 차례로. 화면 쪽은 takeSendFailure()로 알아채 입력 글을 되돌린다. */
  failSend() {
    if (!this.waitingForSend) return;
    this.awaitingReply = false;
    this.sendFailed = true;
    this.settleAtEnd();
  }

  /** 전송 실패가 있었으면 true를 한 번만 돌려준다. */
  takeSendFailure(): boolean {
    const failed = this.sendFailed;
    this.sendFailed = false;
    return failed;
  }

  private get busy(): boolean {
    return this.generating || this.awaitingReply;
  }

  /** 끝에 머무는 중이면 생성·대기 여부에 맞춰 대기/입력을 고른다. */
  private settleAtEnd() {
    if (this.phase === "waiting" && !this.busy) this.phase = "input";
    else if (this.phase === "input" && this.busy) this.phase = "waiting";
  }

  /** 클릭·Enter·Space. 출력 중이면 즉시 완성, 완성됐으면 다음 줄. */
  advance() {
    const line = this.current;
    if (this.phase === "typing" && line) {
      this.typed = lengthOf(line);
      if (this.complete(this.index)) this.toShown();
      else this.next(); // 아직 생성 중인 줄을 다 보여 줬으면 다음 줄(없으면 대기)
    } else if (this.phase === "shown") {
      this.next();
    }
  }

  setAuto(on: boolean) {
    this.auto = on;
    this.shownMs = 0;
  }

  tick(ms: number) {
    if (this.awaitingReply) {
      this.awaitingMs += ms;
      if (this.waitingForSend && this.awaitingMs >= SEND_CONFIRM_MS) this.failSend();
      else if (this.awaitingMs >= REPLY_TIMEOUT_MS) {
        this.awaitingReply = false;
        this.settleAtEnd();
      }
    }
    const line = this.current;
    if (!line) return;
    if (this.phase === "typing") {
      this.budgetMs += ms;
      const perChar = 1000 / this.charsPerSec(line);
      while (this.typed < lengthOf(line) && this.budgetMs >= this.costOfNext(line, perChar)) {
        this.budgetMs -= this.costOfNext(line, perChar);
        this.typed += 1;
      }
      if (this.typed >= lengthOf(line)) {
        this.budgetMs = 0;
        if (this.complete(this.index)) this.toShown();
      }
    } else if (this.phase === "shown" && this.auto) {
      this.shownMs += ms;
      const wait = line.kind === "image" ? AUTO_IMAGE_MS : AUTO_BASE_MS + AUTO_PER_CHAR_MS * lengthOf(line);
      if (this.shownMs >= wait) this.next();
    }
  }

  private charsPerSec(line: Line): number {
    const full = line.kind === "text" && line.emotion === "slow" ? CHARS_PER_SEC / 2 : CHARS_PER_SEC;
    if (this.complete(this.index)) return full;
    const left = lengthOf(line) - this.typed;
    return Math.min(full, Math.max(STREAM_MIN_CHARS_PER_SEC, left / STREAM_BUFFER_SEC));
  }

  /** 다음 글자를 내보내는 데 드는 시간. 강조 구간의 첫 글자 앞에서는 잠깐 쉰다. */
  private costOfNext(line: Line, perChar: number): number {
    if (line.kind !== "text") return 0;
    let pos = 0;
    for (const run of line.runs) {
      if (this.typed === pos && run.strong && pos > 0) return perChar + STRONG_PAUSE_MS;
      pos += [...run.text].length;
      if (this.typed < pos) break;
    }
    return perChar;
  }

  private next() {
    if (this.index + 1 < this.lines.length) this.enter(this.index + 1);
    else this.phase = this.busy ? "waiting" : "input";
  }

  private enter(index: number) {
    if (index >= this.lines.length) {
      this.index = this.lines.length - 1;
      this.phase = this.busy ? "waiting" : "input";
      return;
    }
    this.index = index;
    this.typed = 0;
    this.budgetMs = 0;
    this.shownMs = 0;
    if (this.current!.kind !== "text") this.toShown();
    else this.phase = "typing";
  }

  private toShown() {
    this.phase = "shown";
    this.shownMs = 0;
  }

  /** 생성 중에는 마지막 줄이 아직 채워지는 중일 수 있어서 완성으로 보지 않는다. */
  private complete(index: number): boolean {
    return !(this.generating && index === this.lines.length - 1);
  }
}

export function lengthOf(line: Line): number {
  return line.kind === "text" ? line.runs.reduce((n, r) => n + [...r.text].length, 0) : 0;
}

/** 재생 시작점: 마지막 유저 줄 다음. 유저 줄이 없으면 처음부터. */
export function startIndex(lines: Line[]): number {
  for (let i = lines.length - 1; i >= 0; i--) {
    const l = lines[i]!;
    if (l.kind === "text" && l.speaker?.isUser) return i + 1;
  }
  return 0;
}

function userLineIds(lines: Line[]): string[] {
  return lines.flatMap((l) => (l.kind === "text" && l.speaker?.isUser ? [l.id] : []));
}

function hasReplyAfterLastUser(lines: Line[]): boolean {
  const start = startIndex(lines);
  return start > 0 && start < lines.length;
}

/**
 * id로 못 찾은 줄을 글 내용으로 다시 찾는다: 같은 글로 시작하는 줄 중 원래 자리에서 가장 가까운 것 → 없으면 같은 위치.
 * 가장 가까운 것을 고르는 이유: "감사합니다." 같은 짧은 줄은 예전 메시지에도 있을 수 있어, 처음부터 찾으면 옛 줄로 튄다.
 */
function relocate(lines: Line[], prev: Line | null, prevIndex: number): number {
  const text = prev ? textOf(prev) : "";
  let best = -1;
  if (text) {
    lines.forEach((l, i) => {
      const t = textOf(l);
      if (t === "" || !(t.startsWith(text) || text.startsWith(t))) return;
      if (best < 0 || Math.abs(i - prevIndex) < Math.abs(best - prevIndex)) best = i;
    });
  }
  return best >= 0 ? best : Math.min(prevIndex, lines.length - 1);
}

function textOf(line: Line): string {
  return line.kind === "text" ? line.runs.map((r) => r.text).join("") : line.kind === "image" ? line.url : line.text;
}
