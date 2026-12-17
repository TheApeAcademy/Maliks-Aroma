#!/usr/bin/env bash
# Rebuild the boutique from the configs: Blender generates the GLBs, glTF Transform compresses them
# into web/public/models. Usage:
#   ./scripts/build.sh            # GLBs only (fast)
#   ./scripts/build.sh --render   # also render preview images into build/
# BLENDER=/path/to/blender ./scripts/build.sh   to use a specific Blender.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
BLENDER="${BLENDER:-blender}"
RENDER=""
[[ "${1:-}" == "--render" ]] && RENDER=1

run() {  # run a build script with Blender, or with the pip bpy module if BLENDER_PY is set
  local script="$1"; shift
  if [[ -n "${BLENDER_PY:-}" ]]; then "$BLENDER_PY" "$script" "$@"
  else "$BLENDER" -b --factory-startup -P "$script" -- "$@"; fi
}

cd "$ROOT"
run blender/scripts/build_stand.py --out build/stand.raw.glb ${RENDER:+--render build/stand_preview.png}
run blender/scripts/build_store.py --out build/store.raw.glb --blend build/store.blend ${RENDER:+--render build/store_preview.png}
mkdir -p web/src/data && cp blender/config/catalogue.json web/src/data/catalogue.json  # for the product info panel
(cd web && npm run -s optimize:models)
echo "Done. Start the web app: cd web && npm install && npm run dev"
