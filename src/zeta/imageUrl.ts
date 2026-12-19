// 제타 이미지 주소 규칙. 근거: Docs/ZetaDom.md "이미지 주소".
// 크기 쿼리(?w=64 등)를 빼면 같은 파일의 원본을 받는다.

/** 제타 이미지 주소에서 크기 쿼리를 빼 원본 주소를 만든다. 구현: SJ97p */
export function originalImage(url: string): string {
  return url.split("?")[0] ?? url;
}

/** 그림을 올리지 않은 사람에게 제타가 붙이는 기본 아이콘(default-profile-light.png 등)인지 본다. */
export function isDefaultProfile(url: string): boolean {
  return url.includes("/default-profile");
}

/** 플롯 제작자가 올린 캐릭터 그림인지 본다(유저가 고른 제작자 프로필도 같은 주소 형식이다). */
export function isCreatorImage(url: string): boolean {
  return /\/profile-image(-generation)?\//.test(url);
}
