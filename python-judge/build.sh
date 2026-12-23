set -eu
python -m pip install --disable-pip-version-check -r requirements.txt
curl -fsSL --retry 2 https://registry.npmjs.org/@antonz/python-wasi/-/python-wasi-3.12.0.tgz -o python.tgz
echo "4dd16bb7749748d5cf712828e2ea999eff33e254cecf9f1b7a153cbdf9cd9628  python.tgz" | sha256sum -c -
tar -xOf python.tgz package/dist/python.wasm > python.wasm
tar -xOf python.tgz package/LICENSE > PYTHON-WASI-LICENSE
RAYON_NUM_THREADS=2 python -I guest.py --prepare
curl -fsSL --retry 2 https://registry.npmjs.org/quickjs-wasi/-/quickjs-wasi-3.10.0.tgz -o quickjs.tgz
echo "5a26ace6c2093516c79c7bb14121b1f304f46735eea680cd650b28ce76dcc17a  quickjs.tgz" | sha256sum -c -
tar -xOf quickjs.tgz package/quickjs.wasm > quickjs.wasm
tar -xOf quickjs.tgz package/LICENSE > QUICKJS-WASI-LICENSE
RAYON_NUM_THREADS=2 python -I js_guest.py --prepare
python validate.py
