"""Synchronous JavaScript inside one fuel-metered QuickJS WASI instance."""
import hashlib
import json
from pathlib import Path
import sys
import time

import wasmtime as w

ROOT = Path(__file__).resolve().parent
ARTIFACT = ROOT / "quickjs.cwasm"


def engine():
    config = w.Config()
    config.consume_fuel = True
    config.cranelift_opt_level = "speed"
    return w.Engine(config)


def prepare():
    binary = (ROOT / "quickjs.wasm").read_bytes()
    if hashlib.sha256(binary).hexdigest() != "5444a33a3abf9aadf00fe54ee345911aef39bce9fa2abf5b272ba4154eee17a4":
        raise RuntimeError("QuickJS digest mismatch")
    ARTIFACT.write_bytes(w.Module(engine(), binary).serialize())


BOOT = r"""
((input) => {
  let out = "", overflow = false;
  const append = value => {
    if (overflow || value.length + out.length > 65536) {
      overflow = true;
      throw new RangeError("Output limit exceeded");
    }
    out += value;
    return true;
  };
  const log = (...args) => append(args.map(String).join(" ") + "\n");
  globalThis.print = log;
  globalThis.console = {log, info:log};
  globalThis.process = {stdin:{fd:0}, stdout:{write:value=>append(String(value))}};
  globalThis.require = name => {
    if (name !== "fs" && name !== "node:fs") throw Error("Only stdin via fs is supported");
    return {readFileSync: fd => {
      if (fd !== 0 && fd !== "/dev/stdin") throw Error("Only stdin is supported");
      return input;
    }};
  };
  const lines = input.split(/\r?\n/);
  let index = 0;
  globalThis.readline = () => lines[index++];
  Object.defineProperty(globalThis, "__qubiraReadOutput", {
    value: () => (overflow ? "!" : ".") + out
  });
})
"""


def run(code, data):
    eng = engine()
    module = w.Module.deserialize_file(eng, str(ARTIFACT))
    linker = w.Linker(eng)
    linker.define_wasi()

    def deny(*args):
        raise w.Trap("Host callbacks are disabled")

    for imp in module.imports:
        if imp.module == "env":
            func = (lambda *args: 0) if imp.name == "host_get_timezone_offset" else deny
            linker.define_func("env", imp.name, imp.type, func)

    start = time.monotonic()
    out, err, limited, timed = "", "", False, False
    status = 0
    with w.Store(eng) as store:
        store.set_limits(memory_size=64 * 1024 * 1024, instances=1, memories=1, tables=3)
        store.set_fuel(600_000_000)
        store.set_wasi(w.WasiConfig())
        api = linker.instantiate(store, module).exports(store)
        mem = api["memory"]

        def call(name, *args):
            return api[name](store, *args)

        def put(b):
            ptr = call("malloc", len(b) + 1)
            if not ptr:
                raise ValueError("Memory limit")
            mem.write(store, b + b"\x00", ptr)
            return ptr

        def evaluate(src):
            b = src.encode()
            return call("qjs_eval", put(b), len(b), filename, 0)

        def read(value):
            size_at = put(bytes(4))
            addr = call("qjs_get_string_len", value, size_at)
            size = int.from_bytes(mem.read(store, size_at, size_at + 4), "little")
            if not addr or size > 65537:
                raise ValueError("Output limit exceeded")
            return mem.read(store, addr, addr + size).decode(errors="replace")

        call("_initialize")
        if call("qjs_init") != 0:
            raise RuntimeError("QuickJS initialization failed")
        call("qjs_set_memory_limit", 40 * 1024 * 1024)
        filename = put(b"Main.js")
        if call("qjs_is_exception", evaluate(BOOT + "(" + json.dumps(data) + ")")):
            raise RuntimeError("Input setup failed")
        try:
            value = evaluate(code)
            if call("qjs_is_exception", value):
                status = 1
                err = read(call("qjs_get_exception"))[:2048] or "JavaScript exception"
            result = evaluate("globalThis.__qubiraReadOutput()")
            if call("qjs_is_exception", result):
                raise ValueError("Could not read output")
            report = read(result)
            limited = report.startswith("!")
            out = report[1:]
        except w.Trap as exc:
            timed = exc.trap_code == w.TrapCode.OUT_OF_FUEL
            status = 124 if timed else 1
            err = "Time limit exceeded" if timed else "JavaScript execution stopped"
        except ValueError as exc:
            status = 1
            err = str(exc)
            limited = err == "Output limit exceeded"
    if limited or len(out.encode()) + len(err.encode()) > 65536:
        limited, status, out, err = True, 1, "", "Output limit exceeded"
    return dict(success=status == 0, stdout=out, stderr=err, exit_code=status,
                runtime_ms=(time.monotonic()-start)*1000, memory_mb=0, timed_out=timed,
                killed=limited or timed, stage="run", output_limited=limited,
                memory_limited=False, memory_measured=False)


if __name__ == "__main__":
    if sys.argv[1:] == ["--prepare"]:
        prepare()
    else:
        request = json.load(sys.stdin)
        print(json.dumps(run(request["source_code"], request["stdin"])))
