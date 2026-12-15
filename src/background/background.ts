// 백그라운드(서비스 워커): 콘텐츠 스크립트의 누끼 요청을 offscreen 문서로 중계한다.
// 콘텐츠 스크립트는 offscreen 문서를 만들 수 없고, 무거운 모델은 서비스 워커보다 offscreen 문서에서 돌리는 게 안정적이다.
import type { CutoutRequest, CutoutResponse, OffscreenCutoutRequest } from "../messages/cutoutProtocol";

/** 서비스 워커에서 바깥 화면의 누끼 요청을 받아 offscreen 문서로 넘기고 결과를 돌려준다. 구현: SJ97p */
let creating: Promise<void> | null = null;

async function ensureOffscreen(): Promise<void> {
  if (await chrome.offscreen.hasDocument()) return;
  creating ??= chrome.offscreen
    .createDocument({
      url: "offscreen.html",
      reasons: [chrome.offscreen.Reason.WORKERS],
      justification: "캐릭터 이미지 배경 제거 모델(onnxruntime-web)을 페이지 밖에서 실행",
    })
    .finally(() => (creating = null));
  await creating;
}

chrome.runtime.onMessage.addListener((msg: CutoutRequest | OffscreenCutoutRequest, _sender, sendResponse: (r: CutoutResponse) => void) => {
  if (msg?.type !== "cutout" || "target" in msg) return; // offscreen으로 가는 메시지는 무시
  ensureOffscreen()
    .then(() => chrome.runtime.sendMessage<OffscreenCutoutRequest, CutoutResponse>({ target: "offscreen", type: "cutout", url: msg.url }))
    .then(
      (response) => sendResponse(response ?? { dataUrl: null }),
      () => sendResponse({ dataUrl: null }),
    );
  return true; // 비동기 응답
});
