import { describe, expect, it } from "vitest";
import type { Block, Transcript } from "../src/zeta/transcript";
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

  it("생성 중인 줄은 글이 띄엄띄엄 들어와도 멈췄다 찍지 않고, 생성이 끝나면 원래 속도로 찍는다", () => {
    const text = "창가에 기대선 채 한참 말이 없다가 손끝으로 유리를 천천히 문지른다";
    const p = new Player();
    let got = 4;
    p.update(t([said("1", "하나", text.slice(0, got))], true));
    let still = 0;
    let longest = 0;
    for (let ms = 10; got < text.length; ms += 10) {
      const before = p.typed;
      p.tick(10);
      still = p.typed === before ? still + 10 : 0;
      longest = Math.max(longest, still);
      if (ms % 200 === 0) p.update(t([said("1", "하나", text.slice(0, (got += 4)))], true)); // 0.2초마다 4글자씩
    }
    expect(longest).toBeLessThan(150);

    p.update(t([said("1", "하나", text)]));
    const left = text.length - p.typed;
    p.tick(left * 25 + 1); // 초당 40자
    expect(p.phase).toBe("shown");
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

  it("가상 스크롤로 오래된 내 말이 목록에서 빠져도(개수가 그대로여도) 새 내 말이 들어오면 전송된 것으로 본다", () => {
    const p = new Player();
    p.update(t([said("1", "JR", "처음 한 말.", true), said("2", "은채", "그렇군요.")]));
    p.advance();
    p.advance();
    p.expectReply();
    // 오래된 내 말(1)은 빠지고 새 내 말(3)이 들어옴 → 내 말 개수는 1개 그대로
    p.update(t([said("2", "은채", "그렇군요."), said("3", "JR", "네… 아무말도…", true)]));
    expect(p.waitingForSend).toBe(false);
    p.tick(9_000);
    expect(p.takeSendFailure()).toBe(false); // 보냈던 글을 입력창에 되돌리지 않는다
  });

  it("답변이 생성 중 임시 칸에서 정식 메시지로 바뀌어도(블록 id가 바뀌어도) 보던 줄 그대로 이어 간다", () => {
    const p = new Player();
    const user = said("u1", "JR", "그럴게요. 일단 푹 쉬시죠..", true);
    const old = said("m1", "은채", "감사합니다.");
    p.update(t([old, user, said("streaming-0#0", "은채", "감사합니다. 진짜로. 저쪽이 제가 쓸 방이에요?")], true));
    // 재생은 마지막 내 말 다음(답변 첫 줄 "감사합니다.")부터. 예전 메시지에도 같은 글이 있다.
    const seen = p.current;
    expect(p.index).toBe(3); // 0 예전 말, 1·2 내 말(두 문장), 3 답변 첫 줄
    // 생성 끝: 같은 글이 정식 메시지 id로 바뀜
    p.update(t([old, user, said("message-9#0", "은채", "감사합니다. 진짜로. 저쪽이 제가 쓸 방이에요?")]));
    expect(p.current?.id).toBe(seen?.id);
    expect(p.index).toBe(3); // 예전 메시지의 "감사합니다."(0번)로 튀지 않는다
  });

  it("바뀌는 사이 한 순간 답이 통째로 빠졌다 돌아와도 앞쪽 줄로 물러나 다시 출력하지 않는다", () => {
    const p = new Player();
    const user = said("u1", "JR", "응.", true);
    const reply = (id: string) => said(id, "은채", "하나. 둘. 셋.");
    p.update(t([said("m0", "은채", "처음."), user, reply("streaming-0#0")], true));
    p.advance();
    p.advance();
    p.advance();
    p.advance();
    p.advance(); // "셋."
    expect(p.current).toMatchObject({ runs: [{ text: "셋." }] });
    p.update(t([said("m0", "은채", "처음."), user])); // 임시 칸은 사라지고 정식 메시지는 아직
    p.update(t([said("m0", "은채", "처음."), user, reply("message-9#0")]));
    expect(p.current).toMatchObject({ runs: [{ text: "셋." }] });
  });

  it("실제 기록 재현: 내 말·답의 키가 pending→message, local-reply로 바뀌어도 전송 실패로 보지 않고 내 말을 다시 보여 주지 않는다", () => {
    const p = new Player();
    const old = [said("message-1#0", "JR", "수건은 거기 있어요.", true), said("local-reply-3#0", "은채", "끄덕인다.")];
    p.update(t(old));
    p.advance();
    p.advance();
    expect(p.phase).toBe("input");
    p.expectReply();

    // 보낸 직후: 내 말은 pending-user-message, 답은 local-reply-4 안에서 생성 중
    const mine = (key: string) => said(key, "JR", "은채를 기다린다.", true);
    p.update(t([...old, mine("pending-user-message#0"), said("local-reply-4#0", "은채", "문이 열린다.")], true));
    expect(p.waitingForSend).toBe(false);
    p.tick(9_000); // 생성이 8초를 넘겨도
    expect(p.takeSendFailure()).toBe(false); // 입력창에 보낸 글을 되돌리지 않는다
    p.update(t([...old, mine("pending-user-message#0"), said("local-reply-4#0", "은채", "문이 열린다. 은채가 나온다.")], true));
    expect(p.current).toMatchObject({ speaker: { isUser: true } }); // 내 말부터 재생
    p.advance(); // 내 말 완성
    p.advance(); // "문이 열린다."
    p.advance(); // 완성
    p.advance(); // "은채가 나온다."
    expect(p.current).toMatchObject({ runs: [{ text: "은채가 나온다." }] });

    // 생성 끝: 내 말은 저장되어 message- 키로 바뀌고 답은 local-reply-4 그대로
    p.update(t([...old, mine("message-2#0"), said("local-reply-4#0", "은채", "문이 열린다. 은채가 나온다.")]));
    expect(p.current).toMatchObject({ runs: [{ text: "은채가 나온다." }] });
    expect(p.waitingForSend).toBe(false);
  });

  it("jumpTo: 고른 줄부터 다시 재생하고, 끝까지 가면 입력 차례로 돌아온다", () => {
    const p = new Player();
    p.update(t([said("1", "하나", "처음."), said("2", "JR", "응.", true), said("3", "하나", "끝.")]));
    expect(p.index).toBe(2);
    p.jumpTo(0);
    expect(p.index).toBe(0);
    expect(p.phase).toBe("typing");
    for (let i = 0; i < 6; i++) p.advance();
    expect(p.phase).toBe("input");
    p.jumpTo(99); // 범위 밖은 무시
    expect(p.phase).toBe("input");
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
