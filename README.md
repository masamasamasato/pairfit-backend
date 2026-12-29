# pairfit-backend

PairFit の AWS Lambda バックエンド（TypeScript / Node.js 22 / AWS CDK）です。
内部構成は [docs/architecture.md](docs/architecture.md) を参照してください。

## 開発コマンド

```bash
npm ci
npm run generate:api          # openapi/openapi.yaml から型を生成
npm run typecheck
npm test
npm run build
npm run cdk:synth
bash scripts/sync-openapi.sh  # pairfit-swagger から仕様を取得して型を生成
```

## デプロイ

初回だけ以下を準備します。`AWS_ROLE_ARN` が未設定の間は、デプロイをスキップします。

1. AWS アカウントとリージョンで `npx cdk bootstrap aws://<アカウントID>/ap-northeast-1` を実行する。
2. GitHub の OIDC を信頼し、CDK ブートストラップのロールを引き受けられる IAM ロールを作る。
3. Settings > Secrets and variables > Actions > Variables に `AWS_ROLE_ARN` を登録する。

main へのプッシュ、または Actions の「バックエンド デプロイ」の手動実行でデプロイします。

<details>
<summary>デプロイと OpenAPI 同期の詳細</summary>

- リージョンを変える場合は `AWS_REGION` を登録する（省略時は `ap-northeast-1`）
- 手元からデプロイする場合は、`npm ci`、`npx cdk bootstrap`、`npm run cdk:deploy` の順に実行する
- インフラの定義は `infra/lib/pairfit-backend-stack.ts` にある
- pairfit-swagger の `main` で `openapi/openapi.yaml` が更新されると、型を再生成して `chore/sync-openapi-<short-sha>` ブランチで PR を作る。同じ内容の PR があれば作り直さない
- 通知を受け取るには pairfit-swagger 側に `DISPATCH_TOKEN` を登録する。手順は [pairfit-swagger の README](https://github.com/masamasamasato/pairfit-swagger#アプリバックエンドへの自動連携) を参照する
- `src/generated/api-types.ts` は自動生成されるため、直接編集しない

</details>
