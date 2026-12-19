// 누끼 마스크 후처리(순수 함수). 모델 출력(0~1 실수, 픽셀마다 "인물일 확률")을 알파(0~255)로 바꾼다.
// 근거: 제타 캐릭터 이미지로 한 품질 시험에서 본 문제 — 반투명 잔상, 여러 인물, 잘린 테두리.

/** 이 아래는 완전 투명, 위(1 - LOW)부터는 완전 불투명. 사이만 부드럽게 — 원본 사각형의 반투명 잔상을 없앤다. */
const LOW = 0.15;
/** 남길 인물 덩어리 주변으로 머리카락 끝 같은 반투명 가장자리를 살려 둘 거리(픽셀). */
const KEEP_RADIUS = 6;
/** 원본 그림의 왼쪽·오른쪽·위 테두리에서 이 비율만큼 알파를 0으로 서서히 줄인다(액자처럼 잘린 직선 경계 완화). 아래는 화면 밖으로 나가므로 그대로. */
const FEATHER = 0.03;

/** 누끼 모델이 낸 인물 확률을 반투명 잔상 없는 투명도로 바꾼다. 구현: SJ97p */
export function refineMask(raw: Float32Array, w: number, h: number): Uint8ClampedArray {
  const soft = new Float32Array(raw.length);
  for (let i = 0; i < raw.length; i++) soft[i] = clamp01((raw[i]! - LOW) / (1 - 2 * LOW));

  const keep = mainComponent(soft, w, h);
  const alpha = new Uint8ClampedArray(raw.length);
  const fx = Math.max(1, Math.round(w * FEATHER));
  const fy = Math.max(1, Math.round(h * FEATHER));
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      if (!keep[i]) continue;
      const edge = Math.min(1, x / fx, (w - 1 - x) / fx, y / fy);
      alpha[i] = Math.round(soft[i]! * edge * 255);
    }
  }
  return alpha;
}

/** 그림에서 인물로 남은 넓이가 이 범위를 벗어나면 잘못된 누끼다. 아래 = 인물을 못 찾음, 위 = 배경이 그대로 남음. */
const MIN_AREA = 0.05;
const MAX_AREA = 0.9;

/** 다듬은 누끼를 스탠딩으로 써도 되는지 남은 넓이로 본다. 팔·머리카락이 잘린 것은 걸러 내지 못한다. */
export function isUsableCutout(alpha: Uint8ClampedArray): boolean {
  let kept = 0;
  for (const a of alpha) if (a > 127) kept += 1;
  const area = kept / alpha.length;
  return area >= MIN_AREA && area <= MAX_AREA;
}

/**
 * 인물이 여럿이면(단체 이미지·뒤쪽 인물) 하나만 남긴다: 확실한 픽셀(>0.5)을 4방향으로 이어 덩어리를 나누고,
 * "넓이 × 가운데에 가까운 정도"가 가장 큰 덩어리와 그 주변 KEEP_RADIUS 안만 남긴다.
 */
export function mainComponent(soft: Float32Array, w: number, h: number): Uint8Array {
  const labels = new Int32Array(soft.length);
  const stack = new Int32Array(soft.length);
  let best = 0;
  let bestScore = -1;
  let next = 0;

  for (let start = 0; start < soft.length; start++) {
    if (labels[start] || soft[start]! <= 0.5) continue;
    next += 1;
    let top = 0;
    let area = 0;
    let sumX = 0;
    stack[top++] = start;
    labels[start] = next;
    while (top > 0) {
      const i = stack[--top]!;
      area += 1;
      sumX += i % w;
      const x = i % w;
      for (const j of [i - w, i + w, x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1]) {
        if (j < 0 || j >= soft.length || labels[j] || soft[j]! <= 0.5) continue;
        labels[j] = next;
        stack[top++] = j;
      }
    }
    const score = area * (1 - Math.abs(sumX / area / w - 0.5));
    if (score > bestScore) {
      bestScore = score;
      best = next;
    }
  }

  const keep = new Uint8Array(soft.length);
  if (!best) return keep;
  for (let i = 0; i < soft.length; i++) if (labels[i] === best) keep[i] = 1;
  return dilate(keep, w, h, KEEP_RADIUS);
}

/** 정사각형 범위 팽창(가로 → 세로 두 번에 나눠 계산). */
function dilate(mask: Uint8Array, w: number, h: number, r: number): Uint8Array {
  const tmp = new Uint8Array(mask.length);
  for (let y = 0; y < h; y++) {
    let count = 0;
    for (let x = -r; x < w; x++) {
      if (x + r < w && mask[y * w + x + r]) count++;
      if (x - r - 1 >= 0 && mask[y * w + x - r - 1]) count--;
      if (x >= 0) tmp[y * w + x] = count > 0 ? 1 : 0;
    }
  }
  const out = new Uint8Array(mask.length);
  for (let x = 0; x < w; x++) {
    let count = 0;
    for (let y = -r; y < h; y++) {
      if (y + r < h && tmp[(y + r) * w + x]) count++;
      if (y - r - 1 >= 0 && tmp[(y - r - 1) * w + x]) count--;
      if (y >= 0) out[y * w + x] = count > 0 ? 1 : 0;
    }
  }
  return out;
}

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

/** 모델 입력 크기(모델 안에 고정돼 있다). */
export const MODEL_SIZE = 1024;

/** 원본(w0×h0)을 긴 변 MODEL_SIZE로 줄이고 가운데에 둘 때의 크기와 여백. 출력에서 같은 영역을 잘라 쓴다. */
export function fitBox(w0: number, h0: number): { w: number; h: number; left: number; top: number } {
  const w = h0 > w0 ? Math.round((MODEL_SIZE * w0) / h0) : MODEL_SIZE;
  const h = h0 > w0 ? MODEL_SIZE : Math.round((MODEL_SIZE * h0) / w0);
  return { w, h, left: Math.floor((MODEL_SIZE - w) / 2), top: Math.floor((MODEL_SIZE - h) / 2) };
}
