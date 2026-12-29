"use client";

const runtimes: Record<string, [string, string, string]> = {
  python: ["py", "python:3.12-slim", "python Main.py"],
  javascript: ["js", "node:22-slim", "node Main.js"],
  cpp: ["cpp", "gcc:14", "g++ -std=c++17 Main.cpp -o main && ./main"],
  java: ["java", "eclipse-temurin:21-jdk", "javac Main.java && java Main"],
};

export function SampleKit({
  language,
  code,
  samples,
}: {
  language: string;
  code: string;
  samples: ReadonlyArray<{ input: string; output: string }>;
}) {
  if (!samples.length || !runtimes[language]) return null;
  const [ext, image, command] = runtimes[language];
  function save() {
    const data = JSON.stringify([
      code,
      samples.map((s) => [s.input, s.output]),
    ]);
    const script = `# Qubira public example check. Review your code before running.
import json, pathlib, subprocess, tempfile
code, cases = json.loads(bytes.fromhex("${Array.from(new TextEncoder().encode(data), (x) => x.toString(16).padStart(2, "0")).join("")}"))
with tempfile.TemporaryDirectory() as folder:
    source = pathlib.Path(folder, "Main.${ext}")
    source.write_text(code, encoding="utf-8")
    source.chmod(0o644)
    for index, (stdin, expected) in enumerate(cases, 1):
        args = ["docker","run","--pull=never","--rm","-i","--network=none",
                "--memory=768m","--cpus=1","--pids-limit=96","--cap-drop=ALL",
                "--security-opt=no-new-privileges","--user=65534:65534","--read-only",
                "--tmpfs","/tmp:rw,exec,size=128m","-w","/tmp",
                "--mount",f"type=bind,source={source},target=/Main.${ext},readonly",
                "${image}","sh","-c","cp /Main.${ext} . && timeout 12 sh -c '${command}'"]
        with tempfile.TemporaryFile() as out, tempfile.TemporaryFile() as err:
            result = subprocess.run(args, input=(stdin+"\\n").encode(), stdout=out, stderr=err, timeout=35)
            out.seek(0)
            err.seek(0)
            actual = out.read(65536).decode(errors="replace").strip()
            passed = result.returncode == 0 and actual == expected.strip()
            print("Example", index, "PASS" if passed else "FAIL")
            if not passed:
                print("Expected",repr(expected),"Received",repr(actual),repr(err.read(1024)))
`;
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([script], { type: "text/plain" }));
    a.download = "qubira_examples.py";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 3000);
  }
  return (
    <details className="rounded-xl border border-white/15 p-3 text-sm text-slate-200">
      <summary className="cursor-pointer font-bold">
        Local test kit · {samples.length} public examples
      </summary>
      <p className="my-2">
        On a computer with Python 3 and Docker, run{" "}
        <code>docker pull {image}</code> once. Download your current solution
        and examples together, then run <code>python qubira_examples.py</code>{" "}
        in Downloads. Runs in a container without network access. Use only your
        own code. No XP.
      </p>
      <button
        type="button"
        className="min-h-11 underline"
        disabled={!code.trim()}
        onClick={save}
      >
        Download sample runner
      </button>
    </details>
  );
}
