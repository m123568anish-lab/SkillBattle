import variant from "@jitl/quickjs-singlefile-browser-release-sync";
import { newQuickJSWASMModuleFromVariant } from "quickjs-emscripten-core";

self.onmessage = async ({ data }: MessageEvent<{ code: string; input: string }>) => {
  try {
    const engine = await newQuickJSWASMModuleFromVariant(variant);
    const vm = engine.newContext();
    try {
      vm.runtime.setMemoryLimit(16 * 1024 * 1024);
      vm.runtime.setMaxStackSize(256 * 1024);
      const deadline = performance.now() + 1200;
      vm.runtime.setInterruptHandler(() => performance.now() >= deadline);
      // Only input and a bounded text sink exist inside the guest.
      let output = "";
      const write = vm.newFunction("__print", value => {
        if (!value || vm.typeof(value) !== "string") throw new Error("Expected text");
        const text = vm.getString(value);
        if (output.length + text.length > 16384) throw new Error("Output limit exceeded");
        output += text;
      });
      vm.setProp(vm.global, "__print", write);
      write.dispose();
      const result = vm.evalCode(`
        globalThis.console = { log: (...args) => __print(args.join(" ") + "\\n") };
        globalThis.require = name => {
          if (name !== "fs" && name !== "node:fs") throw Error("Only stdin is available");
          return { readFileSync: () => ${JSON.stringify(data.input)} };
        };
        globalThis.process = { stdout: { write: value => __print(String(value)) } };
        (function () {
        ${data.code}
        })();
      `);
      if (result.error) {
        result.error.dispose();
        self.postMessage({error: performance.now() >= deadline ? "Time limit reached." : "Check your JavaScript syntax, runtime or output size."});
      } else {
        result.value.dispose();
        self.postMessage({output});
      }
    } finally {
      vm.dispose();
    }
  } catch {
    self.postMessage({error: "Browser runner unavailable. Your draft is safe."});
  }
};
