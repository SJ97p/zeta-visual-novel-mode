// 플롯 프로필(타이틀) 페이지 읽기. 이 페이지는 iframe이 아니라 바깥 페이지(zeta-ai.io/<locale>/plots/<id>/profile)라
// 현재 문서에서 바로 읽거나, 대화방에서는 같은 주소의 HTML을 받아 같은 방법으로 읽는다(서버가 내용을 HTML에 담아 보낸다).
// 셀렉터 근거: Docs/ZetaDom.md "플롯 프로필".
import { parseMarkdown } from "../shared/markdown";
import type { Block, Paragraph } from "../shared/transcript";
import { originalImage } from "../script/lines";

const PROFILE_SEL = {
  sectionTitle: "h3",
  creatorLink: 'a[href*="/creators/"]',
  characterName: ".heading2",
  startChat: '[data-testid="plot-profile-start-chat"]',
  /** 해시태그 링크. 머리 부분(제목·소개·태그·배지·제작자)을 찾는 기준으로도 쓴다. */
  hashtag: 'a[href*="/search?keyword="]',
  /** 배지·플러그인 칩(둥근 작은 상자). */
  chip: '[class*="rounded-6"]',
  /**
   * 플러그인 칩 아이콘. 제타는 화면 조각마다 오류 추적용 이름표(data-sentry-component)를 붙인다.
   * 줄 위치는 로그인 여부(언리밋·좋아요 등)에 따라 달라져서, 플러그인 칩은 위치 대신 이 이름표로 찾는다.
   */
  pluginIcon: '[data-sentry-component="PluginIcon"]',
} as const;

/**
 * 서식 있는 글(캐릭터 설명). 제타가 쓰는 서식 태그만 남긴 나무 구조 — 글자는 문자열, 서식은 {tag, children}.
 * 페이지 HTML을 그대로 넣지 않고, 화면에서는 이 구조로 요소를 새로 만든다(허용 태그 외 속성·태그는 버린다).
 */
export type RichTag = "p" | "h" | "blockquote" | "pre" | "code" | "strong" | "em" | "del" | "br" | "hr" | "ul" | "ol" | "li";
export type RichNode = string | { tag: RichTag; children: RichNode[] };

/**
 * 제타 설명 서식(마크다운 렌더 결과) → 서식 나무 태그. 제목(h1~h6)은 크기 구분 없이 "h" 하나로 모은다.
 * 여기 없는 태그(div·span·a 등)는 껍데기만 벗기고 안의 글은 살린다.
 */
const RICH_TAG_OF: Record<string, RichTag> = {
  p: "p",
  h1: "h",
  h2: "h",
  h3: "h",
  h4: "h",
  h5: "h",
  h6: "h",
  blockquote: "blockquote",
  pre: "pre",
  code: "code",
  strong: "strong",
  b: "strong",
  em: "em",
  i: "em",
  del: "del",
  s: "del",
  br: "br",
  hr: "hr",
  ul: "ul",
  ol: "ol",
  li: "li",
};

/** 요소 안의 글을 서식 나무로 읽는다. */
export function readRich(el: Element): RichNode[] {
  const out: RichNode[] = [];
  for (const child of el.childNodes) {
    if (child.nodeType === Node.TEXT_NODE) {
      if (child.textContent) out.push(child.textContent);
    } else if (child.nodeType === Node.ELEMENT_NODE) {
      const tag = RICH_TAG_OF[(child as Element).tagName.toLowerCase()];
      if (tag) out.push({ tag, children: readRich(child as Element) });
      else out.push(...readRich(child as Element));
    }
  }
  return out;
}

/** 서식 나무의 글자만(검사·대체 표시용). */
export function richText(nodes: RichNode[]): string {
  return nodes.map((n) => (typeof n === "string" ? n : n.tag === "br" || n.tag === "hr" ? "\n" : richText(n.children))).join("");
}

export interface PlotCharacter {
  name: string;
  /** 설명(서식 포함). 제타 캐릭터 카드의 설명 상자를 그대로 옮긴다. */
  description: RichNode[];
  /** 원본 주소(크기 쿼리 제거). 첫 장이 대표 이미지이자 대화 아바타와 같은 파일이다. */
  imageUrls: string[];
}

/** 배지·플러그인 칩 하나. icon은 제타 칩 안의 SVG 마크업(없으면 null). 화면에 넣기 전에 sanitizeSvg를 거친다. */
export interface Chip {
  text: string;
  icon: string | null;
}

export interface PlotProfile {
  plotId: string;
  title: string;
  /** 제목 아래 한 줄 소개. */
  tagline: string;
  tags: string[];
  /** 배지 줄: 언리밋(해당 플롯만)·대화 수·추천 대화 프로필·설정집·댓글 수. */
  stats: Chip[];
  /**
   * 플러그인 칩 줄(게시판·제타그램 등). 화면에서만 생기는 줄이라, 대화방에서 HTML을 받아 읽을 때는
   * 함께 오는 데이터의 플러그인 id를 이름으로 바꿔 채운다(아이콘 없음). main이 기억해 둔 화면 값이 있으면 그걸 쓴다.
   */
  plugins: Chip[];
  creator: { name: string; handle: string; iconUrl: string | null; badges: string[] };
  coverUrl: string | null;
  /** 소개: 글은 서술 블록, 이미지는 이미지 블록(재생기가 CG로 보여 준다). */
  intro: Block[];
  characters: PlotCharacter[];
}

export function plotIdFromPath(pathname: string): string | null {
  return pathname.match(/\/plots\/([0-9a-f-]{36})/)?.[1] ?? null;
}

/** 지금 문서의 <link rel="canonical">(대화방에서는 그 방 플롯의 프로필 주소)에서 플롯 id를 읽는다. */
export function canonicalPlotId(doc: Document): string | null {
  return plotIdFromPath(doc.querySelector<HTMLLinkElement>('link[rel="canonical"]')?.href ?? "");
}

/**
 * 대화방의 플롯 id. 서버 HTML에는 없고 화면이 그려진 뒤 canonical에만 생긴다.
 * 제타는 페이지 이동 없이 주소만 바꾸므로 방에 들어온 직후의 canonical은 이전 페이지 값일 수 있다
 * (실제로 이전 방의 플롯을 잡은 적 있음). 그래서 들어온 순간 값(previous)에서 바뀌기를 기다리고,
 * 끝내 안 바뀌면 같은 플롯의 다른 방으로 보고 그 값을 쓴다.
 */
export function waitRoomPlotId(previous: string | null, timeoutMs = 3000): Promise<string | null> {
  return new Promise((resolve) => {
    const started = performance.now();
    const loop = () => {
      const id = canonicalPlotId(document);
      if (id && id !== previous) return resolve(id);
      if (performance.now() - started > timeoutMs) return resolve(id);
      setTimeout(loop, 100);
    };
    loop();
  });
}

export async function fetchPlotProfile(plotId: string): Promise<PlotProfile | null> {
  try {
    const locale = location.pathname.split("/")[1] || "ko";
    const html = await (await fetch(`/${locale}/plots/${plotId}/profile`)).text();
    return readPlotProfile(new DOMParser().parseFromString(html, "text/html"), plotId);
  } catch {
    return null;
  }
}

export function readPlotProfile(doc: Document, plotId: string): PlotProfile {
  const sections = [...doc.querySelectorAll<HTMLElement>(PROFILE_SEL.sectionTitle)];
  const section = (name: string) => sections.find((h) => h.textContent?.trim() === name) ?? null;
  const header = readHeader(doc);

  return {
    plotId,
    title: header?.title || doc.title.replace(/\s*-\s*제타\s*$/, ""),
    tagline: header?.tagline ?? "",
    tags: header?.tags ?? [],
    stats: header?.chipRows[0] ?? [],
    plugins: renderedPlugins(doc) ?? header?.chipRows[1] ?? pluginsFromData(doc.documentElement.innerHTML),
    coverUrl: findImage(doc, "plot-cover-image"),
    creator: readCreator(doc, header?.creatorRow ?? null),
    intro: readIntro(section("소개")),
    characters: readCharacters(section("캐릭터")),
  };
}

export function clickStartChat(doc: Document): boolean {
  const button = doc.querySelector<HTMLElement>(PROFILE_SEL.startChat);
  button?.click();
  return !!button;
}

/** 준비(미리 받기)할 이미지 전부: 표지, 소개 이미지, 캐릭터 이미지. */
export function profileImages(profile: PlotProfile): string[] {
  const urls = [
    profile.coverUrl,
    profile.creator.iconUrl,
    ...profile.intro.map((b) => (b.kind === "image" ? b.url : null)),
    ...profile.characters.flatMap((c) => c.imageUrls),
  ];
  return [...new Set(urls.filter((u): u is string => !!u))];
}

function findImage(doc: Document, kind: string): string | null {
  const img = [...doc.images].find((i) => imageSrc(i).includes(`/${kind}/`));
  return img ? originalImage(imageSrc(img)) : null;
}

/** next/image는 src 대신 srcset에만 원본 주소를 두기도 한다. */
function imageSrc(img: HTMLImageElement): string {
  const src = img.getAttribute("src") ?? "";
  if (src.includes("image.zeta-ai.io")) return src;
  const fromSet = img.getAttribute("srcset")?.match(/https:\/\/image\.zeta-ai\.io\/[^\s,]+/)?.[0];
  return fromSet ?? src;
}

/** 화면에 그려진 플러그인 칩(아이콘 이름표로 찾음). 칩 줄이 아직 없으면 null. */
function renderedPlugins(doc: Document): Chip[] | null {
  const icons = [...doc.querySelectorAll<HTMLElement>(PROFILE_SEL.pluginIcon)];
  if (icons.length === 0) return null;
  return icons
    .map((icon): Chip => {
      const chip = icon.closest<HTMLElement>(PROFILE_SEL.chip) ?? icon.parentElement!;
      return { text: chip.textContent?.trim() ?? "", icon: icon.querySelector("svg")?.outerHTML ?? null };
    })
    .filter((c) => c.text);
}

/**
 * 머리 부분: 해시태그 줄의 부모가 제목·한 줄 소개·태그 줄·배지 줄·플러그인 칩 줄·제작자 줄을 차례로 담는다.
 * 태그 줄과 제작자 줄 사이의 줄들이 칩 줄이다(첫 줄 = 배지, 둘째 줄 = 플러그인 — 둘째 줄은 화면에서만 생긴다).
 */
function readHeader(doc: Document) {
  const tag = doc.querySelector<HTMLElement>(PROFILE_SEL.hashtag);
  const tagRow = tag?.parentElement;
  const header = tagRow?.parentElement;
  if (!tagRow || !header) return null;
  const rows = [...header.children] as HTMLElement[];
  const creatorRow = rows.find((r) => [...r.querySelectorAll(PROFILE_SEL.creatorLink)].some((a) => a.textContent?.trim())) ?? null;
  const end = creatorRow ? rows.indexOf(creatorRow) : rows.length;
  return {
    title: rows[0]?.textContent?.trim() ?? "",
    tagline: header.querySelector("p")?.textContent?.trim() ?? "",
    tags: [...tagRow.querySelectorAll("a")].map((a) => a.textContent?.trim() ?? "").filter(Boolean),
    chipRows: rows
      .slice(rows.indexOf(tagRow) + 1, end)
      .map((row) =>
        [...row.querySelectorAll(PROFILE_SEL.chip)]
          .map((c): Chip => ({ text: c.textContent?.trim() ?? "", icon: c.querySelector("svg")?.outerHTML ?? null }))
          .filter((c) => c.text),
      )
      .filter((row) => row.length > 0),
    creatorRow,
  };
}

/** 제작자: 아이콘 링크 + "닉네임"·"@핸들" 글 조각이 든 링크. 같은 줄의 링크 밖 글(예: Contest Winner)은 배지. */
function readCreator(doc: Document, creatorRow: HTMLElement | null): PlotProfile["creator"] {
  const links = [...doc.querySelectorAll<HTMLAnchorElement>(PROFILE_SEL.creatorLink)];
  const icon = links.map((a) => a.querySelector("img")).find((i) => !!i);
  const named = links.find((a) => a.textContent?.trim());
  const pieces = named ? [...named.querySelectorAll("*")].filter((e) => e.children.length === 0).map((e) => e.textContent?.trim() ?? "").filter(Boolean) : [];
  const handle = pieces.find((t) => t.startsWith("@")) ?? "";
  const name = pieces.find((t) => !t.startsWith("@")) ?? (named?.textContent ?? "").trim().split("@")[0] ?? "";
  const badges = creatorRow
    ? [...creatorRow.querySelectorAll("*")]
        .filter((e) => e.children.length === 0 && !named?.contains(e) && e.tagName !== "BUTTON")
        .map((e) => e.textContent?.trim() ?? "")
        .filter((t) => t && !/^팔로/.test(t))
    : [];
  return { name, handle, iconUrl: icon ? originalImage(imageSrc(icon)) : null, badges };
}

/**
 * 플러그인 id → 칩 이름. 플롯 프로필 화면의 칩 글자와 맞춘 것만 적는다(모르는 id는 칩을 만들지 않는다).
 * 근거: 같은 플롯의 서버 데이터 plugins 배열과 화면 칩 줄을 대조(Docs/ZetaDom.md "플롯 프로필").
 */
const PLUGIN_NAMES: Record<string, string> = {
  "anonymous-board": "게시판",
  zetagram: "제타그램",
  "character-diary": "일기",
  cartoonify: "웹툰",
  dream: "꿈",
  ending: "엔딩",
  message: "메시지",
  "phone-peek": "휴대폰 몰래 보기",
  "rank-chart": "티어",
};

/**
 * 서버 HTML에 함께 오는 데이터에서 이 플롯의 플러그인 id 목록을 찾는다. 이 페이지의 첫 "plugins" 배열이 이 플롯 것이다
 * (뒤의 것들은 추천 플롯). 데이터는 문자열 안에 한 번 더 들어 있어 따옴표가 \" 로 이스케이프돼 있다.
 */
export function pluginsFromData(html: string): Chip[] {
  const list = html.match(/plugins\\?"\s*:\s*\[([^\]]*)\]/)?.[1];
  if (!list) return [];
  const ids = [...list.matchAll(/[a-z][a-z0-9-]*/g)].map((m) => m[0]);
  return ids.filter((id) => PLUGIN_NAMES[id]).map((id) => ({ text: PLUGIN_NAMES[id]!, icon: null }));
}

/**
 * 제타 칩의 SVG를 Shadow DOM에 넣기 전 정리: SVG 루트만 받고, script·foreignObject·이벤트 속성·외부 링크를 지운다.
 * (제타 페이지에서 읽은 마크업이라도 그대로 innerHTML로 넣지 않는다.)
 */
export function sanitizeSvg(markup: string): SVGElement | null {
  const doc = new DOMParser().parseFromString(markup, "image/svg+xml");
  const root = doc.documentElement;
  if (root.nodeName.toLowerCase() !== "svg" || doc.querySelector("parsererror")) return null;
  root.querySelectorAll("script, foreignObject, a, image, use").forEach((n) => n.remove());
  for (const el of [root, ...root.querySelectorAll("*")]) {
    for (const attr of [...el.attributes]) {
      if (/^on/i.test(attr.name) || /href$/i.test(attr.name)) el.removeAttribute(attr.name);
    }
  }
  return document.importNode(root, true) as unknown as SVGElement;
}

/**
 * 화면이 그려진 플롯 프로필의 플러그인 칩(아이콘 포함)을 읽는다. 대화방에서 받은 HTML에는 칩 줄이 없어서,
 * 같은 사이트의 프로필 페이지를 보이지 않는 프레임으로 잠깐 열어 칩이 그려지면 읽고 바로 닫는다(실측 약 0.7초).
 * 끝내 칩이 안 나오면(10초) null.
 */
export function readRenderedPlugins(plotId: string, timeoutMs = 10_000): Promise<Chip[] | null> {
  const locale = location.pathname.split("/")[1] || "ko";
  const frame = document.createElement("iframe");
  frame.setAttribute("aria-hidden", "true");
  frame.tabIndex = -1;
  frame.style.cssText = "position:fixed;left:-10000px;top:0;width:480px;height:900px;border:0;visibility:hidden;pointer-events:none";
  frame.src = `/${locale}/plots/${plotId}/profile`;
  document.body.append(frame);

  return new Promise<Chip[] | null>((resolve) => {
    const started = performance.now();
    const poll = () => {
      try {
        const doc = frame.contentDocument;
        const plugins = doc ? renderedPlugins(doc) : null;
        if (plugins?.some((c) => c.icon)) return resolve(plugins);
      } catch {
        return resolve(null);
      }
      if (performance.now() - started > timeoutMs) return resolve(null);
      setTimeout(poll, 200);
    };
    poll();
  }).finally(() => frame.remove());
}

const chipsKey = (plotId: string) => `chips:${plotId}`;

/** 플롯 프로필 화면에서 읽은 칩(아이콘 포함)을 기억해 둔다 — 나중에 대화방에서 바로 들어와도 같은 모양으로 보이게. */
export async function rememberChips(profile: PlotProfile): Promise<void> {
  if (profile.plugins.length === 0 || profile.plugins.every((c) => !c.icon)) return;
  try {
    await chrome.storage.local.set({ [chipsKey(profile.plotId)]: { stats: profile.stats, plugins: profile.plugins } });
  } catch {
    /* 기억하지 못해도 이번 화면에는 영향 없음 */
  }
}

/** 대화방에서 받아 읽은 프로필에, 기억해 둔 화면 칩이 있으면 그것으로 바꾼다(대화 수 등 배지 글은 새로 읽은 값 유지). */
export async function withRememberedChips(profile: PlotProfile): Promise<PlotProfile> {
  try {
    const saved = (await chrome.storage.local.get(chipsKey(profile.plotId)))[chipsKey(profile.plotId)] as { plugins: Chip[] } | undefined;
    return saved?.plugins?.length ? { ...profile, plugins: saved.plugins } : profile;
  } catch {
    return profile;
  }
}

/** 제작자 줄의 팔로우 버튼(로그인했을 때만 있다). 타이틀 화면의 팔로우는 이 버튼을 대신 누른다. */
export function findFollowButton(doc: Document): HTMLButtonElement | null {
  return [...doc.querySelectorAll<HTMLButtonElement>("button")].find((b) => /^팔로(우|잉)/.test(b.textContent?.trim() ?? "")) ?? null;
}

/** 소개 칸: 제목 바로 다음 요소 안에 이미지 상자들과 글 상자가 들어 있다. */
function readIntro(title: HTMLElement | null): Block[] {
  const box = title?.nextElementSibling;
  if (!box) return [];
  const blocks: Block[] = [];
  [...box.children].forEach((child, i) => {
    const img = child.querySelector("img");
    if (img) {
      blocks.push({
        kind: "image",
        id: `intro-${i}`,
        url: originalImage(imageSrc(img)),
        width: Number(img.getAttribute("width") ?? 0),
        height: Number(img.getAttribute("height") ?? 0),
      });
      return;
    }
    const text = (child as HTMLElement).innerText ?? child.textContent ?? "";
    const paragraphs = parseMarkdown(text.trim()).map((p): Paragraph => ({ ...p, runs: p.runs.map((r) => ({ ...r, text: r.text.trim() })) })).filter((p) => p.runs.some((r) => r.text));
    if (paragraphs.length) blocks.push({ kind: "narrator", id: `intro-${i}`, paragraphs });
  });
  return blocks;
}

/** 캐릭터 칸: 카드마다 이미지 버튼들, 이름(.heading2), 설명 단락(p)이 있다. */
function readCharacters(title: HTMLElement | null): PlotCharacter[] {
  const container = title?.parentElement;
  if (!container) return [];
  return [...container.querySelectorAll<HTMLElement>(PROFILE_SEL.characterName)].map((nameEl) => {
    // 카드 = 캐릭터 칸 바로 아래의 상자. 이미지 없는 캐릭터 카드는 이름이 아이콘과 함께 작은 줄 안에 들어 있어
    // "이름의 부모"가 카드가 아니다(설명이 그 줄 바깥에 있음).
    let card = nameEl;
    while (card.parentElement && card.parentElement !== container) card = card.parentElement;
    // 이미지 없는 캐릭터에 붙는 기본 아이콘(default-profile…)은 캐릭터 이미지가 아니다 → 실루엣으로 대신한다.
    const imageUrls = [...card.querySelectorAll("img")]
      .map((i) => originalImage(imageSrc(i)))
      .filter((u) => u.includes("image.zeta-ai.io") && !u.includes("/default-profile"));
    // 설명 = 카드 안에서 "이름이 든 줄" 다음에 오는 상자들. 설명은 단락·제목·목록·회색 상자 등 무엇으로든 시작할 수 있어서
    // 특정 태그를 찾지 않고 위치로 잡는다(이미지 줄 → 이름 줄 → 설명 순서는 두 카드 모양 모두 같다).
    let nameRow: Element = nameEl;
    while (nameRow.parentElement && nameRow.parentElement !== card) nameRow = nameRow.parentElement;
    const description: RichNode[] = [];
    for (let el = nameRow === card ? null : nameRow.nextElementSibling; el; el = el.nextElementSibling) description.push(...readRich(el));
    return { name: nameEl.textContent?.trim() ?? "", description, imageUrls };
  });
}
