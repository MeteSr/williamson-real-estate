#!/usr/bin/env bash
# Fails if the build output is missing the files the Internet Computer needs
# to serve the custom domain. Without them the domain's TLS certificate
# cannot renew and www.sellingpelicanbay.com goes down.
set -euo pipefail
OUT="${1:-out}"
fail=0
for d in sellingpelicanbay.com www.sellingpelicanbay.com; do
  if ! grep -qxF "$d" "$OUT/.well-known/ic-domains" 2>/dev/null; then
    echo "::error::$OUT/.well-known/ic-domains is missing or does not list $d (keep it in public/.well-known/)"
    fail=1
  fi
done
if ! grep -q '".well-known"' "$OUT/.ic-assets.json5" 2>/dev/null; then
  echo "::error::$OUT/.ic-assets.json5 is missing or does not include .well-known (keep it in public/)"
  fail=1
fi
[ "$fail" -eq 0 ] && echo "Custom domain files present in $OUT/"
exit "$fail"
