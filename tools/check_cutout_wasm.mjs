// 개발용 점검: 브라우저에서 쓰는 것과 같은 onnxruntime-web WASM 엔진으로 int8 누끼 모델이 실행되는지와 1회 시간을 잰다.
// 실행: node tools/check_cutout_wasm.mjs
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname } from "node:path";
import { pathToFileURL } from "node:url";
import * as ort from "onnxruntime-web/wasm";

const dist = pathToFileURL(dirname(createRequire(import.meta.url).resolve("onnxruntime-web/wasm")) + "/").href;
ort.env.wasm.wasmPaths = dist;
ort.env.wasm.numThreads = 1;

const model = readFileSync("public/models/isnetis-int8.onnx");
let t = performance.now();
const session = await ort.InferenceSession.create(model, { executionProviders: ["wasm"] });
console.log(`load ${(performance.now() - t).toFixed(0)}ms  in=${session.inputNames} out=${session.outputNames}`);

const size = 1024;
const input = new ort.Tensor("float32", new Float32Array(3 * size * size).fill(0.5), [1, 3, size, size]);
t = performance.now();
const out = await session.run({ [session.inputNames[0]]: input });
const data = out[session.outputNames[0]].data;
console.log(`run ${(performance.now() - t).toFixed(0)}ms (1 thread)  dims=${out[session.outputNames[0]].dims}  sample=${data[0].toFixed(3)}`);
