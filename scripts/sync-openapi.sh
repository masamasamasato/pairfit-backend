#!/usr/bin/env bash
# pairfit-swagger の main から openapi/openapi.yaml を取得し、型定義を再生成する。
# OPENAPI_URL を指定すると、その URL から取得する（自動同期ワークフローが更新コミットの URL を渡す）。
set -euo pipefail
cd "$(dirname "$0")/.."

url="${OPENAPI_URL:-https://raw.githubusercontent.com/masamasamasato/pairfit-swagger/main/openapi/openapi.yaml}"
tmp="$(mktemp)"
trap 'rm -f "$tmp"' EXIT

curl -fsSL "$url" -o "$tmp"
mv "$tmp" openapi/openapi.yaml
trap - EXIT
npm run generate:api
