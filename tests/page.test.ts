// 주소 → 페이지 판별, 켜기 버튼 이름, 화면 내리기, 로딩 연출 판정표.
import { describe, expect, it } from "vitest";
import { introMode } from "../src/top/intro/introSession";
import { coveredByZeta, launcherLabel, pageFromPath } from "../src/top/page";

const PLOT = "0123abcd-0123-4567-89ab-0123456789ab";

describe("pageFromPath", () => {
  it("대화방·플롯 프로필·그 밖을 구분한다", () => {
    expect(pageFromPath("/ko/rooms/r1/extra")).toEqual({ kind: "room", path: "/rooms/r1" });
    expect(pageFromPath(`/ko/plots/${PLOT}/profile`)).toEqual({ kind: "profile", plotId: PLOT });
    expect(pageFromPath(`/ko/plots/${PLOT}`)).toEqual({ kind: "other" });
    expect(pageFromPath("/ko")).toEqual({ kind: "other" });
  });
});

describe("launcherLabel", () => {
  it("대화방은 꺼져 있을 때만, 프로필은 연출 중이 아닐 때만", () => {
    const room = { kind: "room", path: "/rooms/r1" } as const;
    const profile = { kind: "profile", plotId: PLOT } as const;
    expect(launcherLabel(room, false, false)).toBe("미연시 모드");
    expect(launcherLabel(room, true, false)).toBeNull();
    expect(launcherLabel(profile, true, false)).toBe("미연시로 시작");
    expect(launcherLabel(profile, true, true)).toBeNull();
    expect(launcherLabel({ kind: "other" }, false, false)).toBeNull();
  });
});

describe("coveredByZeta", () => {
  it("바깥 페이지의 창은 어디서든, 대화창의 창은 대화방에서만 화면을 내린다", () => {
    const room = { kind: "room", path: "/rooms/r1" } as const;
    const profile = { kind: "profile", plotId: PLOT } as const;
    expect(coveredByZeta(room, false, false)).toBe(false);
    expect(coveredByZeta(room, false, true)).toBe(true);
    expect(coveredByZeta(room, true, false)).toBe(true);
    expect(coveredByZeta(profile, true, false)).toBe(true);
    expect(coveredByZeta(profile, false, true)).toBe(false); // 떠난 방에 남은 값
  });
});

describe("introMode", () => {
  it("프로필에서 시작하면 타이틀부터, 타이틀 생략이면 준비할 것이 있을 때만 짧은 로딩", () => {
    expect(introMode("profile", false, false)).toBe("full");
    expect(introMode("profile", true, true)).toBe("quick");
    expect(introMode("profile", true, false)).toBeNull();
  });

  it("대화방에 바로 들어오면 준비할 것이 있을 때만", () => {
    expect(introMode("room", false, true)).toBe("full");
    expect(introMode("room", true, true)).toBe("quick");
    expect(introMode("room", false, false)).toBeNull();
  });
});
