// 제타 칩의 SVG를 Shadow DOM에 넣기 전 정리: SVG 루트만 받고, script·foreignObject·이벤트 속성·외부 링크를 지운다.
// (제타 페이지에서 읽은 마크업이라도 그대로 innerHTML로 넣지 않는다.)
/** 제타 칩 SVG에서 스크립트·이벤트·외부 링크를 지워 화면에 넣을 수 있는 SVG만 남긴다. 구현: SJ97p */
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
