import { WASI, ConsoleStdout, File, OpenFile } from "@bjorn3/browser_wasi_shim";

self.onmessage = async ({data}: MessageEvent<{code:string;input:string}>) => {
  let overflow = false;
  try {
    const res = await fetch("/qubira-python/312-v1.bin", {credentials:"omit", redirect:"error"});
    if (!res.ok || !res.body) throw new Error();
    const binary = await new Response(res.body.pipeThrough(new DecompressionStream("gzip"))).arrayBuffer();
    const wasmModule = await WebAssembly.compile(binary);
    const output: number[] = [], errors: number[] = [];
    function sink(target: number[]) {
      return new ConsoleStdout(chunk => {
        if (output.length + errors.length + chunk.length > 16384) {
          overflow = true;
          throw new Error("Output limit");
        }
        target.push(...chunk);
      });
    }
    // No preopened directories, network, JS bridge or inherited environment.
    const wasi = new WASI(["python", "-I", "-B", "-c", data.code], [], [
      new OpenFile(new File(new TextEncoder().encode(data.input), {readonly:true})),
      sink(output), sink(errors)
    ]);
    const instance = await WebAssembly.instantiate(wasmModule, {wasi_snapshot_preview1:wasi.wasiImport});
    self.postMessage({started:true});
    const status = wasi.start(instance as Parameters<typeof wasi.start>[0]);
    const decode = (bytes:number[]) => new TextDecoder().decode(Uint8Array.from(bytes));
    self.postMessage(status ? {error:decode(errors) || "Python exited with code " + status} : {output:decode(output)});
  } catch {
    self.postMessage({error:overflow ? "Output exceeds 16 KiB." : "Python could not run. Check connectivity or reduce memory use."});
  }
};
