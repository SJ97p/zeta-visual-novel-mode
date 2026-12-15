// 제타 이미지 주소 규칙. 근거: Docs/ZetaDom.md "이미지 주소".
// 크기 쿼리(?w=64 등)를 빼면 같은 파일의 원본을 받는다.

/** 제타 이미지 주소에서 크기 쿼리를 빼 원본 주소를 만든다. 구현: SJ97p */
export function originalImage(url: string): string {
  return url.split("?")[0] ?? url;
}
