// 크롬 콘텐츠 스크립트는 ES 모듈로 로드할 수 없어서, 진입점마다 하나의 IIFE 파일로 묶는다.
// 결과물 폴더 dist/를 chrome://extensions에서 "압축해제된 확장 프로그램"으로 로드한다.
import * as esbuild from "esbuild";
import { cpSync, rmSync } from "node:fs";

const watch = process.argv.includes("--watch");

rmSync("dist", { recursive: true, force: true });
cpSync("public", "dist", { recursive: true });

const options = {
  entryPoints: {
    frame: "src/frame/main.ts", // 제타 대화 iframe(frame.pingpong.ai) 안: 읽기·조작
    top: "src/top/main.ts", // 바깥 페이지(zeta-ai.io): 미연시 화면
  },
  outdir: "dist",
  bundle: true,
  format: "iife",
  target: "chrome120",
  sourcemap: watch ? "inline" : false,
  loader: { ".css": "text" },
  logLevel: "info",
};

if (watch) {
  const ctx = await esbuild.context(options);
  await ctx.watch();
} else {
  await esbuild.build(options);
}
