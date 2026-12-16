// 추천 답변(선택지) 상태. 화면은 유저가 원하는 상태(wanted)를 바로 따르고(누르는 즉시 반응),
// 제타에는 클릭이 멈춘 뒤 최종 상태만 한 번 보낸다(연타해도 제타 번개 버튼이 여러 번 눌리지 않음).
// 화면 모양(ChoicesView)은 views.ts가 이 상태로 만든다.
import type { Suggestions } from "../../messages/protocol";

const DEBOUNCE_MS = 200;

/** 추천 답변 패널의 펼침 상태와 받은 추천을 갖고, 제타 패널 열기 명령을 모아 보낸다. 구현: SJ97p */
export class SuggestionState {
  private latest: Suggestions = { open: false, loading: false, items: [], remaining: null, label: "" };
  private wanted = false;
  /** 이번 차례에 이미 받은 추천. 닫았다 다시 열 때 제타 신호를 기다리지 않고 바로 보여 준다. 보내면 비운다. */
  private known: Suggestions["items"] = [];
  private timer: ReturnType<typeof setTimeout> | undefined;

  /** setOpen: 제타 추천 패널을 이 상태로 맞추라는 명령을 보낸다. */
  constructor(private setOpen: (open: boolean) => void) {}

  /** 유저가 패널을 펼쳤다(화면은 이것을 바로 따른다). */
  get open(): boolean {
    return this.wanted;
  }

  /** 보여 줄 추천: 제타 패널에 지금 있는 것, 없으면 펼쳤을 때 이번 차례에 받아 둔 것. */
  get items(): Suggestions["items"] {
    const fresh = this.latest.open && this.latest.items.length > 0;
    return fresh ? this.latest.items : this.wanted ? this.known : [];
  }

  /** 추천을 아직 만드는 중(제타가 생성 중이거나, 펼쳤는데 받은 것이 없음). */
  get generating(): boolean {
    return this.latest.loading || (this.wanted && this.items.length === 0);
  }

  /** 오늘 남은 무료 추천 횟수(모르면 null). */
  get remaining(): number | null {
    return this.latest.remaining;
  }

  /** 추천 버튼 이름(제타가 보여 주는 글). */
  get label(): string {
    return this.latest.label;
  }

  toggle() {
    this.wanted = !this.wanted;
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.setOpen(this.wanted), DEBOUNCE_MS);
  }

  /** 제타에서 읽은 추천 패널 상태. */
  receive(suggestions: Suggestions) {
    this.latest = suggestions;
    if (suggestions.items.length) this.known = suggestions.items;
  }

  /** 보냈거나 방을 떠남: 패널을 닫은 것으로 보고 받은 추천을 잊는다(보내지 않은 명령도 취소). */
  reset() {
    clearTimeout(this.timer);
    this.wanted = false;
    this.known = [];
  }
}
