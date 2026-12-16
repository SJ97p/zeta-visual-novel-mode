// 백로그(지난 대사 목록) 창. 말풍선·서술 상자 하나가 한 줄이고, 누르면 그 줄부터 다시 재생한다(기능 요구 13).
// 무엇을 보여 줄지는 backlogView(views.ts)가 정하고, 여기서는 DOM에 옮기고 조작을 콜백으로 넘긴다.

export interface BacklogEntry {
  /** 재생기 줄 번호(이 말의 첫 줄). 누르면 여기서부터 재생한다. */
  index: number;
  speaker: string | null;
  text: string;
  isUser: boolean;
  /** 지금 재생 중인 줄이 이 말 안에 있다. */
  current: boolean;
}

export interface BacklogView {
  entries: BacklogEntry[];
  /** 아직 첫 대화까지 불러오지 않았다. */
  canLoadMore: boolean;
  loading: boolean;
}

export interface BacklogHandlers {
  close(): void;
  loadOlder(all: boolean): void;
  jumpTo(index: number): void;
}

/** 백로그 목록을 그리고, 고른 줄·더 불러오기·닫기를 콜백으로 넘긴다. 구현: SJ97p */
export class BacklogPanel {
  private list: HTMLElement;
  private more: HTMLButtonElement;
  private start: HTMLButtonElement;
  private key = "";

  constructor(
    private panel: HTMLElement,
    handlers: BacklogHandlers,
  ) {
    this.list = panel.querySelector<HTMLElement>(".backlog-list")!;
    this.more = panel.querySelector<HTMLButtonElement>(".backlog-more")!;
    this.start = panel.querySelector<HTMLButtonElement>(".backlog-start")!;
    panel.addEventListener("click", (e) => {
      e.stopPropagation(); // 화면 클릭 진행으로 번지지 않게
      const target = e.target as HTMLElement;
      const entry = target.closest<HTMLElement>(".entry");
      if (entry) handlers.jumpTo(Number(entry.dataset.index));
      else if (target.closest(".backlog-more")) handlers.loadOlder(false);
      else if (target.closest(".backlog-start")) handlers.loadOlder(true);
      else if (target.closest(".backlog-close")) handlers.close();
    });
    panel.addEventListener("wheel", (e) => e.stopPropagation(), { passive: true });
  }

  render(view: BacklogView | null) {
    const opening = this.panel.hidden && !!view;
    this.panel.hidden = !view;
    if (!view) {
      this.key = "";
      return;
    }
    this.more.hidden = !view.canLoadMore;
    this.more.disabled = this.start.disabled = view.loading;
    this.more.textContent = view.loading ? "불러오는 중…" : "더 불러오기";

    const key = `${view.entries.length}|${view.entries[0]?.index}|${view.entries.find((e) => e.current)?.index}`;
    if (key === this.key) return;
    this.key = key;
    // 앞에 말이 더 붙어도 보던 자리가 그대로 보이게, 아래에서부터의 거리를 유지한다.
    const fromBottom = this.list.scrollHeight - this.list.scrollTop;
    this.list.replaceChildren(...view.entries.map(buildEntry));
    this.list.scrollTop = opening ? this.list.scrollHeight : this.list.scrollHeight - fromBottom;
  }
}

function buildEntry(entry: BacklogEntry): HTMLElement {
  const button = document.createElement("button");
  button.className = `entry${entry.isUser ? " user" : ""}${entry.current ? " current" : ""}`;
  button.dataset.index = String(entry.index);
  if (entry.speaker) {
    const name = document.createElement("span");
    name.className = "entry-name";
    name.textContent = entry.speaker;
    button.append(name);
  }
  const text = document.createElement("span");
  text.className = "entry-text";
  text.textContent = entry.text;
  button.append(text);
  return button;
}
