// 텍스트 단서 기반 감정 연출 규칙(Docs/Intent/VisualNovelMode.md 기능 요구 4).
// 규칙은 위에서부터 먼저 맞는 하나만 적용한다(강한 연출이 앞). 새 규칙은 이 표에 한 줄 추가하면 된다.
// 연출 모양은 src/top/screen/overlay.css의 .emo-<이름> 클래스가 정한다.

/** 대사·서술의 글자 단서로 줄마다 감정 연출을 고르는 규칙 표를 담는다. 구현: SJ97p */
export type Emotion = "none" | "flash" | "shake" | "pop" | "slow" | "wave";

const RULES: { emotion: Exclude<Emotion, "none">; test: RegExp; note: string }[] = [
  { emotion: "flash", test: /\?!|!\?/, note: "?! → 짧은 번쩍임 + 흔들림" },
  { emotion: "shake", test: /!{2,}/, note: "!! 이상 → 튀어나옴 + 대사창 흔들림" },
  { emotion: "pop", test: /!/, note: "! → 글자가 크게 튀어나옴" },
  { emotion: "slow", test: /…|\.{3,}/, note: "… → 타이핑이 느려지고 잠깐 멈춤" },
  { emotion: "wave", test: /~/, note: "~ → 글자가 살짝 물결침" },
];

export function emotionOf(text: string): Emotion {
  return RULES.find((r) => r.test.test(text))?.emotion ?? "none";
}
