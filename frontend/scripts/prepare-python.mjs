// Prepare the pinned CPython WASI build for offline execution after first load.
import { createHash } from "node:crypto";
import { readFileSync, mkdirSync, writeFileSync, copyFileSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { dirname, resolve } from "node:path";
import { createRequire } from "node:module";
const source = dirname(createRequire(import.meta.url).resolve("@antonz/python-wasi"));
const bytes = readFileSync(resolve(source, "python.wasm"));
if (createHash("sha256").update(bytes).digest("hex") !== "e5dc5a398b07b54ea8fdb503bf68fb583d533f10ec3f930963e02b9505f7a763")
  throw new Error("Review the new Python WASM memory layout before updating");
// Verified section 5 declares a single memory with 160 initial pages.
// Add a maximum of 1024 pages (64 MiB) without changing any code section.
const capped = Buffer.concat([bytes.subarray(0,14123), Buffer.from([5,6,1,1,160,1,128,8]), bytes.subarray(14129)]);
if (!WebAssembly.validate(capped)) throw new Error("Invalid bounded Python runtime");
mkdirSync("public/qubira-python", {recursive:true});
writeFileSync("public/qubira-python/312-v1.bin", gzipSync(capped));
copyFileSync(resolve(source,"../LICENSE"),"public/qubira-python/LICENSE.txt");
writeFileSync("public/qubira-python/NOTICE.txt","Python 3.12 WASI by VMware Labs, distributed by @antonz/python-wasi. Qubira added a memory maximum and compression. Python license: https://docs.python.org/3.12/license.html");
