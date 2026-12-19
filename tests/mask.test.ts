import { describe, expect, it } from "vitest";
import { fitBox, isUsableCutout, mainComponent, refineMask } from "../src/cutout/mask";

/** w×h 격자에 사각형(x0,y0,x1,y1 포함) 영역을 value로 채운다. */
function grid(w: number, h: number, rects: [number, number, number, number, number][], fill = 0): Float32Array {
  const a = new Float32Array(w * h).fill(fill);
  for (const [x0, y0, x1, y1, v] of rects) for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) a[y * w + x] = v;
  return a;
}

describe("refineMask", () => {
  it("배경의 옅은 값(반투명 잔상)은 완전 투명, 확실한 인물은 불투명", () => {
    const w = 100;
    const alpha = refineMask(grid(w, 100, [[30, 20, 70, 99, 0.98]], 0.1), w, 100);
    expect(alpha[50 * w + 5]).toBe(0); // 잔상(0.1) 제거
    expect(alpha[60 * w + 50]).toBe(255);
  });

  it("인물이 둘이면 크고 가운데에 가까운 하나만 남긴다", () => {
    const w = 200;
    const soft = grid(w, 100, [
      [80, 10, 130, 99, 1], // 가운데 큰 인물
      [2, 50, 20, 99, 1], // 왼쪽 가장자리 작은 인물
    ]);
    const keep = mainComponent(soft, w, 100);
    expect(keep[60 * w + 100]).toBe(1);
    expect(keep[70 * w + 10]).toBe(0);
  });

  it("왼쪽·오른쪽·위 테두리에 닿은 부분은 서서히 투명해지고, 아래 테두리는 그대로", () => {
    const w = 100;
    const alpha = refineMask(grid(w, 100, [[0, 0, 99, 99, 1]]), w, 100);
    expect(alpha[50 * w + 0]).toBe(0); // 왼쪽 끝
    expect(alpha[0 * w + 50]).toBe(0); // 위 끝
    expect(alpha[99 * w + 50]).toBe(255); // 아래 끝은 유지
  });
});

describe("isUsableCutout", () => {
  const usable = (rects: [number, number, number, number, number][], fill = 0) => isUsableCutout(refineMask(grid(200, 200, rects, fill), 200, 200));

  it("인물이 알맞게 남으면 쓴다", () => {
    expect(usable([[50, 40, 150, 199, 1]])).toBe(true);
  });

  it("인물을 못 찾았거나 작은 조각만 남으면 쓰지 않는다", () => {
    expect(usable([], 0.1)).toBe(false);
    expect(usable([[95, 95, 105, 105, 1]])).toBe(false);
  });

  it("배경까지 전부 남으면 쓰지 않는다", () => {
    expect(usable([], 1)).toBe(false);
  });
});

describe("fitBox", () => {
  it("긴 변을 1024로 맞추고 가운데에 둔다", () => {
    expect(fitBox(1024, 1024)).toEqual({ w: 1024, h: 1024, left: 0, top: 0 });
    expect(fitBox(768, 1024)).toEqual({ w: 768, h: 1024, left: 128, top: 0 });
    expect(fitBox(2048, 1152)).toEqual({ w: 1024, h: 576, left: 0, top: 224 });
  });
});
