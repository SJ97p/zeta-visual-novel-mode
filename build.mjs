// 크롬 콘텐츠 스크립트는 ES 모듈로 로드할 수 없어서, 진입점마다 하나의 IIFE 파일로 묶는다.
// 누끼 모델을 돌리는 offscreen 문서만 ES 모듈(onnxruntime-web이 모듈 방식).
// 결과물 폴더 dist/를 chrome://extensions에서 "압축해제된 확장 프로그램"으로 로드한다.
import * as esbuild from "esbuild";
import { cpSync, mkdirSync, rmSync } from "node:fs";

const watch = process.argv.includes("--watch");

rmSync("dist", { recursive: true, force: true });
cpSync("public", "dist", { recursive: true });
// onnxruntime-web의 WASM 실행 파일(단일·다중 스레드 겸용 SIMD 빌드).
mkdirSync("dist/ort", { recursive: true });
cpSync("node_modules/onnxruntime-web/dist/ort-wasm-simd-threaded.wasm", "dist/ort/ort-wasm-simd-threaded.wasm");

const common = {
  outdir: "dist",
  bundle: true,
  target: "chrome120",
  sourcemap: watch ? "inline" : false,
  loader: { ".css": "text" },
  logLevel: "info",
};

const builds = [
  {
    ...common,
    format: "iife",
    entryPoints: {
      frame: "src/frame/main.ts", // 제타 대화 iframe(frame.pingpong.ai) 안: 읽기·조작
      top: "src/top/main.ts", // 바깥 페이지(zeta-ai.io): 미연시 화면
      background: "src/background/background.ts", // 서비스 워커: 누끼 요청 중계
    },
  },
  {
    ...common,
    format: "esm",
    entryPoints: { offscreen: "src/cutout/offscreen.ts" }, // 누끼 모델 실행
  },
];

if (watch) {
  for (const options of builds) await (await esbuild.context(options)).watch();
} else {
  await Promise.all(builds.map((options) => esbuild.build(options)));
}
