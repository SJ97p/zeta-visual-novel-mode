// 로딩 연출(준비가 필요할 때만)을 띄울지·끝낼지 정하고, 띄운 연출과 그 상태를 갖는다.
// main은 연출이 떠 있는지 묻고, 조작(진행·건너뛰기·끝내기)을 그대로 넘긴다.
// 준비 기록·판정은 prepare.ts, 연출 한 번의 진행은 IntroSession이 맡는다.
import { standingMode } from "../images/cutout";
import { preloadAll } from "../images/preload";
import type { Page } from "../page";
import { clickStartChat, profileImages, type PlotProfile } from "../plot/plotProfile";
import { IntroSession, introMode } from "./introSession";
import { isPreparing, isTitleSkipped, missingImages, prepare, setTitleSkipped, whenPrepared } from "./prepare";

/** 로딩 연출을 띄울지·끝낼지 정하고 띄운 연출의 상태를 갖는다. 구현: SJ97p */
export class IntroDirector {
  private current: IntroSession | null = null;
  /** 어디서 시작했는지(끝날 때 할 일이 다르다). */
  private context: "room" | "profile" = "room";
  private skipped = false;
  /** 플롯 프로필에서 제타의 대화 시작 버튼을 누르지 못했다(다시 시작하거나 페이지를 떠나면 지운다). */
  startFailed = false;

  /** 지금 띄운 연출. 없으면 null. */
  get session(): IntroSession | null {
    return this.current;
  }

  /** 지금 연출 중인 플롯의 "다음부터 타이틀 표시하지 않기" 상태(화면 표시용). */
  get titleSkipped(): boolean {
    return this.skipped;
  }

  /** 플롯 프로필 화면에서 시작한 연출인지. */
  get fromProfile(): boolean {
    return this.context === "profile";
  }

  /**
   * 연출을 띄울지 정하고(introMode), 띄우면 준비(기록에 없는 이미지만)를 시작한다.
   * 플롯 프로필에서 시작했는데 띄우지 않으면 바로 대화를 시작한다. auto = 소개글 재생기의 Auto 처음 값.
   */
  async start(profile: PlotProfile, context: "room" | "profile", auto: boolean): Promise<void> {
    const { plotId } = profile;
    this.startFailed = false;
    const images = profileImages(profile);
    preloadAll(images);
    // 같은 페이지에서 이미 준비 중(프로필에서 시작해 대화방으로 넘어온 경우 등)이면 대화방에서는 다시 틀지 않는다.
    if (context === "room" && isPreparing(plotId)) return;
    const mode = standingMode();
    const todo = isPreparing(plotId) ? [] : await missingImages(plotId, images, mode);
    const skipped = await isTitleSkipped(plotId);
    const show = introMode(context, skipped, todo.length > 0 || isPreparing(plotId));
    if (!show) {
      if (context === "profile") this.startChat();
      return;
    }

    const session = new IntroSession(profile, show);
    session.player.setAuto(auto);
    this.current = session;
    this.context = context;
    this.skipped = skipped;
    void prepare(plotId, images, todo, standingImages(profile), mode, (p) => (session.progress = p)).then(() => (session.ready = true));
  }

  /** 대화 중 스탠딩 품질을 바꿨을 때: 연출 없이 뒤에서 새 품질로 준비만 한다(화면은 준비되는 그림부터 바뀐다). */
  async prepareQuietly(profile: PlotProfile): Promise<void> {
    const { plotId } = profile;
    await whenPrepared(plotId); // 앞 품질로 준비 중이면 끝난 뒤에 한다
    const mode = standingMode();
    const images = profileImages(profile);
    const todo = await missingImages(plotId, images, mode);
    if (todo.length) await prepare(plotId, images, todo, standingImages(profile), mode, () => {});
  }

  /** 매 프레임: 소개글 타자를 진행하고, 끝까지 봤거나 짧은 로딩이면 준비가 끝나는 대로 시작한다. */
  tick(dt: number) {
    const session = this.current;
    if (!session) return;
    if (session.phase === "story") session.player.tick(dt);
    if (session.startWhenReady && session.ready) this.finish();
  }

  /** 로딩 연출 끝(건너뛰기·시작하기). 준비는 뒤에서 계속되고, 대화방에서 다시 연출을 틀지 않는다. */
  finish() {
    if (!this.current) return;
    this.current = null;
    if (this.context === "profile") this.startChat();
  }

  /** 미연시 모드를 끌 때: 대화를 시작하지 않고 연출만 닫는다. */
  close() {
    this.current = null;
  }

  /** 페이지가 바뀌었을 때: 프로필에서 시작한 연출은 그 프로필 화면에서만 이어 간다(준비는 뒤에서 계속). */
  leavePage(page: Page) {
    this.startFailed = false;
    if (this.current && !(page.kind === "profile" && this.context === "profile")) this.current = null;
  }

  private startChat() {
    this.startFailed = !clickStartChat(document);
  }

  toggleSkipTitle() {
    if (!this.current) return;
    this.skipped = !this.skipped;
    void setTitleSkipped(this.current.profile.plotId, this.skipped);
  }
}

/** 스탠딩에 쓰는 이미지 = 캐릭터마다 첫 이미지(대화 아바타와 같은 파일). 고품질이면 이것들만 누끼한다. */
function standingImages(profile: PlotProfile): string[] {
  return profile.characters.flatMap((c) => c.imageUrls.slice(0, 1));
}
