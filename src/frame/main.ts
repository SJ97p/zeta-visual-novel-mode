// 제타 대화 iframe(frame.pingpong.ai) 안에서 실행: 대화·추천·열린 창 상태를 읽어 바깥 페이지로 보내고,
// 바깥 페이지의 명령을 제타 원래 UI 조작으로 바꾼다. 상태를 따로 들고 있지 않는다(원본은 제타 DOM).
import { TOP_ORIGIN, unwrap, wrap, type FrameEvent, type TopCommand } from "../messages/protocol";
import { isBlocked, pickSuggestion, readSuggestions, send, setSuggestionsOpen } from "./actions";
import { canChooseEpisode, closeEpisodes, openEpisodes, startEpisode } from "./episodes";
import { History } from "./history";
import { readRows, readTranscript } from "./reader";
import { loadOlder, scrollToLatest } from "./scroll";

/** 대화창 안에서 대화·추천·열린 창 상태를 바깥 화면에 알리고, 바깥 화면의 명령을 제타 조작으로 바꾼다. 구현: SJ97p */
function post(event: FrameEvent) {
  window.parent.postMessage(wrap(event), TOP_ORIGIN);
}

// 같은 내용은 다시 보내지 않는다(스크롤·애니메이션으로 DOM만 바뀐 경우).
const lastSent = new Map<FrameEvent["type"], string>();
function postIfChanged(event: FrameEvent) {
  const json = JSON.stringify(event);
  if (lastSent.get(event.type) === json) return;
  lastSent.set(event.type, json);
  post(event);
}

/** 이번 접속에서 본 대화 행(가상 스크롤로 사라진 것 포함). */
const history = new History();

function publish() {
  const transcript = { ...readTranscript(document, history.update(readRows(document))), atStart: history.atStart };
  // 대본보다 먼저 보낸다: 바깥 페이지가 오프닝을 재생하기 전에 에피소드를 고를지 알아야 한다.
  postIfChanged({ type: "episodeChoice", available: canChooseEpisode(document, transcript) });
  postIfChanged({ type: "transcript", transcript });
  postIfChanged({ type: "suggestions", suggestions: readSuggestions(document) });
  postIfChanged({ type: "blocked", blocked: isBlocked(document) });
}

let scheduled = false;
new MutationObserver(() => {
  if (scheduled) return;
  scheduled = true;
  requestAnimationFrame(() => {
    scheduled = false;
    publish();
  });
}).observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ["class", "aria-hidden", "data-streaming-reply"] });

window.addEventListener("message", (e) => {
  const command = unwrap<TopCommand>(e, TOP_ORIGIN);
  if (!command) return;
  switch (command.type) {
    case "hello":
      lastSent.clear();
      publish();
      break;
    case "send":
      void send(document, command.text);
      break;
    case "setSuggestionsOpen":
      setSuggestionsOpen(document, command.open);
      break;
    case "pickSuggestion":
      void pickSuggestion(document, command.index);
      break;
    case "openEpisodes":
      void openEpisodes(document).then((r) => post({ type: "episodes", ...r }));
      break;
    case "startEpisode":
      void startEpisode(document, command.index).then((ok) => {
        if (ok) history.clear(); // 오프닝이 통째로 바뀌었다
        publish(); // 바뀐 오프닝을 먼저 보내고 알린다
        post({ type: "episodeStarted", ok });
      });
      break;
    case "closeEpisodes":
      closeEpisodes(document);
      break;
    case "scrollToLatest":
      void scrollToLatest(document).then(() => {
        publish(); // 최신 행을 먼저 보내고 알린다
        post({ type: "atLatest" });
      });
      break;
    case "loadOlder":
      void loadOlder(document, command.all).then(() => {
        publish();
        post({ type: "historyLoaded" });
      });
      break;
  }
});

publish();
