import { describe, expect, it } from "vitest";
import type { Block, Transcript } from "../src/shared/transcript";
import { Player } from "../src/script/player";

const said = (id: string, speaker: string, text: string, user = false): Block => ({
  kind: user ? "user" : "character",
  id,
  speaker,
  avatarUrl: null,
  paragraphs: [{ kind: "speech", runs: [{ text, strong: false }] }],
});
const t = (blocks: Block[], generating = false): Transcript => ({ roomTitle: "", blocks, generating });

describe("Player", () => {
  it("마지막 유저 메시지 다음부터 재생하고, 클릭으로 완성 → 다음 줄 → 끝나면 입력 차례", () => {
    const p = new Player();
    p.update(t([said("1", "하나", "옛날 얘기."), said("2", "JR", "응.", true), said("3", "하나", "안녕. 반가워.")]));
    expect(p.current).toMatchObject({ kind: "text", runs: [{ text: "안녕." }] });
    expect(p.phase).toBe("typing");
    p.advance(); // 즉시 완성
    expect(p.phase).toBe("shown");
    p.advance(); // 다음 문장
    expect(p.current).toMatchObject({ runs: [{ text: "반가워." }] });
    p.tick(10_000);
    expect(p.phase).toBe("shown");
    p.advance();
    expect(p.phase).toBe("input");
  });

  it("시간이 흐르면 한 글자씩 나오고, Auto면 출력 뒤 저절로 넘어간다", () => {
    const p = new Player();
    p.update(t([said("1", "하나", "가나다라. 마바.")]));
    p.tick(50); // 40자/초 → 50ms에 2글자
    expect(p.typed).toBe(2);
    p.setAuto(true);
    p.tick(1000);
    expect(p.phase).toBe("shown");
    p.tick(5000);
    expect(p.current).toMatchObject({ runs: [{ text: "마바." }] });
  });

  it("생성 중인 마지막 줄은 다 나와도 완료로 보지 않고, 글이 더 들어오면 이어서 타이핑한다", () => {
    const p = new Player();
    p.update(t([said("1", "JR", "가자.", true)]));
    expect(p.phase).toBe("input");

    p.update(t([said("1", "JR", "가자.", true), said("2", "하나", "그래")], true)); // 새 답변 생성 시작
    expect(p.current).toMatchObject({ runs: [{ text: "그래" }] });
    p.tick(10_000);
    expect(p.phase).toBe("typing"); // 아직 생성 중이라 대기

    p.update(t([said("1", "JR", "가자.", true), said("2", "하나", "그래 가자")], true));
    expect(p.current).toMatchObject({ runs: [{ text: "그래 가자" }] });
    p.update(t([said("1", "JR", "가자.", true), said("2", "하나", "그래 가자.")], false)); // 생성 끝
    p.tick(10_000);
    expect(p.phase).toBe("shown");
    p.advance();
    expect(p.phase).toBe("input");
  });

  it("보낸 직후 답이 아직 안 보여도 입력창을 띄우지 않고 기다린다", () => {
    const p = new Player();
    p.update(t([said("1", "하나", "안녕.")]));
    p.advance();
    p.advance();
    expect(p.phase).toBe("input");
    p.expectReply();
    expect(p.phase).toBe("waiting");
    p.update(t([said("1", "하나", "안녕."), said("2", "JR", "응.", true)])); // 내 메시지만 들어오고 생성 시작 전
    p.advance();
    p.advance();
    expect(p.phase).toBe("waiting");
    p.update(t([said("1", "하나", "안녕."), said("2", "JR", "응.", true), said("3", "하나", "그래")], true)); // 생성 시작
    expect(p.current).toMatchObject({ runs: [{ text: "그래" }] });
    p.update(t([said("1", "하나", "안녕."), said("2", "JR", "응.", true), said("3", "하나", "그래.")])); // 생성 끝
    p.advance();
    p.advance();
    expect(p.phase).toBe("input");
  });

  it("보낸 메시지가 대화에 안 들어오면(결제 창 등으로 막힘) 8초 뒤 전송 실패로 보고 입력 차례로 돌린다", () => {
    const p = new Player();
    p.update(t([said("1", "하나", "안녕.")]));
    p.advance();
    p.advance();
    p.expectReply();
    p.tick(7_000);
    expect(p.phase).toBe("waiting");
    p.tick(2_000);
    expect(p.phase).toBe("input");
    expect(p.takeSendFailure()).toBe(true);
    expect(p.takeSendFailure()).toBe(false); // 한 번만 알린다
  });

  it("제타 창이 떠서 failSend를 부르면 바로 입력 차례. 내 메시지가 이미 들어왔으면 실패로 보지 않는다", () => {
    const p = new Player();
    p.update(t([said("1", "하나", "안녕.")]));
    p.advance();
    p.advance();
    p.expectReply();
    p.failSend();
    expect(p.phase).toBe("input");

    p.expectReply();
    p.update(t([said("1", "하나", "안녕."), said("2", "JR", "응.", true)]));
    p.failSend(); // 이미 전송됨 → 무시
    expect(p.takeSendFailure()).toBe(true); // 앞의 실패 한 번만 남아 있다
    expect(p.waitingForSend).toBe(false);
  });

  it("입력 차례에서 유저가 보낸 줄이 생기면 그 줄부터 재생한다", () => {
    const p = new Player();
    p.update(t([said("1", "하나", "안녕.")]));
    p.advance();
    p.advance();
    expect(p.phase).toBe("input");
    p.update(t([said("1", "하나", "안녕."), said("2", "JR", "나도 안녕.", true)], true));
    expect(p.current).toMatchObject({ speaker: { isUser: true } });
  });
});
