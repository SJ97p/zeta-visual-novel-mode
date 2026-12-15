// 추천 답변(선택지) 상태. 화면은 유저가 원하는 상태(wanted)를 바로 따르고(누르는 즉시 반응),
// 제타에는 클릭이 멈춘 뒤 최종 상태만 한 번 보낸다(연타해도 제타 번개 버튼이 여러 번 눌리지 않음).
import type { Suggestions } from "../messages/protocol";
import type { ChoicesView } from "./overlay";

const DEBOUNCE_MS = 200;
/** 제타 추천은 3칸. 아직 생성 중인 칸은 빈 카드로 채운다. */
const SLOTS = 3;

export class SuggestionState {
  /** 화면이 그릴 선택지. 바뀔 때만 새 객체가 된다(Overlay가 같은 객체면 다시 그리지 않는다). */
  view: ChoicesView = { visible: false, items: [], pending: 0, remaining: null, label: "" };

  private latest: Suggestions = { open: false, loading: false, items: [], remaining: null, label: "" };
  private wanted = false;
  /** 이번 차례에 이미 받은 추천. 닫았다 다시 열 때 제타 신호를 기다리지 않고 바로 보여 준다. 보내면 비운다. */
  private known: Suggestions["items"] = [];
  private timer: ReturnType<typeof setTimeout> | undefined;

  /** setOpen: 제타 추천 패널을 이 상태로 맞추라는 명령을 보낸다. */
  constructor(private setOpen: (open: boolean) => void) {}

  toggle() {
    this.wanted = !this.wanted;
    this.refresh();
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.setOpen(this.wanted), DEBOUNCE_MS);
  }

  /** 제타에서 읽은 추천 패널 상태. */
  receive(suggestions: Suggestions) {
    this.latest = suggestions;
    if (suggestions.items.length) this.known = suggestions.items;
    this.refresh();
  }

  /** 보냈거나 방을 떠남: 패널을 닫은 것으로 보고 받은 추천을 잊는다(보내지 않은 명령도 취소). */
  reset() {
    clearTimeout(this.timer);
    this.wanted = false;
    this.known = [];
    this.refresh();
  }

  private refresh() {
    const visible = this.wanted;
    const fresh = this.latest.open && this.latest.items.length > 0;
    const items = fresh ? this.latest.items : visible ? this.known : [];
    const generating = this.latest.loading || (visible && items.length === 0);
    this.view = {
      visible,
      items,
      pending: visible && generating ? Math.max(0, SLOTS - items.length) : 0,
      remaining: this.latest.remaining,
      label: this.latest.label,
    };
  }
}
