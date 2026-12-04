#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
VENV_DIR="${ROOT_DIR}/.venv"

if ! command -v ffmpeg >/dev/null 2>&1 || ! command -v espeak-ng >/dev/null 2>&1; then
  sudo apt-get update -qq
  sudo apt-get install -y -qq --no-install-recommends ffmpeg espeak-ng
fi

if [[ ! -x "${VENV_DIR}/bin/edge-tts" ]]; then
  python3 -m venv "${VENV_DIR}"
  "${VENV_DIR}/bin/pip" install --disable-pip-version-check --quiet edge-tts
fi

exec env PORT=3000 NODE_ENV=development EDGE_TTS_BIN="${EDGE_TTS_BIN:-${VENV_DIR}/bin/edge-tts}" pnpm exec tsx watch server/_core/index.ts
