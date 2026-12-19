import { describe, expect, it } from "vitest";
import type { Block, Transcript } from "../src/zeta/transcript";
import { emotionOf } from "../src/script/emotion";
import { splitSentences, toLines, toSpeaker, type Line } from "../src/script/lines";
import { backgroundAt } from "../src/script/scene";
import { stageAt } from "../src/script/stage";

const plain = (text: string) => [{ text, strong: false }];
const said = (id: string, speaker: string, text: string, user = false): Block => ({
  kind: user ? "user" : "character",
  id,
  speaker,
  avatarUrl: `https://image.zeta-ai.io/profile-image/${speaker}.png?w=64`,
  paragraphs: [{ kind: "speech", runs: plain(text) }],
});
const transcript = (blocks: Block[]): Transcript => ({ roomTitle: "", blocks, generating: false });

describe("splitSentences", () => {
  it("끝맺음 기호 뒤에서 자르고 이어진 기호(?!, ...)는 묶는다", () => {
    const s = splitSentences(plain("뭐야?! 진짜... 왔네. 좋아~ 가자"));
    expect(s.map((r) => r.map((x) => x.text).join(""))).toEqual(["뭐야?!", "진짜...", "왔네.", "좋아~", "가자"]);
  });

  it("닫는 따옴표는 앞 문장에 붙이고, 강조 경계는 유지한다", () => {
    const s = splitSentences([
      { text: '"가자!" 그리고 ', strong: false },
      { text: "지금", strong: true },
      { text: " 당장.", strong: false },
    ]);
    expect(s[0]).toEqual([{ text: '"가자!"', strong: false }]);
    expect(s[1]).toEqual([
      { text: "그리고 ", strong: false },
      { text: "지금", strong: true },
      { text: " 당장.", strong: false },
    ]);
  });
});

describe("emotionOf", () => {
  it("대사: 기호에서 가장 강한 규칙 하나만 고른다", () => {
    expect(emotionOf("뭐라고?!", "speech")).toBe("flash");
    expect(emotionOf("꺼져!!", "speech")).toBe("shake");
    expect(emotionOf("안녕!", "speech")).toBe("pop");
    expect(emotionOf("그게… 있잖아", "speech")).toBe("slow");
    expect(emotionOf("좋아~", "speech")).toBe("wave");
    expect(emotionOf("그래.", "speech")).toBe("none");
    expect(emotionOf("깜짝 놀랐어.", "speech")).toBe("none"); // 단어는 묘사에서만 본다
  });

  it.each([
    ["깜짝 놀라 어깨를 움츠린다.", "flash"],
    ["놀란 눈으로 쳐다본다.", "flash"],
    ["버럭 소리를 지른다.", "shake"],
    ["소리를 빽 질렀다.", "shake"],
    ["주먹을 불끈 쥔다.", "pop"],
    ["고개를 푹 숙인다.", "slow"],
    ["한숨을 내쉰다.", "slow"],
    ["환하게 웃는다.", "wave"],
    ["옅은 미소를 짓는다.", "wave"],
    ["문을 연다!", "none"], // 기호는 대사에서만 본다
  ])("묘사의 단어: %s → %s", (text, emotion) => {
    expect(emotionOf(text, "narration")).toBe(emotion);
  });

  it.each(["비웃는다.", "코웃음을 친다.", "쓴웃음을 짓는다.", "웃음기 없는 얼굴.", "미소녀가 서 있다.", "놀라운 솜씨다.", "그를 깜짝 놀라게 한다.", "한숨도 못 잤다."])("겹치는 말은 빼고 본다: %s", (text) => {
    expect(emotionOf(text, "narration")).toBe("none");
  });

  it.each(["전혀 놀라지 않는다.", "웃지 못했다.", "미소를 짓지 않는다.", "고개를 숙이지 않았다.", "움찔하지도 않는다."])("하지 않은 행동은 뺀다: %s", (text) => {
    expect(emotionOf(text, "narration")).toBe("none");
  });
});

describe("toLines", () => {
  it("이미지 원본 주소를 쓰고, 세로로 긴 이미지를 표시하고, 묘사에는 감정 연출을 넣지 않는다", () => {
    const lines = toLines(
      transcript([
        { kind: "image", id: "i", url: "https://x/a.png?w=750", width: 464, height: 928 },
        { kind: "narrator", id: "n", paragraphs: [{ kind: "narration", runs: plain("쾅! 문이 열린다.") }] },
        said("c", "하나", "안녕!"),
      ]),
    );
    expect(lines[0]).toEqual({ kind: "image", id: "i", url: "https://x/a.png", tall: true });
    expect(lines.slice(1).map((l) => (l.kind === "text" ? [l.style, l.emotion] : l.kind))).toEqual([
      ["narration", "none"],
      ["narration", "none"],
      ["speech", "pop"],
    ]);
    const last = lines[3]!;
    if (last.kind === "text") expect(last.speaker?.imageUrl).toBe("https://image.zeta-ai.io/profile-image/하나.png");
  });
});

describe("toLines 인물 움직임", () => {
  it("인물의 대사와 묘사에는 움직임이 있고, 화자 없는 상황 서술에는 없다", () => {
    const lines = toLines(
      transcript([
        {
          kind: "character",
          id: "c",
          speaker: "하나",
          avatarUrl: null,
          paragraphs: [
            { kind: "narration", runs: plain("깜짝 놀란다.") },
            { kind: "speech", runs: plain("뭐라고?!") },
          ],
        },
        { kind: "narrator", id: "n", paragraphs: [{ kind: "narration", runs: plain("모두가 깜짝 놀란다.") }] },
      ]),
    );
    expect(lines.map((l) => (l.kind === "text" ? [l.emotion, l.motion] : l.kind))).toEqual([
      ["none", "flash"],
      ["flash", "flash"],
      ["none", "none"],
    ]);
  });
});

describe("backgroundAt(장면 공용 배경)", () => {
  const narr = (id: string, text: string): Block => ({ kind: "narrator", id, paragraphs: [{ kind: "narration", runs: plain(text) }] });
  const lines = toLines(
    transcript([
      narr("1", "둘은 체육관에서 마주쳤다."),
      narr("2", "어느새 노을이 졌다."),
      { kind: "image", id: "i", url: "https://x/cg.png", width: 800, height: 450 },
      narr("3", "늦은 밤, 둘은 교실로 돌아왔다."),
      narr("4", "그는 낮은 목소리로 말했다."),
    ]),
  );

  it("장소 단서는 다음 단서까지 유지하고 시간 단서로 시간대를 바꾼다", () => {
    expect(backgroundAt(lines, 0)).toEqual({ kind: "place", place: "gym", time: "day" });
    expect(backgroundAt(lines, 1)).toEqual({ kind: "place", place: "gym", time: "evening" });
  });

  it("대화 속 이미지와 장소 단서 중 나중에 나온 쪽을 쓴다", () => {
    expect(backgroundAt(lines, 2)).toEqual({ kind: "image", url: "https://x/cg.png" });
    expect(backgroundAt(lines, 3)).toEqual({ kind: "place", place: "classroom", time: "night" });
  });

  it("'낮은'처럼 겹치는 말은 시간 단서로 보지 않는다", () => {
    expect(backgroundAt(lines, 4)).toEqual({ kind: "place", place: "classroom", time: "night" });
  });

  it("단서가 없으면 대본의 첫 이미지, 그것도 없으면 none", () => {
    expect(backgroundAt(toLines(transcript([narr("1", "조용했다.")])), 0)).toEqual({ kind: "none" });
  });
});

describe("toSpeaker", () => {
  it("그림은 원본 주소로 바꾸고, 직접 만든 유저 프로필 그림만 누끼 전용으로 표시한다", () => {
    const made = toSpeaker("JR", "https://image.zeta-ai.io/user-plot-chat-profile-image/u1?w=64", true);
    expect([made.imageUrl, made.cutoutOnly]).toEqual(["https://image.zeta-ai.io/user-plot-chat-profile-image/u1", true]);
    const picked = toSpeaker("하나", "https://image.zeta-ai.io/profile-image/p/a.png?w=64", true);
    expect([picked.imageUrl, picked.cutoutOnly]).toEqual(["https://image.zeta-ai.io/profile-image/p/a.png", false]);
    expect(toSpeaker("둘", null, false)).toEqual({ name: "둘", imageUrl: null, cutoutOnly: false, isUser: false });
  });

  it("제타 기본 아이콘은 그림 없음으로 보고, 처음 보는 형식의 유저 그림도 누끼 전용으로 본다", () => {
    const icon = "https://image.zeta-ai.io/user-chat-profile-image/default-profile-light.png?w=96";
    expect(toSpeaker("JR", icon, true)).toMatchObject({ imageUrl: null, cutoutOnly: false });
    expect(toSpeaker("셋", icon, false).imageUrl).toBeNull();
    expect(toSpeaker("JR", "https://image.zeta-ai.io/user-chat-profile-image/u1.png", true).cutoutOnly).toBe(true);
    expect(toSpeaker("JR", "https://image.zeta-ai.io/profile-image-generation/u/a.png", true).cutoutOnly).toBe(false);
  });
});

describe("stageAt", () => {
  const lines: Line[] = toLines(
    transcript([said("1", "하나", "안녕."), said("2", "JR", "응.", true), said("3", "하나", "뭐해."), said("4", "둘", "나도 왔어.")]),
  );

  it("두 명이 주고받으면 양옆(유저 왼쪽), 말하는 쪽이 active", () => {
    const s = stageAt(lines, 2);
    expect(s).toMatchObject({ mode: "pair", left: { name: "JR" }, right: { name: "하나" }, active: "right" });
  });

  it("최근에 세 명이 섞이면 지금 화자 한 명을 가운데", () => {
    expect(stageAt(lines, 3)).toMatchObject({ mode: "center", speaker: { name: "둘" } });
  });

  it("캐릭터끼리 주고받을 때 자리가 말할 때마다 바뀌지 않는다", () => {
    const ab = toLines(transcript([said("1", "가", "a."), said("2", "나", "b."), said("3", "가", "c."), said("4", "나", "d.")]));
    for (const i of [1, 2, 3]) expect(stageAt(ab, i)).toMatchObject({ mode: "pair", left: { name: "가" }, right: { name: "나" } });
  });
});
