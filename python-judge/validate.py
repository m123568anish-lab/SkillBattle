import os
import secrets
os.environ["EXECUTION_WORKER_TOKEN"] = secrets.token_hex(32)
from api import execute

def check(code, data=""):
    return execute({"source_code":code, "stdin":data})

assert check("import sys; print(sys.stdin.read().strip())","abc")["stdout"]=="abc\n"
assert check("import os; print(os.getenv('EXECUTION_WORKER_TOKEN'))")["stdout"]=="None\n"
assert not check("open('/etc/passwd').read()")["success"]
assert not check("print(1/0)")["success"]
assert not check("x=bytearray(150000000)")["success"]
assert check("print('z'*75000)")["output_limited"]
assert check("while True: pass")["timed_out"]
assert check("print(42)")["stdout"]=="42\n"
print("WASI isolation and recovery checks passed")

def js(code, data=""):
    return execute({"language":"javascript","source_code":code,"stdin":data})

assert js("console.log(require('fs').readFileSync(0,'utf8').trim())","abc")["stdout"]=="abc\n"
assert js("console.log(readline(), readline())","3\r\n5")["stdout"]=="3 5\n"
assert js("process.stdout.write('ok')")["stdout"]=="ok"
assert js("console.log(typeof process.env, typeof fetch)")["stdout"]=="undefined undefined\n"
assert not js("require('fs').readFileSync('/etc/passwd')")["success"]
assert not js("require('child_process')")["success"]
assert not js("let = ;")["success"]
assert not js("throw Error('oops')")["success"]
assert js("console.log('x'.repeat(70000))")["output_limited"]
assert js("console.log('字'.repeat(30000))")["output_limited"]
assert not js("new ArrayBuffer(100000000)")["success"]
assert js("for(;;){}")["timed_out"]
assert js("console.log('✓')")["stdout"]=="✓\n"
assert check("print(8)")["stdout"]=="8\n"
print("QuickJS isolation, I/O, limits and recovery checks passed")
