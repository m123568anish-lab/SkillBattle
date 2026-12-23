set -eu
python -m pip install --disable-pip-version-check -r requirements.txt
curl -fsSL --retry 2 https://registry.npmjs.org/@antonz/python-wasi/-/python-wasi-3.12.0.tgz -o python.tgz
echo "4dd16bb7749748d5cf712828e2ea999eff33e254cecf9f1b7a153cbdf9cd9628  python.tgz" | sha256sum -c -
tar -xOf python.tgz package/dist/python.wasm > python.wasm
tar -xOf python.tgz package/LICENSE > PYTHON-WASI-LICENSE
RAYON_NUM_THREADS=2 python -I guest.py --prepare
python validate.py
