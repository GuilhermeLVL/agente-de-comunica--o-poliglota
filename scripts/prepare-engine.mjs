/** Copies the WebAssembly files the local interpreter needs from node_modules to public/. Runs before dev and build. */
import { cpSync, existsSync, mkdirSync } from 'node:fs';
const root = new URL('..', import.meta.url).pathname;
const copy = (from, to, files) => {
  mkdirSync(root + to, { recursive: true });
  for (const f of files) { if (!existsSync(root + from + f)) throw new Error(`Missing ${from}${f}. Run npm install.`); cpSync(root + from + f, root + to + f); }
};
copy('node_modules/@browsermt/bergamot-translator/worker/', 'public/bergamot/', ['translator-worker.js', 'bergamot-translator-worker.js', 'bergamot-translator-worker.wasm']);
copy('node_modules/onnxruntime-web/dist/', 'public/ort/', ['ort-wasm-simd-threaded.asyncify.mjs', 'ort-wasm-simd-threaded.asyncify.wasm', 'ort-wasm-simd-threaded.mjs', 'ort-wasm-simd-threaded.wasm', 'ort-wasm-simd-threaded.jsep.mjs', 'ort-wasm-simd-threaded.jsep.wasm']);
