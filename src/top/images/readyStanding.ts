// 스탠딩 그림마다 "지금 화면에 쓸 수 있는 주소"를 기억하는 표.
// 화면 쪽은 매 프레임 묻기만 하고, 표에 없으면 여기서 준비(고품질이면 누끼)를 시작한 뒤 "아직"이라고 답한다.
import { getCutout, type StandingMode } from "./cutout";
import { preload } from "./preload";

/** 품질과 원본 주소(`${mode}|${url}`) → 그릴 주소. null = 그림 없음(실루엣). */
const table = new Map<string, string | null>();
const started = new Set<string>();

// 답: 주소 = 이걸 그린다 / null = 그림 없음(실루엣) / undefined = 아직 준비 중(그리던 그림 유지).
/** 스탠딩 그림마다 지금 화면에 쓸 수 있는 주소를 답하고, 없으면 준비를 시작한다. 구현: SJ97p */
export function readyStanding(url: string, mode: StandingMode): string | null | undefined {
  const key = `${mode}|${url}`;
  if (!started.has(key)) {
    started.add(key);
    void prepareStanding(url, mode).then((src) => table.set(key, src));
  }
  return table.get(key);
}

// 고품질이면 누끼 결과, 실패하면 원본(초상화). 원본도 못 받으면 null.
async function prepareStanding(url: string, mode: StandingMode): Promise<string | null> {
  if (mode === "cutout") {
    const cut = await getCutout(url);
    if (cut) return cut;
  }
  return (await preload(url)) ? url : null;
}
