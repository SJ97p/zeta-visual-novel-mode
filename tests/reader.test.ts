// @vitest-environment jsdom
// 제타 iframe DOM 구조(Docs/ZetaDom.md)를 본뜬 가짜 HTML로 리더를 검사한다. 대사는 지어낸 것이다.
import { describe, expect, it } from "vitest";
import { readTranscript } from "../src/frame/reader";

const character = (name: string, body: string) => `
  <div class="flex flex-row items-start gap-1.5 py-2 pr-[72px] pl-2">
    <button type="button"><img alt="${name}" src="https://image.zeta-ai.io/profile-image-generation/x/1"></button>
    <div class="flex min-w-0 flex-col gap-1">
      <div><span class="min-w-0 caption1 text-white/70">${name}</span></div>
      <div><div><div class="whitespace-pre-wrap text-white chat">${body}</div></div></div>
    </div>
  </div>`;

const user = (name: string, body: string) => `
  <div class="ml-auto flex flex-row items-start">
    <div><span class="caption1 text-primary-200/70">${name}</span>
      <div><div><div class="chat text-white">${body}</div></div></div></div>
    <button type="button"><img alt="${name}" src="https://image.zeta-ai.io/user-plot-chat-profile-image/x"></button>
  </div>`;

const narrator = (body: string) => `
  <div class="flex flex-row items-start px-2 py-3">
    <div class="message-context-menu-trigger"><div><div class="chat text-gray-200">${body}</div></div></div>
  </div>`;

const item = (index: number, inner: string) =>
  `<div data-index="${index}" data-key="message-MESSAGE-${100 - index}"><div class="relative flex flex-col">${inner}</div></div>`;

function doc(items: string, extra = "") {
  document.body.innerHTML = `
    <header><button data-testid="chat-header-profile"><span>테스트 방</span></button></header>
    <div role="log" aria-label="Chat messages">${items}</div>${extra}`;
  return document;
}

describe("readTranscript", () => {
  it("묘사(em)와 대사(일반 텍스트)를 단락으로 나누고, 한 줄 안에 섞이면 쪼갠다", () => {
    const t = readTranscript(
      doc(item(1, character("하나", `<p><em class="pr-1">문을 연다.</em></p><p>안녕? <strong>진짜</strong> 왔네</p><p><em>숨을 고르며</em> ...이제 볼래?</p>`))),
    );
    expect(t.roomTitle).toBe("테스트 방");
    const b = t.blocks[0]!;
    expect(b.kind).toBe("character");
    if (b.kind !== "character") return;
    expect(b.speaker).toBe("하나");
    expect(b.paragraphs.map((p) => p.kind)).toEqual(["narration", "speech", "narration", "speech"]);
    expect(b.paragraphs[1]!.runs).toEqual([
      { text: "안녕? ", strong: false },
      { text: "진짜", strong: true },
      { text: " 왔네", strong: false },
    ]);
    expect(b.paragraphs[3]!.runs[0]!.text).toBe("...이제 볼래?");
  });

  it("data-index 순서로 정렬하고 유저·서술·이미지 블록을 구분한다", () => {
    const t = readTranscript(
      doc(
        item(3, narrator(`<p><em>공기가 달라졌다.</em></p>`)) +
          item(1, `<div class="mx-auto"><button aria-label="View image"><img width="464" height="928" src="https://image.zeta-ai.io/plot-intro-image/a"></button></div>`) +
          item(2, user("JR", "그래 좋아")),
      ),
    );
    expect(t.blocks.map((b) => b.kind)).toEqual(["image", "user", "narrator"]);
    const img = t.blocks[0]!;
    if (img.kind === "image") expect(img.height / img.width).toBe(2);
  });

  it("한 메시지 안의 여러 화자 블록을 읽고, 재생성 슬라이드는 보이는 것만 읽는다", () => {
    const slides = `
      <div class="swiper"><div class="swiper-wrapper">
        <div class="swiper-slide swiper-slide-active">${character("하나", "<p>첫 마디</p>")}${narrator("<p><em>사이</em></p>")}${character("둘", "<p>둘째 마디</p>")}</div>
        <div class="swiper-slide swiper-slide-next">${character("하나", "<p>다른 후보</p>")}</div>
      </div></div>`;
    const t = readTranscript(doc(item(1, slides)));
    expect(t.blocks.map((b) => (b.kind === "character" ? b.speaker : b.kind))).toEqual(["하나", "narrator", "둘"]);
  });

  it("생성 중: 원문 별표를 해석하고, 아바타 없는 상자는 서술로 보고, generating을 켠다", () => {
    const streaming = `
      <div class="relative flex flex-col" data-streaming-reply="true">
        <div class="flex flex-row items-start px-2 py-3"><div><div class="chat text-gray-200"><p><em>공기가 무겁다.</em></p></div></div></div>
        <div class="flex flex-row items-start gap-1.5 py-2 pl-2">
          <button type="button"><img alt="둘" src="https://image.zeta-ai.io/profile-image/x"></button>
          <div><div><span class="caption1">둘</span></div><div><span class="chat text-white">*검을 든다.* 덤벼라 **지금**</span></div></div>
        </div>
      </div>`;
    const t = readTranscript(doc(item(1, streaming)));
    expect(t.generating).toBe(true);
    expect(t.blocks.map((b) => b.kind)).toEqual(["narrator", "character"]);
    const b = t.blocks[1]!;
    if (b.kind !== "character") return;
    expect(b.paragraphs.map((p) => p.kind)).toEqual(["narration", "speech"]);
    expect(b.paragraphs[1]!.runs).toEqual([
      { text: "덤벼라 ", strong: false },
      { text: "지금", strong: true },
    ]);
  });

  it("메시지 항목 바깥의 생성 중 답변 컨테이너도 맨 뒤에 읽는다", () => {
    const outside = `<div class="relative flex flex-col" data-streaming-reply="true">
        <div class="flex flex-row items-start gap-1.5 py-2 pl-2">
          <button type="button"><img alt="둘" src="https://image.zeta-ai.io/profile-image/x"></button>
          <div><div><span class="caption1">둘</span></div><div><span class="chat">*검을 든다.* 덤벼</span></div></div>
        </div></div>`;
    const t = readTranscript(doc(item(1, character("하나", "<p>먼저 말함.</p>")), outside));
    expect(t.generating).toBe(true);
    expect(t.blocks.map((b) => (b.kind === "character" ? b.speaker : b.kind))).toEqual(["하나", "둘"]);
  });

  it("저장 전 내 말(pending-user-message)과 이번 접속에서 받은 답(local-reply-N)도 순서대로 읽는다", () => {
    // 실제 기록(2026-12-04): 답은 생성이 끝나도 message-가 아니라 local-reply-N 키로 남고, 보낸 직후 내 말은 pending-user-message다.
    const row = (index: number, key: string, inner: string) => `<div data-index="${index}" data-key="${key}"><div>${inner}</div></div>`;
    const t = readTranscript(
      doc(
        row(22, "message-MESSAGE-5", user("JR", "<p>수건은 거기 있어요.</p>")) +
          row(23, "local-reply-3", character("은채", "<p>고개를 끄덕인다.</p>")) +
          row(24, "pending-user-message", user("JR", "<p><em>은채를 기다린다</em></p>")),
      ),
    );
    expect(t.blocks.map((b) => [b.kind, b.id])).toEqual([
      ["user", "message-MESSAGE-5#0"],
      ["character", "local-reply-3#0"],
      ["user", "pending-user-message#0"],
    ]);
  });

  it("제작자 프로필을 고른 유저(아바타가 캐릭터 형식)도 오른쪽 정렬 행이면 유저다", () => {
    const row = `<div class="ml-auto flex flex-row items-start"><div><span class="caption1">JR</span><div><div class="chat">가자</div></div></div>
      <button type="button"><img alt="JR" src="https://image.zeta-ai.io/profile-image/plot/1"></button></div>`;
    expect(readTranscript(doc(item(1, row))).blocks[0]!.kind).toBe("user");
  });

  it("해석하지 못한 항목은 unknown으로 남긴다", () => {
    const t = readTranscript(doc(item(1, `<div><h2>퀘스트가 갱신되었어요</h2></div>`)));
    expect(t.blocks).toEqual([{ kind: "unknown", id: "message-MESSAGE-99", text: "퀘스트가 갱신되었어요" }]);
  });

  it("맨 앞 안내 행(first-guide)은 대사로 읽지 않는다", () => {
    const guide = `<div data-index="0" data-key="first-guide"><p>답변은 모두 AI가 생성한 내용이에요</p></div>`;
    const t = readTranscript(doc(guide + item(1, character("하나", "<p>안녕.</p>"))));
    expect(t.blocks.map((b) => b.kind)).toEqual(["character"]);
  });

  it("첫 장면의 프로필 선택 화면은 대사로 읽지 않는다", () => {
    const t = readTranscript(doc(item(1, `<div><h2>프로필을 선택하세요</h2><button>선택</button></div>`)));
    expect(t.blocks).toEqual([]);
  });
});
