// 미연시 재생 상태(어느 줄을 몇 글자까지 보여 주는지). DOM을 모르고, 시간은 tick(ms)으로만 흐른다.
// 대화 원본은 제타 DOM이고 여기에는 그 읽기 결과(lines)와 "어디까지 봤는지"만 있다.
import type { Transcript } from "../shared/transcript";
import { toLines, type Line } from "./lines";

export type Phase =
  | "typing" // 지금 줄을 한 글자씩 출력 중(생성 중인 줄이면 글이 더 들어오기를 기다리는 중일 수도 있다)
  | "shown" // 지금 줄 출력 완료, 다음 입력 대기
  | "waiting" // 끝까지 봤고 AI가 아직 생성 중
  | "input"; // 끝까지 봤고 유저 차례

/** 초당 글자 수. 감정 "slow"는 절반 속도. */
const CHARS_PER_SEC = 40;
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
  private userLinesAtSend = 0;
  private sendFailed = false;

  get current(): Line | null {
    return this.lines[this.index] ?? null;
  }

  /** 제타 대화가 바뀔 때마다 부른다. 보고 있던 줄은 유지한다. */
  update(transcript: Transcript) {
    const prev = this.current;
    this.lines = toLines(transcript);
    this.generating = transcript.generating;

    if (!this.started) {
      this.started = true;
      this.enter(startIndex(this.lines));
      return;
    }

    this.index = relocate(this.lines, prev, this.index);
    const line = this.current;
    if (line) {
      this.typed = Math.min(this.typed, lengthOf(line));
      // 생성 중인 줄에 글이 더 들어왔으면 이어서 타이핑한다.
      if ((this.phase === "shown" || this.phase === "waiting") && this.typed < lengthOf(line)) this.phase = "typing";
    }

    // 보낸 메시지가 대화에 들어오고, 그 뒤 AI 답변이 생성까지 끝났으면 대기를 푼다.
    if (this.awaitingReply && !this.generating && countUserLines(this.lines) > this.userLinesAtSend && hasReplyAfterLastUser(this.lines)) {
      this.awaitingReply = false;
    }

    // 끝에서 기다리던 중 새 줄이 생겼으면 이어서 재생한다.
    if ((this.phase === "waiting" || this.phase === "input") && this.index + 1 < this.lines.length) this.enter(this.index + 1);
    else this.settleAtEnd();
  }

  /** 유저가 메시지(또는 추천)를 보냈다. 답이 올 때까지 입력창 대신 대기 표시를 보여 준다. */
  expectReply() {
    this.awaitingReply = true;
    this.awaitingMs = 0;
    this.userLinesAtSend = countUserLines(this.lines);
    if (this.phase === "input") this.phase = "waiting";
  }

  /** 보냈는데 내 메시지가 아직 대화에 안 들어왔다(전송이 실제로 됐는지 모르는 상태). */
  get waitingForSend(): boolean {
    return this.awaitingReply && countUserLines(this.lines) <= this.userLinesAtSend;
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
      const perChar = 1000 / (line.kind === "text" && line.emotion === "slow" ? CHARS_PER_SEC / 2 : CHARS_PER_SEC);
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

function countUserLines(lines: Line[]): number {
  return lines.filter((l) => l.kind === "text" && l.speaker?.isUser).length;
}

function hasReplyAfterLastUser(lines: Line[]): boolean {
  const start = startIndex(lines);
  return start > 0 && start < lines.length;
}

/** 대본이 다시 만들어진 뒤 보고 있던 줄을 찾는다: 같은 id → 같은 글로 시작하는 줄 → 같은 위치. */
function relocate(lines: Line[], prev: Line | null, prevIndex: number): number {
  if (!prev) return Math.min(prevIndex, lines.length - 1);
  const byId = lines.findIndex((l) => l.id === prev.id);
  if (byId >= 0) return byId;
  const text = textOf(prev);
  if (text) {
    const byText = lines.findIndex((l) => {
      const t = textOf(l);
      return t !== "" && (t.startsWith(text) || text.startsWith(t));
    });
    if (byText >= 0) return byText;
  }
  return Math.min(prevIndex, lines.length - 1);
}

function textOf(line: Line): string {
  return line.kind === "text" ? line.runs.map((r) => r.text).join("") : line.kind === "image" ? line.url : line.text;
}
