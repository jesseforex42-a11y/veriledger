#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT_DIR="$(cd "${SCRIPT_DIR}/.." && pwd)"
GNO_ROOT="${GNO_ROOT:-/mnt/d/03-ai-content-data/bounty-factory/tools/gno}"
GNODEV_BIN="${GNODEV_BIN:-/mnt/d/03-ai-content-data/bounty-factory/tools/bin/gnodev}"

exec "$GNODEV_BIN" local \
  -root "$GNO_ROOT" \
  -extra-root "${ROOT_DIR}/contracts" \
  -add-account "g19hmgm8zj0uyss4v5g98p2n9x8nu2epvldmqyp4=100000000ugnot" \
  -add-account "g1qlj4xvlanqeuh8hp7d3mfrvr2le7xldrrv905f=100000000ugnot" \
  -add-account "g1dmt3sa5ucvecxuhf3j6ne5r0e3z4x7h6c03xc0=100000000ugnot" \
  -add-account "g1akeqsvhucjt8gf5yupyzjxsjd29wv8fayng37c=100000000ugnot" \
  -node-rpc-listener "127.0.0.1:26657" \
  -web-listener "127.0.0.1:8888" \
  -web-home "/r/g19hmgm8zj0uyss4v5g98p2n9x8nu2epvldmqyp4/veriledger" \
  -no-watch \
  -empty-blocks=false \
  "${ROOT_DIR}/contracts/p/escrowmath" \
  "${ROOT_DIR}/contracts/r/veriledger"
