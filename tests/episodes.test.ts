// @vitest-environment jsdom
// 제타 "에피소드 변경" 창 읽기·시작하기(구조는 2026-12-03 실제 창 HTML을 줄인 것, Docs/ZetaDom.md).
import { describe, expect, it } from "vitest";
import { isBlocked } from "../src/frame/actions";
import { canChooseEpisode, openEpisodes, startEpisode } from "../src/frame/episodes";
import { readTranscript } from "../src/frame/reader";

const card = (title: string, subtitle: string) =>
  `<article aria-label="${title}"><div data-testid="intro-preview-scroll"><header><h3>${title}</h3><p class="body2">${subtitle}</p></header>
    <div><div><button type="button" aria-label="View image"><img src="https://image.zeta-ai.io/plot-intro-image/${title}"></button></div>
    <div class="flex"><div class="bg-gray-main"><svg></svg><div><div class="chat"><p><em>늦은 밤.</em></p></div></div></div></div>
    <div class="flex"><button type="button"><img src="https://image.zeta-ai.io/profile-image/eunchae"></button><div><div><span class="caption1">은채</span></div><div><div><div class="chat"><p><em>망설인다.</em>안녕하세요.</p></div></div></div></div></div></div>
  </div></article>`;
const dialog = (startTitle: string) => `<div><div role="dialog" aria-label="에피소드 전체 보기">
  <div><button type="button" aria-label="Close intro selection"><svg></svg></button><h3><span aria-hidden="true"><span></span><span></span></span></h3></div>
  <div><div class="overflow-x-auto">${card("밤에 찾아온 친구의 아내", "도박 빚에 쫓긴 친구가 사라졌다.")}${card("어느새 익숙해진 우리", "작은 변화가 찾아온다.")}</div>
  <button class="group">${startTitle}로 시작하기</button></div></div></div>`;

function setup(withDialog: boolean, userLine = false) {
  document.body.innerHTML = `<div role="log" aria-label="Chat messages">
      <div data-key="message-1" data-index="1"><div class="chat"><p><em>늦은 밤, 초인종이 울렸다.</em></p></div></div>
      ${userLine ? `<div data-key="message-2" data-index="2"><div class="ml-auto flex flex-row items-start"><div><span class="caption1">JR</span><div><div class="chat">안녕</div></div></div><button type="button"><img alt="JR" src="https://image.zeta-ai.io/profile-image/plot/1"></button></div></div>` : ""}
    </div>
    <button type="button">에피소드 변경</button>
    <div id="portal-container"><div data-testid="action-panel-pop-layer"></div>${withDialog ? dialog("밤에 찾아온 친구의 아내") : ""}</div>`;
  return document;
}

describe("에피소드 변경", () => {
  it("대화 시작 전이고 버튼이 있을 때만 고를 수 있다", () => {
    const doc = setup(false);
    expect(canChooseEpisode(doc, readTranscript(doc))).toBe(true);
    const started = setup(false, true);
    expect(canChooseEpisode(started, readTranscript(started))).toBe(false);
  });

  it("창의 카드에서 제목·한 줄 설명과 지금 골라진 에피소드를 읽는다", async () => {
    const result = await openEpisodes(setup(true));
    expect(result.items.map((e) => [e.title, e.subtitle])).toEqual([
      ["밤에 찾아온 친구의 아내", "도박 빚에 쫓긴 친구가 사라졌다."],
      ["어느새 익숙해진 우리", "작은 변화가 찾아온다."],
    ]);
    // 카드 안의 첫 이미지 → 서술 상자 → 캐릭터 말풍선 순서로 읽는다.
    const preview = result.items[0]!.preview;
    expect(preview.map((b) => b.kind)).toEqual(["image", "narrator", "character"]);
    const line = preview[2]!;
    expect(line.kind === "character" && [line.speaker, line.avatarUrl, line.paragraphs.map((p) => p.kind)]).toEqual([
      "은채",
      "https://image.zeta-ai.io/profile-image/eunchae",
      ["narration", "speech"],
    ]);
    expect(result.current).toBe(0);
  });

  it("에피소드 창은 미연시 화면을 내리지 않는다(다른 창은 내린다)", () => {
    expect(isBlocked(setup(true))).toBe(false);
  });

  it("시작하기 버튼이 고른 카드 제목일 때만 누르고, 오프닝이 바뀌면 성공", async () => {
    const doc = setup(true);
    const start = doc.querySelector<HTMLButtonElement>("button.group")!;
    start.addEventListener("click", () => {
      doc.querySelector(".chat em")!.textContent = "다른 오프닝";
    });
    expect(await startEpisode(doc, 0)).toBe(true);
  });

  it("창이 닫혀 있으면 다시 열고 시작한다", async () => {
    const doc = setup(false);
    const open = [...doc.querySelectorAll("button")].find((b) => b.textContent === "에피소드 변경")!;
    open.addEventListener("click", () => {
      doc.querySelector("#portal-container")!.insertAdjacentHTML("beforeend", dialog("밤에 찾아온 친구의 아내"));
      doc.querySelector("button.group")!.addEventListener("click", () => {
        doc.querySelector(".chat em")!.textContent = "다른 오프닝";
      });
    });
    expect(await startEpisode(doc, 0)).toBe(true);
  });
});
