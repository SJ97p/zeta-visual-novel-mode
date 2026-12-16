// 개발용 진단 기록. 켜 둘 때만 대화 갱신·재생 상태를 한 줄씩 남긴다(평소에는 아무것도 하지 않음).
// 켜기: 제타 탭 콘솔에서 localStorage.setItem("zeta-vn-debug", "1") 후 새로고침. 끄기: removeItem.
// 꺼내기: 콘솔에서 copy(localStorage.getItem("zeta-vn-debug-log")) → 붙여 넣기.
// 콘텐츠 스크립트는 페이지와 변수는 나누지 않지만 localStorage(같은 출처)는 같이 쓰므로 그걸로 켜고 꺼낸다.
import type { Transcript } from "../zeta/transcript";
import type { Player } from "../script/player";

const FLAG_KEY = "zeta-vn-debug";
const LOG_KEY = "zeta-vn-debug-log";
/** 남겨 두는 최근 줄 수(넘치면 오래된 것부터 버린다). */
const MAX_LINES = 600;

const enabled = (() => {
  try {
    return localStorage.getItem(FLAG_KEY) === "1";
  } catch {
    return false;
  }
})();
const lines: string[] = [];
const started = performance.now();

/** 개발용 진단을 켰을 때만 대화 갱신·재생 상태를 한 줄씩 기록한다. 구현: SJ97p */
export function debugLog(message: string) {
  if (!enabled) return;
  const line = `${((performance.now() - started) / 1000).toFixed(2).padStart(7)}s ${message}`;
  console.log(`[zeta-vn] ${line}`);
  lines.push(line);
  if (lines.length > MAX_LINES) lines.splice(0, lines.length - MAX_LINES);
  try {
    localStorage.setItem(LOG_KEY, lines.join("\n"));
  } catch {
    /* 저장이 막혀도 콘솔에는 남는다 */
  }
}

/** iframe이 보낸 대화: 블록마다 id·종류·화자·글 앞부분. */
export function logTranscript(t: Transcript) {
  if (!enabled) return;
  const blocks = t.blocks.map((b) => {
    const text = b.kind === "image" ? b.url.slice(-24) : b.kind === "unknown" ? b.text : b.paragraphs.map((p) => p.runs.map((r) => r.text).join("")).join(" ");
    const who = b.kind === "character" || b.kind === "user" ? `:${b.speaker}` : "";
    return `    ${b.id} ${b.kind}${who} "${text.replace(/\s+/g, " ").slice(0, 24)}"`;
  });
  debugLog(`대화 갱신 generating=${t.generating} 블록 ${t.blocks.length}개\n${blocks.join("\n")}`);
}

/** 재생기가 보는 줄·상태가 바뀔 때만 남긴다(매 프레임 부르되 같으면 건너뜀). */
let lastPlayer = "";
export function logPlayer(player: Player) {
  if (!enabled) return;
  const line = player.current;
  const text = line && line.kind === "text" ? line.runs.map((r) => r.text).join("").slice(0, 24) : (line?.kind ?? "-");
  const key = `${player.index}/${player.lines.length} ${line?.id ?? "-"} ${player.phase}${player.waitingForSend ? " 전송확인대기" : ""} "${text}"`;
  if (key === lastPlayer) return;
  lastPlayer = key;
  debugLog(`재생 ${key}`);
}
