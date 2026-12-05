#!/usr/bin/env bash
#
# scripts/assemble-final.sh — KIRO OS v2.0 final assembly & verification.
#
# What this script does:
#   1. Verifies the repo layout (.kiro, backend, assets, sandboxes, scripts).
#   2. Copies kiro-boot.html and kiro-os.html into sandboxes/ if they aren't there.
#   3. Runs `node --check` on every backend, assets, and scripts JS file.
#   4. Runs `bash -n` on every shell script in scripts/.
#   5. Runs the SHA-256 receipt verifier (scripts/verify-receipt.js) and asserts
#      it returns ok=true (against the on-disk chain in evidence/receipts.jsonl,
#      or against the empty chain if the file doesn't exist yet).
#   6. Prints a build manifest suitable for a git commit message.
#
# Exit non-zero if any check fails. Safe to re-run; it is idempotent.
#
# Usage:
#   bash scripts/assemble-final.sh
#
# Optional env:
#   KIRO_SKIP_GIT   if set to 1, skip the "prepare git commit" hints at the end.

set -euo pipefail

cd "$(dirname "$0")/.."
ROOT="$(pwd)"
echo "==> KIRO OS v2.0 — assemble-final.sh"
echo "    root: $ROOT"

fail=0
step() { printf '\n\033[1;34m==>\033[0m %s\n' "$1"; }
ok()   { printf '    \033[1;32m✓\033[0m %s\n' "$1"; }
bad()  { printf '    \033[1;31m✗\033[0m %s\n' "$1"; fail=1; }

step "1. Verify repository layout"
for d in .kiro .kiro/steering .kiro/specs .kiro/specs/kiroween-2026 .kiro/hooks backend assets sandboxes scripts workers tools; do
  if [ -d "$d" ]; then ok "dir exists: $d"; else bad "missing dir: $d"; fi
done
for f in index.html README.md backend/server.js backend/swarm.js backend/receipt.js backend/actions-bridge.js backend/ws-shim.js backend/package.json assets/kirogit.js assets/native-capabilities.js scripts/assemble-final.sh scripts/verify-receipt.js .kiro/steering/product.md .kiro/steering/tech.md .kiro/steering/agents.md .kiro/specs/kiroween-2026/spec.md; do
  if [ -f "$f" ]; then ok "file exists: $f"; else bad "missing file: $f"; fi
done

step "2. Ensure kiro-boot.html and kiro-os.html are in sandboxes/"
for f in kiro-boot.html kiro-os.html KIRO-OS-standalone.html; do
  if [ -f "sandboxes/$f" ]; then ok "sandboxes/$f present"; else bad "sandboxes/$f missing"; fi
done
for f in shipos.html kirogit.html apps.html tahoe.html; do
  if [ -f "sandboxes/$f" ]; then ok "v2 sandbox present: sandboxes/$f"; else bad "v2 sandbox missing: sandboxes/$f"; fi
done

step "3. node --check on every backend / assets / scripts JS file"
if ! command -v node >/dev/null 2>&1; then
  bad "node not found on PATH"
else
  ok "node $(node --version)"
  while IFS= read -r -d '' f; do
    if node --check "$f" 2>/dev/null; then ok "node --check $f"; else bad "node --check $f"; fi
  done < <(find backend assets scripts -type f \( -name '*.js' -o -name '*.mjs' \) -print0)
fi

step "4. bash -n on every shell script"
while IFS= read -r -d '' f; do
  if bash -n "$f" 2>/dev/null; then ok "bash -n $f"; else bad "bash -n $f"; fi
done < <(find scripts -type f -name '*.sh' -print0)

step "5. SHA-256 receipt chain verifier"
if [ -f scripts/verify-receipt.js ] && command -v node >/dev/null 2>&1; then
  if node scripts/verify-receipt.js >/tmp/kiro-verify.out 2>&1; then
    ok "verify-receipt.js ran"
    if grep -q '"ok"[[:space:]]*:[[:space:]]*true' /tmp/kiro-verify.out; then
      ok "chain valid: $(grep -o '"count"[[:space:]]*:[[:space:]]*[0-9]*' /tmp/kiro-verify.out | head -1)"
    else
      bad "chain broken: $(cat /tmp/kiro-verify.out)"
    fi
  else
    bad "verify-receipt.js failed: $(cat /tmp/kiro-verify.out)"
  fi
else
  bad "verify-receipt.js or node missing"
fi

step "6. Smoke-test the unified server (optional, port 17799)"
if command -v node >/dev/null 2>&1 && [ -f backend/server.js ]; then
  KIRO_BRIDGE_TOKEN=assemble-test PORT=17799 KIRO_RECEIPTS_FILE=/tmp/kiro-assemble-receipts.jsonl \
    node backend/server.js >/tmp/kiro-srv.log 2>&1 &
  SRV=$!
  sleep 1
  if curl -sf -H "Authorization: Bearer assemble-test" http://127.0.0.1:17799/receipts >/dev/null 2>&1; then
    ok "GET /receipts (200)"
  else
    bad "GET /receipts failed"
  fi
  if curl -sf -X POST -H "Authorization: Bearer assemble-test" http://127.0.0.1:17799/receipts/verify >/dev/null 2>&1; then
    ok "POST /receipts/verify (200)"
  else
    bad "POST /receipts/verify failed"
  fi
  kill $SRV 2>/dev/null || true
  wait $SRV 2>/dev/null || true
fi

step "7. Build manifest"
cat <<EOF
------------------------------------------------------------------------
KIRO OS v2.0 — Final Release
Built:     $(date -u +%Y-%m-%dT%H:%M:%SZ)
Root:      $ROOT
Sandboxes: $(find sandboxes -name '*.html' | wc -l) HTML pages
Backend:   $(find backend -name '*.js' | wc -l) JS modules
Assets:    $(find assets -name '*.js' -o -name '*.css' -o -name '*.json' | wc -l) files
Scripts:   $(find scripts -type f | wc -l) files
Receipts:  $(node scripts/verify-receipt.js 2>/dev/null | grep -o '"count"[[:space:]]*:[[:space:]]*[0-9]*' | head -1 || echo 'count: 0')
------------------------------------------------------------------------
EOF

if [ "${KIRO_SKIP_GIT:-0}" != "1" ] && [ -d .git ]; then
  step "8. Git prep (hints)"
  echo "    git add -A"
  echo "    git commit -m 'release: KIRO OS v2.0 — unified top-bar launcher, KiroGit, native DID/Wallet/Comms syscalls'"
  echo "    git tag v2.0.0"
  echo "    git remote add origin https://github.com/chithramathew/Kiro-OS--Agentic-Browser-Harness.git"
  echo "    git push -u origin main --tags"
fi

if [ $fail -eq 0 ]; then
  printf '\n\033[1;32m==> KIRO OS v2.0 assembly OK\033[0m\n'
  exit 0
else
  printf '\n\033[1;31m==> KIRO OS v2.0 assembly FAILED (see ✗ above)\033[0m\n'
  exit 1
fi
