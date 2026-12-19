#!/usr/bin/env bash
set -euo pipefail
root="$(cd "$(dirname "$0")/.." && pwd)"
cd "$root"
violations=$(grep -RInE --include='*.ts' '(block|updatedBlock)\.status[[:space:]]*=[^=]|blockModel\.(findOneAndUpdate|updateOne|updateMany)' src \
  | grep -v 'src/disciplines/histopathology/phase5/phase5-block-state.service.ts' \
  | grep -v 'src/migrations/' \
  | grep -v '\.spec\.ts:' || true)
if [ -n "$violations" ]; then
  echo 'Block status writes outside Phase5BlockStateService:'
  echo "$violations"
  exit 1
fi
echo 'OK: no direct block status writes outside Phase5BlockStateService.'
