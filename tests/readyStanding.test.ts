// 스탠딩 주소 표: 처음엔 "아직", 준비가 끝나면 주소, 누끼 실패 → 원본, 둘 다 실패 → 그림 없음.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { getCutout } from "../src/top/images/cutout";
import { preload } from "../src/top/images/preload";
import { readyStanding } from "../src/top/images/readyStanding";

vi.mock("../src/top/images/cutout", () => ({ getCutout: vi.fn() }));
vi.mock("../src/top/images/preload", () => ({ preload: vi.fn() }));

// 표는 모듈 안에 남으므로 테스트마다 다른 주소를 쓴다.
const settle = () => new Promise((r) => setTimeout(r, 0));

describe("readyStanding", () => {
  beforeEach(() => {
    vi.mocked(getCutout).mockReset();
    vi.mocked(preload).mockReset();
  });

  it("처음 물으면 아직(undefined), 준비가 끝나면 원본 주소를 답한다", async () => {
    vi.mocked(preload).mockResolvedValue(true);
    expect(readyStanding("a.png", "portrait")).toBeUndefined();
    await settle();
    expect(readyStanding("a.png", "portrait")).toBe("a.png");
    expect(getCutout).not.toHaveBeenCalled();
  });

  it("고품질이면 누끼 결과를 답한다", async () => {
    vi.mocked(getCutout).mockResolvedValue("data:cut");
    readyStanding("b.png", "cutout");
    await settle();
    expect(readyStanding("b.png", "cutout")).toBe("data:cut");
  });

  it("누끼가 실패하면 원본, 원본도 못 받으면 그림 없음(null)", async () => {
    vi.mocked(getCutout).mockResolvedValue(null);
    vi.mocked(preload).mockImplementation(async (url) => url === "c.png");
    readyStanding("c.png", "cutout");
    readyStanding("d.png", "cutout");
    await settle();
    expect(readyStanding("c.png", "cutout")).toBe("c.png");
    expect(readyStanding("d.png", "cutout")).toBeNull();
  });

  it("같은 그림·품질은 한 번만 준비하고, 품질이 다르면 따로 준비한다", async () => {
    vi.mocked(getCutout).mockResolvedValue("data:cut");
    vi.mocked(preload).mockResolvedValue(true);
    readyStanding("e.png", "cutout");
    readyStanding("e.png", "cutout");
    readyStanding("e.png", "portrait");
    await settle();
    expect(getCutout).toHaveBeenCalledTimes(1);
    expect(preload).toHaveBeenCalledTimes(1);
    expect(readyStanding("e.png", "portrait")).toBe("e.png");
  });
});
