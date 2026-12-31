#!/usr/bin/env bash
# A bővítmény csomagja: átmásolja a közös mezőkatalógust, és elkészíti a letölthető zipet (azonos forrásból bájtra azonos fájl).
set -euo pipefail
cd "$(dirname "$0")/../.."
cp kgfb-mezok.js bovitmeny/kgfb/mezok.js
python3 - <<'PY'
import os, zipfile
gy, ki = "bovitmeny/kgfb", "bovitmeny/kgfb-kitolto.zip"
with zipfile.ZipFile(ki, "w", zipfile.ZIP_DEFLATED, compresslevel=9) as z:
    for f in sorted(os.listdir(gy)):
        i = zipfile.ZipInfo("kgfb-kitolto/" + f, (2026, 1, 1, 0, 0, 0)); i.compress_type = zipfile.ZIP_DEFLATED; i.external_attr = 0o644 << 16
        z.writestr(i, open(os.path.join(gy, f), "rb").read())
print(ki, os.path.getsize(ki), "bájt")
PY
