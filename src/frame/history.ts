// 이번 접속에서 본 대화 행 모음. 제타 대화 목록은 가상 스크롤이라 화면 근처 15개 안팎만 그려 두고 나머지는 지운다.
// 한 번이라도 그려진 행을 data-index별로 남겨 두어, 스크롤로 사라져도 미연시 대본(백로그·재생 위치)에 남게 한다.
// 원본은 여전히 제타 DOM이다: 그려진 행은 매번 새로 읽은 것으로 덮어쓰고, 여기 남은 것은 그려지지 않은 행의 마지막 모습뿐이다.
import type { Row } from "./reader";

/** 가상 스크롤로 지워진 행까지, 이번 접속에서 본 대화 행을 위치 번호별로 모아 둔다. 구현: SJ97p */
export class History {
  private rows = new Map<number, Row>();

  /**
   * 지금 그려진 행을 반영하고 전체(오래된 것 → 최신)를 돌려준다.
   * 한계: 제타에서 말이 지워져도(뒤 번호가 사라져도) 여기 남은 행은 지우지 않는다 — 스크롤 직후에는 그려진 행이 늦게 바뀌어
   * "맨 아래인데 마지막 행이 작은 번호"인 순간이 있어, 그것만으로 지우면 멀쩡한 최신 행을 잃는다.
   */
  update(rendered: Row[]): Row[] {
    // 저장된 말(message-…)은 키가 하나뿐이다. 같은 키가 다른 번호에 보이면 목록이 통째로 바뀐 것이라 처음부터 다시 모은다.
    // (pending-user-message처럼 차례마다 다시 쓰이는 키는 비교하지 않는다.)
    if (rendered.some((r) => r.key.startsWith("message-") && (this.indexOfKey(r.key) ?? r.index) !== r.index)) this.rows.clear();
    for (const row of rendered) this.rows.set(row.index, row);
    return [...this.rows.values()].sort((a, b) => a.index - b.index);
  }

  /** 첫 행(0번)까지 모았는지. */
  get atStart(): boolean {
    return this.rows.has(0);
  }

  /** 에피소드를 바꾸면 오프닝이 통째로 바뀐다. */
  clear() {
    this.rows.clear();
  }

  private indexOfKey(key: string): number | undefined {
    for (const row of this.rows.values()) if (row.key === key) return row.index;
    return undefined;
  }
}
