// @vitest-environment jsdom
// 플롯 프로필 HTML(Docs/ZetaDom.md "플롯 프로필" 구조를 본뜬 가짜)을 읽고 로딩 연출 대본을 만드는지 검사한다.
import { describe, expect, it } from "vitest";
import { IntroSession } from "../src/top/intro";
import { profileImages, readPlotProfile } from "../src/top/plotProfile";

const html = `
  <img src="https://image.zeta-ai.io/plot-cover-image/p/cover.png?w=3840">
  <h3>테스트 플롯</h3>
  <a href="/ko/creators/u1"><img src="https://image.zeta-ai.io/user-profile-image/u1/icon.png?w=64"></a>
  <a href="/ko/creators/u1"><span>작가님</span><span>@writer</span></a>
  <div>
    <h3>소개</h3>
    <div>
      <div class="mx-auto"><img width="448" height="672" srcset="https://image.zeta-ai.io/plot-about-image/p/a.png?w=640 1x"></div>
      <div class="whitespace-pre-wrap">첫 소개 문장. *바람이 분다.*

둘째 단락.</div>
    </div>
    <div>
      <h3>캐릭터</h3>
      <div><div><button><img src="https://image.zeta-ai.io/profile-image-generation/u1/hana.png?w=384"></button></div>
        <div class="heading2">하나</div><div><p>◈ 나이: 22세
◈ 성격: 밝음</p></div></div>
      <div><div><button><img src="https://image.zeta-ai.io/profile-image/p/dul.png?w=384"></button></div>
        <div class="heading2">둘</div><div><p>◈ 나이: 21세</p></div></div>
    </div>
  </div>`;

describe("readPlotProfile", () => {
  const doc = new DOMParser().parseFromString(html, "text/html");
  const profile = readPlotProfile(doc, "p");

  it("제목·표지·제작자·소개·캐릭터를 읽고 이미지 주소는 원본으로 바꾼다", () => {
    expect(profile.title).toBe("테스트 플롯");
    expect(profile.coverUrl).toBe("https://image.zeta-ai.io/plot-cover-image/p/cover.png");
    expect(profile.creator).toEqual({ name: "작가님", iconUrl: "https://image.zeta-ai.io/user-profile-image/u1/icon.png" });
    expect(profile.intro.map((b) => b.kind)).toEqual(["image", "narrator"]);
    expect(profile.characters.map((c) => [c.name, c.description.length, c.imageUrls[0]])).toEqual([
      ["하나", 2, "https://image.zeta-ai.io/profile-image-generation/u1/hana.png"],
      ["둘", 1, "https://image.zeta-ai.io/profile-image/p/dul.png"],
    ]);
    expect(profileImages(profile)).toHaveLength(5);
  });

  it("타이틀 → 소개(이미지·글) → 등장인물 카드 한 장씩 순으로 진행한다", () => {
    const intro = new IntroSession(profile, "full");
    expect(intro.phase).toBe("title");
    intro.advance();
    expect(intro.phase).toBe("story");
    expect(intro.player.current?.kind).toBe("image");
    const cast: string[] = [];
    for (let i = 0; i < 40 && !intro.ended; i++) {
      if (intro.character && cast.at(-1) !== intro.character.name) cast.push(intro.character.name);
      intro.advance();
    }
    expect(intro.ended).toBe(true);
    expect(intro.startWhenReady).toBe(true); // 마지막 카드 뒤 다음 입력 = 시작
    expect(cast).toEqual(["하나", "둘"]);
    expect(intro.character?.name).toBe("둘"); // 끝나도 마지막 카드는 남아 있다
  });

  it("짧은 로딩(타이틀 생략)은 연출 없이 준비되는 대로 시작한다", () => {
    const intro = new IntroSession(profile, "quick");
    expect(intro.phase).toBe("loading");
    expect(intro.startWhenReady).toBe(true);
  });
});
