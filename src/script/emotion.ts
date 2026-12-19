// 텍스트 단서 기반 감정 연출 규칙. 대사는 기호로, 묘사는 단어로 감정을 고른다.
// 규칙은 위에서부터 먼저 맞는 하나만 적용한다(강한 연출이 앞). 새 규칙은 이 표에 한 줄, 새 단어는 narration에 하나 추가하면 된다.
// 연출 모양은 src/top/screen/overlay.css가 정한다: 글자·대사창은 .emo-<이름>, 인물 움직임은 .move-<이름>.

/** 대사의 기호와 묘사의 단어로 줄마다 감정 연출을 고르는 규칙 표를 담는다. 구현: SJ97p */
export type Emotion = "none" | "flash" | "shake" | "pop" | "slow" | "wave";

/** 단어 뒤에 이런 말이 이어지면 그 행동을 하지 않은 것이다(놀라지 않았다, 미소를 짓지 못했다). */
const NOT_DONE = "(?![가-힣]{0,2}(?: [가-힣]{1,2})?지[도는]? ?(?:않|못|마|말))";

/** 묘사 단어 → 정규식. 다른 말과 겹치는 단어는 (?!…)·(?<!…)로 겹치는 쪽을 뺀다. */
const words = (...stems: string[]) => new RegExp(`(?:${stems.join("|")})${NOT_DONE}`);

const RULES: { emotion: Exclude<Emotion, "none">; speech: RegExp; narration: RegExp; note: string }[] = [
  {
    emotion: "flash",
    speech: /\?!|!\?/,
    narration: words("깜짝(?! 놀(?:라게|래))", "놀라(?!운|울|게)", "놀란", "놀랐", "흠칫", "움찔"),
    note: "놀람: 번쩍임 + 흔들림 / 튀어 올랐다가 떤다",
  },
  {
    emotion: "shake",
    speech: /!{2,}/,
    narration: words("소리를 (?:\\S+ )?(?:지르|질러|질렀)", "소리치", "소리쳤", "소리쳐", "버럭"),
    note: "외침: 튀어나옴 + 대사창 흔들림 / 앞으로 커지며 흔들린다",
  },
  { emotion: "pop", speech: /!/, narration: words("불끈"), note: "힘줌: 글자가 크게 튀어나옴 / 짧게 한 번 튄다" },
  {
    emotion: "slow",
    speech: /…|\.{3,}/,
    narration: words("고개를 (?:\\S+ )?숙", "한숨(?!도)", "시무룩"),
    note: "가라앉음: 타이핑이 느려지고 잠깐 멈춤 / 천천히 내려가 다음 줄까지 머문다",
  },
  {
    emotion: "wave",
    speech: /~/,
    narration: words("(?<!비|코|쓴)웃(?!옷|돈|어른|음기)", "미소(?!녀|년)", "콧노래"),
    note: "들뜸: 글자가 살짝 물결침 / 좌우로 살랑인다",
  },
];

/** 글에서 가장 강한 감정 하나를 고른다. kind = 대사(기호를 본다) / 묘사(단어를 본다). */
export function emotionOf(text: string, kind: "speech" | "narration"): Emotion {
  return RULES.find((r) => r[kind].test(text))?.emotion ?? "none";
}
