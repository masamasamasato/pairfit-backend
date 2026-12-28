# pairfit-backend

PairFit の AWS Lambda バックエンド（TypeScript / Node.js 20）です。
API の型は [pairfit-swagger](https://github.com/masamasamasato/pairfit-swagger) の `openapi/openapi.yaml` から自動生成し、仕様が変わると PR で取り込みます。

## 構成

| パス | 内容 |
| --- | --- |
| `openapi/openapi.yaml` | pairfit-swagger から同期した API 仕様 |
| `src/generated/api-types.ts` | `openapi-typescript` が生成する型定義。直接編集しない |
| `src/handlers/homeSummary.ts` | `GET /v1/home/summary` の最小サンプル。生成した型を使ってレスポンスを組み立てる |
| `scripts/sync-openapi.sh` | pairfit-swagger の main から仕様を取得し、型を再生成する |
| `template.yaml` | AWS SAM の最小構成（HTTP API + Lambda Node.js 20 + esbuild） |
| `.github/workflows/sync-openapi.yml` | 仕様更新の通知を受けて、型を再生成し PR を作る |
| `.github/workflows/ci.yml` | 型チェックと、生成物が仕様と一致するかの検証 |

## 開発コマンド

```bash
npm ci
npm run generate:api   # openapi/openapi.yaml から src/generated/api-types.ts を生成
npm run typecheck      # tsc --noEmit
npm run build          # esbuild で dist/ にビルド
bash scripts/sync-openapi.sh  # pairfit-swagger の最新仕様を取得して型を再生成
```

## 自動同期の仕組み

pairfit-swagger の `main` で `openapi/openapi.yaml` が更新されると、このリポジトリへ `openapi-updated` が届きます。
ワークフローが最新の仕様から型を再生成し、`npm run typecheck` が通れば `chore/sync-openapi-<short-sha>` ブランチで PR を作ります。同じ内容の PR がすでにある場合は作り直しません。

通知を受け取るには、pairfit-swagger 側に `DISPATCH_TOKEN` の登録が必要です。手順は [pairfit-swagger の README](https://github.com/masamasamasato/pairfit-swagger#アプリバックエンドへの自動連携) を参照してください。
