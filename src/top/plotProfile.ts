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
} as const;

export interface PlotCharacter {
  name: string;
  description: Paragraph[];
  /** 원본 주소(크기 쿼리 제거). 첫 장이 대표 이미지이자 대화 아바타와 같은 파일이다. */
  imageUrls: string[];
}

export interface PlotProfile {
  plotId: string;
  title: string;
  coverUrl: string | null;
  creator: { name: string; iconUrl: string | null };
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

  return {
    plotId,
    title: sections[0]?.textContent?.trim() || doc.title.replace(/\s*-\s*제타\s*$/, ""),
    coverUrl: findImage(doc, "plot-cover-image"),
    creator: readCreator(doc),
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

function readCreator(doc: Document): PlotProfile["creator"] {
  const links = [...doc.querySelectorAll<HTMLAnchorElement>(PROFILE_SEL.creatorLink)];
  const icon = links.map((a) => a.querySelector("img")).find((i) => !!i);
  const named = links.find((a) => a.textContent?.trim());
  // 이름 링크는 "닉네임@핸들" 모양이라 첫 글 조각(닉네임)만 쓴다.
  const first = named ? [...named.querySelectorAll("*")].find((e) => e.children.length === 0 && e.textContent?.trim()) : null;
  const name = (first?.textContent ?? named?.textContent ?? "").trim().split("@")[0] ?? "";
  return { name, iconUrl: icon ? originalImage(imageSrc(icon)) : null };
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
    const card = nameEl.parentElement!;
    const imageUrls = [...card.querySelectorAll("img")].map((i) => originalImage(imageSrc(i))).filter((u) => u.includes("image.zeta-ai.io"));
    const description = [...card.querySelectorAll("p")]
      .flatMap((p) => (p.textContent ?? "").split("\n"))
      .map((line) => line.trim())
      .filter(Boolean)
      .map((line): Paragraph => ({ kind: "speech", runs: [{ text: line, strong: false }] }));
    return { name: nameEl.textContent?.trim() ?? "", description, imageUrls };
  });
}
