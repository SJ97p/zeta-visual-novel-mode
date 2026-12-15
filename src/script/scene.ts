// 장면 공용 배경 규칙(Docs/Intent/VisualNovelMode.md 기능 요구 11).
// 서술·대사의 장소·시간 단어로 배경을 고른다. 한 번 정해진 장소·시간은 다음 단서가 나올 때까지 유지한다.
// 단어 표에 한 줄 추가하면 규칙이 늘어난다. 이미지는 public/backgrounds/<place>-<time>.webp.
import type { Line } from "./lines";

/** 서술·대사의 장소·시간 단어로 줄마다 장면 공용 배경을 고른다. 구현: SJ97p */
export type Place = "classroom" | "hallway" | "rooftop" | "gym" | "living" | "bedroom" | "cafe" | "street" | "park" | "throne" | "forest";
export type TimeOfDay = "day" | "evening" | "night";

/**
 * 장소 단서. 뜻이 여럿인 말은 피한다(예: "거리"는 거리감, "방"은 방법·방향과 겹쳐 쓰지 않음).
 * 같은 줄에 여러 단서가 있으면 글에서 가장 뒤에 나온 것을 쓴다(장소 이동 서술은 보통 도착지가 뒤에 온다).
 */
const PLACE_CUES: { place: Place; words: string[] }[] = [
  { place: "classroom", words: ["교실", "칠판", "수업 시간", "교탁"] },
  { place: "hallway", words: ["복도"] },
  { place: "rooftop", words: ["옥상"] },
  { place: "gym", words: ["체육관"] },
  { place: "living", words: ["거실", "소파"] },
  { place: "bedroom", words: ["침실", "침대"] },
  { place: "cafe", words: ["카페", "커피숍"] },
  { place: "street", words: ["길거리", "번화가", "골목", "거리를 걷"] },
  { place: "park", words: ["공원", "벤치"] },
  { place: "throne", words: ["왕좌", "옥좌", "마왕성", "알현실"] },
  { place: "forest", words: ["숲"] },
];

/** 시간 단서. "낮"은 "낮은"과 겹쳐 한낮·대낮처럼 붙은 말만 쓴다. */
const TIME_CUES: { time: TimeOfDay; words: string[] }[] = [
  { time: "day", words: ["아침", "오전", "점심", "한낮", "대낮", "정오", "햇살"] },
  { time: "evening", words: ["저녁", "노을", "해질녘", "석양", "황혼"] },
  { time: "night", words: ["밤", "새벽", "자정", "달빛"] },
];

export type Background =
  | { kind: "image"; url: string } // 대화 속 이미지(CG)
  | { kind: "place"; place: Place; time: TimeOfDay } // 단서로 고른 공용 배경
  | { kind: "none" }; // 아무 단서 없음 → 플롯 표지 등 기본 배경

/**
 * 지금 줄(upto)까지 보고 배경을 정한다. 대화 속 이미지와 장소 단서 중 더 나중에 나온 쪽을 쓴다
 * (이미지가 나온 뒤 다른 장소로 옮겨 가면 공용 배경으로 바뀐다). 세로로 긴 이미지(웹툰 컷)는 배경으로 쓰지 않는다.
 */
export function backgroundAt(lines: Line[], upto: number): Background {
  let image: { url: string; at: number } | null = null;
  let place: { place: Place; at: number } | null = null;
  let time: TimeOfDay = "day";

  for (let i = 0; i <= Math.min(upto, lines.length - 1); i++) {
    const line = lines[i]!;
    if (line.kind === "image") {
      if (!line.tall) image = { url: line.url, at: i };
      continue;
    }
    if (line.kind !== "text") continue;
    const text = line.runs.map((r) => r.text).join("");
    const p = lastCue(text, PLACE_CUES.map((c) => ({ value: c.place, words: c.words })));
    if (p) place = { place: p, at: i };
    const t = lastCue(text, TIME_CUES.map((c) => ({ value: c.time, words: c.words })));
    if (t) time = t;
  }

  if (image && (!place || image.at > place.at)) return { kind: "image", url: image.url };
  if (place) return { kind: "place", place: place.place, time };
  // 아직 아무것도 안 나왔으면 대본의 첫 이미지(보통 제작자의 시작 이미지)를 미리 깐다.
  const first = lines.find((l) => l.kind === "image" && !l.tall);
  return first?.kind === "image" ? { kind: "image", url: first.url } : { kind: "none" };
}

/** 글에서 가장 뒤에 나온 단서의 값. 없으면 null. */
function lastCue<T>(text: string, cues: { value: T; words: string[] }[]): T | null {
  let best: { value: T; pos: number } | null = null;
  for (const cue of cues) {
    for (const word of cue.words) {
      const pos = text.lastIndexOf(word);
      if (pos >= 0 && (!best || pos > best.pos)) best = { value: cue.value, pos };
    }
  }
  return best?.value ?? null;
}

/** 공용 배경 이미지 파일 이름(익스텐션 안 public/backgrounds/). */
export function placeImageName(place: Place, time: TimeOfDay): string {
  return `backgrounds/${place}-${time}.webp`;
}
