// @vitest-environment jsdom
// 플롯 프로필 HTML(Docs/ZetaDom.md "플롯 프로필" 구조를 본뜬 가짜)을 읽고 로딩 연출 대본을 만드는지 검사한다.
import { describe, expect, it } from "vitest";
import { IntroSession } from "../src/top/intro/introSession";
import { findFollowButton, pluginsFromData, profileImages, readPlotProfile, readRich, richText, type RichNode } from "../src/top/plot/plotProfile";
import { sanitizeSvg } from "../src/top/screen/sanitizeSvg";

const html = `
  <img src="https://image.zeta-ai.io/plot-cover-image/p/cover.png?w=3840">
  <div class="header">
    <div>테스트 플롯</div>
    <div><p>한 줄 소개입니다</p></div>
    <div><a href="/ko/search?keyword=%23a">#로맨스</a><a href="/ko/search?keyword=%23b">#일상</a></div>
    <div><div class="rounded-6">언리밋</div><div class="rounded-6"><svg viewBox="0 0 16 16"><path d="M1 1h14v10H5l-4 4z"/></svg><span>8.0만</span></div><div class="rounded-6">댓글 7</div></div>
    <div><div class="like-row">♥ 35</div></div>
    <div><div class="wrap">
      <div class="rounded-6"><div data-sentry-component="PluginIcon"><svg viewBox="0 0 24 24"><rect/></svg></div><span>웹툰</span></div>
      <div class="rounded-6"><div data-sentry-component="PluginIcon"><svg viewBox="0 0 24 24"><path/></svg></div><span>BGM</span></div>
    </div></div>
    <div>
      <a href="/ko/creators/u1"><img src="https://image.zeta-ai.io/user-profile-image/u1/icon.png?w=64"></a>
      <div><a href="/ko/creators/u1"><span>작가님</span><span>@writer</span></a><span>Contest Winner</span></div>
      <button>팔로우</button>
    </div>
  </div>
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
      <button class="rounded-12"><div class="row"><img src="https://image.zeta-ai.io/user-chat-profile-image/default-profile-light.png?w=96"><div class="heading2">셋</div></div>
        <div><p>기본정보
#나이: 26
#직업: 회사원</p></div></button>
    </div>
  </div>`;

describe("플러그인 칩 보조 읽기·SVG 정리", () => {
  it("서버 데이터의 첫 plugins 배열(이 플롯)을 칩 이름으로 바꾸고, 모르는 id는 뺀다", () => {
    const html = String.raw`\"mode\":\"STORY_CHAT\",\"plugins\":[\"zetagram\",\"unknown-x\",\"phone-peek\"]},{\"plugins\":[\"dream\"]}`;
    expect(pluginsFromData(html)).toEqual([
      { text: "제타그램", icon: null },
      { text: "휴대폰 몰래 보기", icon: null },
    ]);
  });

  it("SVG에서 script·이벤트 속성·링크를 지우고, SVG가 아니면 null", () => {
    const svg = sanitizeSvg(`<svg xmlns="http://www.w3.org/2000/svg" onload="x()"><script>x()</script><a href="https://evil"><path d="M0 0"/></a><path d="M1 1"/></svg>`);
    expect(svg?.getAttribute("onload")).toBeNull();
    expect(svg?.querySelector("script, a")).toBeNull();
    expect(svg?.querySelectorAll("path").length).toBe(1);
    expect(sanitizeSvg("<div>no</div>")).toBeNull();
  });
});

describe("readRich(캐릭터 설명 서식)", () => {
  it("단락·인용 상자·굵게는 남기고, div·span 껍데기와 속성은 버린다", () => {
    const el = new DOMParser().parseFromString(
      `<div><p>기본정보</p><blockquote class="x"><div class="bar"></div><div><p><strong class="b" onclick="x()"># 이름:</strong> 서이안</p></div></blockquote></div>`,
      "text/html",
    ).body.firstElementChild!;
    expect(readRich(el)).toEqual([
      { tag: "p", children: ["기본정보"] },
      { tag: "blockquote", children: [{ tag: "p", children: [{ tag: "strong", children: ["# 이름:"] }, " 서이안"] }] },
    ]);
  });
});

describe("캐릭터 설명: 단락 없이 제목·목록·구분선·회색 상자로만 된 카드", () => {
  it("설명을 이름 줄 다음 상자에서 찾고 서식을 남긴다", () => {
    const doc = new DOMParser().parseFromString(
      `<div><h3>캐릭터</h3>
        <div class="card"><div><button><img src="https://image.zeta-ai.io/profile-image/p/w.png?w=384"></button></div>
          <div class="heading2">백월하</div>
          <div class="desc"><h1>기본 정보</h1>\n<ul>\n<li>나이: 20세</li>\n</ul>\n<hr>\n<h1>외모</h1>\n<pre>검은 머리.</pre></div>
        </div></div>`,
      "text/html",
    );
    const [c] = readPlotProfile(doc, "p").characters;
    expect(c!.name).toBe("백월하");
    const tags = (nodes: RichNode[]): string[] => nodes.flatMap((n) => (typeof n === "string" ? [] : [n.tag, ...tags(n.children)]));
    expect(tags(c!.description)).toEqual(["h", "ul", "li", "hr", "h", "pre"]);
    expect(richText(c!.description)).toContain("검은 머리.");
  });
});

describe("readPlotProfile", () => {
  const doc = new DOMParser().parseFromString(html, "text/html");
  const profile = readPlotProfile(doc, "p");

  it("제목·표지·제작자·소개·캐릭터를 읽고 이미지 주소는 원본으로 바꾼다", () => {
    expect(profile.title).toBe("테스트 플롯");
    expect(profile.tagline).toBe("한 줄 소개입니다");
    expect(profile.tags).toEqual(["#로맨스", "#일상"]);
    expect(profile.stats.map((c) => c.text)).toEqual(["언리밋", "8.0만", "댓글 7"]);
    expect(profile.stats[1]!.icon).toContain("<svg");
    // 배지 줄과 칩 줄 사이에 다른 줄(로그인 시 좋아요 등)이 끼어도 아이콘 이름표로 찾는다.
    expect(profile.plugins.map((c) => c.text)).toEqual(["웹툰", "BGM"]);
    expect(profile.plugins.every((c) => c.icon?.includes("<svg"))).toBe(true);
    expect(profile.coverUrl).toBe("https://image.zeta-ai.io/plot-cover-image/p/cover.png");
    expect(profile.creator).toEqual({
      name: "작가님",
      handle: "@writer",
      iconUrl: "https://image.zeta-ai.io/user-profile-image/u1/icon.png",
      badges: ["Contest Winner"],
    });
    expect(findFollowButton(doc)?.textContent).toBe("팔로우");
    expect(profile.intro.map((b) => b.kind)).toEqual(["image", "narrator"]);
    // 셋: 이미지 없는 간단한 카드 — 설명은 이름 줄 바깥에 있고, 기본 아이콘은 이미지로 치지 않는다.
    const lines = (c: (typeof profile.characters)[number]) => richText(c.description).split("\n").filter((l) => l.trim()).length;
    expect(profile.characters.map((c) => [c.name, lines(c), c.imageUrls[0]])).toEqual([
      ["하나", 2, "https://image.zeta-ai.io/profile-image-generation/u1/hana.png"],
      ["둘", 1, "https://image.zeta-ai.io/profile-image/p/dul.png"],
      ["셋", 3, undefined],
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
    expect(cast).toEqual(["하나", "둘", "셋"]);
    expect(intro.character?.name).toBe("셋"); // 끝나도 마지막 카드는 남아 있다
  });

  it("짧은 로딩(타이틀 생략)은 연출 없이 준비되는 대로 시작한다", () => {
    const intro = new IntroSession(profile, "quick");
    expect(intro.phase).toBe("loading");
    expect(intro.startWhenReady).toBe(true);
  });
});
