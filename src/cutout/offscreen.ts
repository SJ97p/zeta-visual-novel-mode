// offscreen 문서(익스텐션의 보이지 않는 페이지)에서 누끼 모델을 돌린다. 제타 페이지가 무거워지지 않게 여기서만 실행한다.
// 이미지는 사용자 브라우저 밖으로 나가지 않는다. 결과는 Cache API에 보관해 다음부터 바로 쓴다.
import * as ort from "onnxruntime-web/wasm";
import type { CutoutResponse, OffscreenCutoutRequest } from "../messages/cutoutProtocol";
import { fitBox, isUsableCutout, MODEL_SIZE, refineMask } from "./mask";

// 결과 캐시 이름. 후처리 방식을 바꾸면 숫자를 올린다(이전 결과를 쓰지 않게).
/** offscreen 문서에서 누끼 모델을 한 장씩 돌리고 결과를 캐시에 보관해 돌려준다. 구현: SJ97p */
const CACHE_NAME = "cutout-v2";

/**
 * onnxruntime은 여러 스레드로 돌 때 이 파일을 보조 작업자(Worker)에서도 다시 불러온다.
 * 작업자에는 익스텐션 API(chrome)가 없으므로, 아래 준비는 offscreen 문서 자신에서만 한다.
 */
const inDocument = typeof document !== "undefined" && typeof chrome !== "undefined" && !!chrome.runtime?.id;

let session: Promise<ort.InferenceSession> | null = null;
function getSession(): Promise<ort.InferenceSession> {
  session ??= ort.InferenceSession.create(chrome.runtime.getURL("models/isnetis-int8.onnx"), { executionProviders: ["wasm"] });
  return session;
}

/** 모델은 한 번에 한 장씩 돌린다(메모리·CPU 보호). */
let queue: Promise<unknown> = Promise.resolve();

if (inDocument) {
  void deleteOldCaches();
  ort.env.wasm.wasmPaths = { wasm: chrome.runtime.getURL("ort/ort-wasm-simd-threaded.wasm") };
  // 교차 출처 격리(manifest의 COOP/COEP)가 되면 여러 스레드, 아니면 한 스레드.
  ort.env.wasm.numThreads = self.crossOriginIsolated ? Math.min(4, navigator.hardwareConcurrency || 1) : 1;

  chrome.runtime.onMessage.addListener((msg: OffscreenCutoutRequest, _sender, sendResponse: (r: CutoutResponse) => void) => {
    if (msg?.target !== "offscreen" || msg.type !== "cutout") return;
    const job = queue.then(() => cutout(msg.url));
    queue = job.catch(() => undefined);
    job.then(
      (dataUrl) => sendResponse({ dataUrl }),
      (err) => {
        console.warn("[zeta-vn] cutout failed", msg.url, err);
        sendResponse({ dataUrl: null });
      },
    );
    return true; // 비동기 응답
  });
}

/** 이름의 숫자가 다른 예전 결과를 지운다(다시 쓰지 않으므로 자리만 차지한다). */
async function deleteOldCaches() {
  for (const name of await caches.keys()) if (name.startsWith("cutout-") && name !== CACHE_NAME) await caches.delete(name);
}

/** 원본 이미지 주소 → 누끼(data URL). 잘못된 누끼면 null이고, 다시 돌리지 않게 빈 결과로 표시해 둔다. */
async function cutout(url: string): Promise<string | null> {
  const cache = await caches.open(CACHE_NAME);
  const hit = await cache.match(url);
  if (hit) {
    const saved = await hit.blob();
    return saved.size ? blobToDataUrl(saved) : null;
  }

  const image = await createImageBitmap(await (await fetch(url)).blob());
  const { width: w0, height: h0 } = image;
  const box = fitBox(w0, h0);

  // 1) 긴 변 1024로 줄여 가운데에 두고(나머지는 검정), [0,1] 실수 CHW로 바꾼다(학습 때 전처리와 같음).
  const input = new OffscreenCanvas(MODEL_SIZE, MODEL_SIZE);
  const ictx = input.getContext("2d")!;
  ictx.fillStyle = "#000";
  ictx.fillRect(0, 0, MODEL_SIZE, MODEL_SIZE);
  ictx.drawImage(image, box.left, box.top, box.w, box.h);
  const rgba = ictx.getImageData(0, 0, MODEL_SIZE, MODEL_SIZE).data;
  const plane = MODEL_SIZE * MODEL_SIZE;
  const chw = new Float32Array(3 * plane);
  for (let i = 0; i < plane; i++) {
    chw[i] = rgba[i * 4]! / 255;
    chw[plane + i] = rgba[i * 4 + 1]! / 255;
    chw[2 * plane + i] = rgba[i * 4 + 2]! / 255;
  }

  // 2) 모델 실행 → 1024×1024 확률 → 이미지가 있던 영역만 잘라 후처리.
  const s = await getSession();
  const result = await s.run({ [s.inputNames[0]!]: new ort.Tensor("float32", chw, [1, 3, MODEL_SIZE, MODEL_SIZE]) });
  const out = result[s.outputNames[0]!]!.data as Float32Array;
  const raw = new Float32Array(box.w * box.h);
  for (let y = 0; y < box.h; y++) raw.set(out.subarray((box.top + y) * MODEL_SIZE + box.left, (box.top + y) * MODEL_SIZE + box.left + box.w), y * box.w);
  const alpha = refineMask(raw, box.w, box.h);
  if (!isUsableCutout(alpha)) {
    await cache.put(url, new Response(null));
    return null;
  }

  // 3) 알파를 원본 크기로 늘려 원본 그림에 씌운다(destination-in: 알파가 있는 곳만 남김).
  const maskCanvas = new OffscreenCanvas(box.w, box.h);
  const mctx = maskCanvas.getContext("2d")!;
  const maskData = mctx.createImageData(box.w, box.h);
  for (let i = 0; i < alpha.length; i++) {
    maskData.data[i * 4 + 3] = alpha[i]!;
  }
  mctx.putImageData(maskData, 0, 0);
  const outCanvas = new OffscreenCanvas(w0, h0);
  const octx = outCanvas.getContext("2d")!;
  octx.drawImage(image, 0, 0);
  octx.globalCompositeOperation = "destination-in";
  octx.drawImage(maskCanvas, 0, 0, w0, h0);

  const blob = await outCanvas.convertToBlob({ type: "image/webp", quality: 0.9 });
  await cache.put(url, new Response(blob, { headers: { "content-type": "image/webp" } }));
  return blobToDataUrl(blob);
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}
