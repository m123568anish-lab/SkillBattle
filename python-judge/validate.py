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
