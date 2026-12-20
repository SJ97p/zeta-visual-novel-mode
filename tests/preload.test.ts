// 그림 미리 받기: 같은 주소는 한 번만 받고, 실패한 주소는 다시 받으라고 할 때만 새로 받는지 검사한다.
import { expect, it, vi } from "vitest";
import { preload } from "../src/top/images/preload";

it("실패한 그림은 retry일 때만 다시 받고, 받은 그림은 다시 받지 않는다", async () => {
  let online = false;
  let requests = 0;
  vi.stubGlobal(
    "Image",
    class {
      src = "";
      decode() {
        requests += 1;
        return online ? Promise.resolve() : Promise.reject(new Error("받지 못함"));
      }
    },
  );
  expect(await preload("a.png")).toBe(false);
  online = true;
  expect(await preload("a.png")).toBe(false);
  expect(requests).toBe(1);
  expect(await preload("a.png", true)).toBe(true);
  expect(await preload("a.png", true)).toBe(true);
  expect(requests).toBe(2);
});
