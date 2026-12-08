#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT_DIR="$(cd "${SCRIPT_DIR}/.." && pwd)"

GNOKEY_BIN="${GNOKEY_BIN:-/mnt/d/03-ai-content-data/bounty-factory/tools/bin/gnokey}"
if ! command -v "$GNOKEY_BIN" >/dev/null 2>&1; then
  GNOKEY_BIN="$(command -v gnokey || true)"
fi
if [ -z "$GNOKEY_BIN" ]; then
  echo "ERROR: gnokey binary not found. Set GNOKEY_BIN or add gnokey to PATH." >&2
  exit 1
fi

KEY_NAME="${GNO_KEY_NAME:-veriledger-deployer}"
DEPLOYER_ADDR="${GNO_DEPLOYER_ADDR:-g19hmgm8zj0uyss4v5g98p2n9x8nu2epvldmqyp4}"
CHAIN_ID="${GNO_CHAIN_ID:-onyx-1}"
RPC_URL="${GNO_RPC_URL:-https://rpc.latest.testnets.gno.land:443}"

ESCROW_PKG="gno.land/p/${DEPLOYER_ADDR}/escrowmath"
REALM_PKG="gno.land/r/${DEPLOYER_ADDR}/veriledger"

echo "=== VeriLedger Testnet Deployer ==="
echo "Network:  ${CHAIN_ID} (${RPC_URL})"
echo "Key:      ${KEY_NAME}"
echo "Address:  ${DEPLOYER_ADDR}"
echo ""

ACCT_OUT="$("$GNOKEY_BIN" query "auth/accounts/${DEPLOYER_ADDR}" -remote "$RPC_URL" 2>&1 || true)"
echo "$ACCT_OUT"

if echo "$ACCT_OUT" | grep -q "data: null"; then
  echo ""
  echo "ACTION REQUIRED (1-click faucet claim):"
  echo "  1. Open https://faucet.gno.land in your browser"
  echo "  2. Select Network: Onyx (onyx-1)"
  echo "  3. Paste Address:  ${DEPLOYER_ADDR}"
  echo "  4. Complete reCAPTCHA and claim GNOT"
  echo "  5. Re-run: ./scripts/deploy_testnet.sh"
  exit 2
fi

echo ""
echo "[1/2] Deploying ${ESCROW_PKG}..."
"$GNOKEY_BIN" maketx addpkg \
  -pkgpath "$ESCROW_PKG" \
  -pkgdir "${ROOT_DIR}/contracts/p/escrowmath" \
  -gas-fee 50000ugnot \
  -gas-wanted 10000000 \
  -max-deposit 10000000ugnot \
  -chainid "$CHAIN_ID" \
  -remote "$RPC_URL" \
  -broadcast \
  "$KEY_NAME"

echo ""
echo "[2/2] Deploying ${REALM_PKG}..."
"$GNOKEY_BIN" maketx addpkg \
  -pkgpath "$REALM_PKG" \
  -pkgdir "${ROOT_DIR}/contracts/r/veriledger" \
  -gas-fee 100000ugnot \
  -gas-wanted 20000000 \
  -max-deposit 50000000ugnot \
  -chainid "$CHAIN_ID" \
  -remote "$RPC_URL" \
  -broadcast \
  "$KEY_NAME"

echo ""
echo "DEPLOYED!"
echo "Gnoweb URL: https://latest.testnets.gno.land/r/${DEPLOYER_ADDR}/veriledger"
