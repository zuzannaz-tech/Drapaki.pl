#!/usr/bin/env bash
# Wprowadza nowy / poprawiony plik modułu kolekcji: walidacja kompletności → HQ + Lite → maska powierzchni.
# usage: scripts/ingest_module.sh <ID> <plik.glb>      np. scripts/ingest_module.sh PLATFORM ~/BA_PLATFORM_WALL_BED_WEB.glb
set -euo pipefail
ID="$1"; SRC="$2"; OUT=public/collection; T=$(mktemp -d)
python3 - "$SRC" <<'PY'
import sys, struct
d = open(sys.argv[1], 'rb').read()
magic, ver, total = struct.unpack('<4sII', d[:12])
if magic != b'glTF': sys.exit('to nie jest plik GLB')
if len(d) < total: sys.exit(f'PLIK NIEKOMPLETNY: {len(d)} z {total} B ({len(d)/total:.0%}) — wgraj ponownie')
print(f'GLB kompletny: {total/1e6:.1f} MB')
PY
node scripts/lod_glb.mjs "$SRC" "$T/hq.glb" 200000
node scripts/lod_glb.mjs "$SRC" "$T/lite.glb" 45000
python3 scripts/pack_glb_textures.py "$T/hq.glb" "$OUT/$ID.glb" 2048 2048 1024
python3 scripts/pack_glb_textures.py "$T/lite.glb" "$OUT/$ID.lite.glb" 1024 1024 512
python3 scripts/surface_masks.py "$ID"
node scripts/measure_collection.mjs "$OUT/$ID.lite.glb"
rm -rf "$T"
echo "Gotowe. Dalej: src/data/collection.ts → $ID: available: true, usuń fileIssue, uzupełnij punkty mocowania z pomiaru;"
echo "            src/data/collectionMaterials.ts → MODULE_SURFACES.$ID ze statystyk maski powyżej."
