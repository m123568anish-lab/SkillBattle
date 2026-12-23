"""Run one disposable WASI instance. Never evaluate source in host Python."""
import hashlib
import json
import sys
import tempfile
import time
from pathlib import Path
import wasmtime as w

def engine():
    config = w.Config()
    config.target = "x86_64-unknown-linux-gnu"
    config.consume_fuel = True
    config.cranelift_opt_level = "speed"
    return w.Engine(config)

artifact = Path(__file__).with_name("python.cwasm")

def prepare():
    source = Path("python.wasm").read_bytes()
    if hashlib.sha256(source).hexdigest() != "e5dc5a398b07b54ea8fdb503bf68fb583d533f10ec3f930963e02b9505f7a763":
        raise ValueError("Unexpected CPython WASI binary")
    artifact.write_bytes(w.Module(engine(), source).serialize())

def run(code, data):
    e = engine()
    module = w.Module.deserialize_file(e, str(artifact))
    linker = w.Linker(e)
    linker.define_wasi()
    store = w.Store(e)
    store.set_limits(memory_size=64*1024*1024, instances=1, tables=4, memories=1)
    store.set_fuel(600_000_000)
    cfg = w.WasiConfig()
    cfg.argv = ["python", "-I", "-B", "-c", code]
    cfg.env = []
    out, err = bytearray(), bytearray()
    limited = False
    def capture(dest):
        def write(buf):
            nonlocal limited
            if len(out)+len(err)+len(buf)>65536:
                limited = True
                return -1
            dest.extend(buf)
            return len(buf)
        return write
    cfg.stdout_custom = capture(out)
    cfg.stderr_custom = capture(err)
    status = 0
    timed = False
    with tempfile.NamedTemporaryFile() as stdin:
        stdin.write(data.encode())
        stdin.flush()
        cfg.stdin_file = stdin.name
        store.set_wasi(cfg)
        obj = linker.instantiate(store, module)
        start = time.monotonic()
        try:
            obj.exports(store)["_start"](store)
        except w.ExitTrap as exc:
            status = exc.code
        except w.Trap as exc:
            timed = exc.trap_code == w.TrapCode.OUT_OF_FUEL
            status = 124 if timed else 1
        elapsed = (time.monotonic()-start)*1000
        store.close()
    if limited:
        status = 1
        err = b"Output limit exceeded"
    return dict(success=status==0, stdout=out.decode(errors="replace"), stderr=err.decode(errors="replace"),
        exit_code=status, runtime_ms=elapsed, memory_mb=0, timed_out=timed, killed=limited or timed,
        stage="run", output_limited=limited, memory_limited=False, memory_measured=False)

if __name__ == "__main__":
    if sys.argv[1:] == ["--prepare"]:
        prepare()
    else:
        request = json.load(sys.stdin)
        print(json.dumps(run(request["source_code"], request["stdin"])))
