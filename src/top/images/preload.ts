// 이미지를 화면에 띄우기 전에 미리 받아 디코딩까지 끝내 둔다.
// 대본에 등장하는 캐릭터 이미지·CG·배경을 대화가 들어오자마자 받아 두면, 실제로 보여 줄 때 끊김이 없다.

/** 디코딩된 이미지를 붙잡아 두어 브라우저가 버리지 않게 한다. */
const images = new Map<string, HTMLImageElement>();
const jobs = new Map<string, Promise<boolean>>();
/** 받지 못한 주소. 다시 받아 보라고 할 때(retry)만 새로 받는다 — 매번 새로 받으면 대본이 바뀔 때마다 요청이 나간다. */
const failed = new Set<string>();

// 받아서 디코딩까지 끝나면 true, 실패하면 false. 같은 주소는 한 번만 받고, retry면 앞서 실패한 주소를 다시 받는다.
/** 이미지를 미리 받아 디코딩까지 끝내 둔다. 같은 주소는 한 번만 받고, 실패한 주소는 요청할 때만 다시 받는다. 구현: SJ97p */
export function preload(url: string, retry = false): Promise<boolean> {
  if (retry && failed.delete(url)) jobs.delete(url);
  let job = jobs.get(url);
  if (!job) {
    const img = new Image();
    img.decoding = "async";
    img.src = url;
    images.set(url, img);
    job = img.decode().then(
      () => true,
      () => {
        failed.add(url);
        return false;
      },
    );
    jobs.set(url, job);
  }
  return job;
}

export function preloadAll(urls: Iterable<string | null>) {
  for (const url of urls) if (url) void preload(url);
}
