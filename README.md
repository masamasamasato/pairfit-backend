# pairfit-backend

PairFit の AWS Lambda バックエンド（TypeScript / Node.js 22）です。
API の型は [pairfit-swagger](https://github.com/masamasamasato/pairfit-swagger) の `openapi/openapi.yaml` から自動生成し、インフラは AWS CDK（TypeScript）で定義して GitHub Actions からデプロイします。

## 構成

| パス | 内容 |
| --- | --- |
| `openapi/openapi.yaml` | pairfit-swagger から同期した API 仕様 |
| `src/generated/api-types.ts` | `openapi-typescript` が生成する型定義。直接編集しない |
| `src/routes.ts` | 実装済み API の URL と Controller メソッドの対応一覧 |
| `src/handlers/` | Lambda の入口。依存を組み立てて Controller に渡す |
| `src/controllers/` | HTTP の入口と出口。Service の出力とエラーをレスポンスに変換。メソッド名は pairfit-swagger の `operationId` と一致させる（例：`HomeSummaryController.getHomeSummary`） |
| `src/errors/errorDefinitions.ts` | 全エラーの定義（エラーコード・HTTP ステータス・メッセージ）と、Service 層で投げる `ServiceError` |
| `src/services/<domain>/flow/` | 処理の流れ。人間が読んでレビューする層 |
| `src/services/<domain>/logic/` | 細かな計算（純粋関数） |
| `src/repositories/` | データアクセスのインターフェースと初期開発用の実装 |
| `docs/architecture.md` | 層構成・依存方向・各層の入力と出力・エラー設計・Flow / Logic の書き方・API 追加手順 |
| `tests/` | Controller・Service・Logic・Flow の単体テスト |
| `scripts/sync-openapi.sh` | pairfit-swagger の main から仕様を取得し、型を再生成する |
| `cdk.json` | AWS CDK アプリの設定 |
| `infra/bin/pairfit-backend.ts` | CDK アプリの入口 |
| `infra/lib/pairfit-backend-stack.ts` | Cognito・HTTP API・Lambda・DynamoDB 6テーブル・S3・CloudFront のスタック定義 |
| `.github/workflows/sync-openapi.yml` | 仕様更新の通知を受けて、型を再生成し PR を作る |
| `.github/workflows/ci.yml` | 型チェック・生成差分チェック・単体テスト・`cdk synth` |
| `.github/workflows/deploy.yml` | main へのプッシュで AWS CDK によりデプロイ（OIDC 認証） |

## 開発コマンド

```bash
npm ci
npm run generate:api   # openapi/openapi.yaml から src/generated/api-types.ts を生成
npm run typecheck      # tsc --noEmit
npm test               # Logic と Flow の単体テスト（node:test）
npm run build          # esbuild で dist/ にビルド
npm run cdk:synth      # CDK から CloudFormation テンプレートを生成（Docker 不要）
bash scripts/sync-openapi.sh  # pairfit-swagger の最新仕様を取得して型を再生成
```

## デプロイ

1. 初回だけ、デプロイ先の AWS アカウントとリージョンで `npx cdk bootstrap aws://<アカウントID>/ap-northeast-1` を実行する。
2. GitHub の OIDC を信頼する IAM ロールを AWS に作り、CDK ブートストラップのロールを引き受けられる権限を付ける。
3. リポジトリの Settings > Secrets and variables > Actions > Variables に `AWS_ROLE_ARN`（ロールの ARN）を登録する。リージョンを変える場合は `AWS_REGION` も登録する（省略時は `ap-northeast-1`）。
4. main へプッシュするか、Actions の「バックエンド デプロイ」を手動実行する。

`AWS_ROLE_ARN` が未設定の間は、デプロイのワークフローは何もせずスキップします。デプロイ後、ログに `ApiBaseUrl`・`UserPoolId`・`UserPoolClientId`・`MediaBucketName`・`CloudFrontDomainName` が出ます。

手元から実行する場合は次のとおり。

```bash
npm ci
npx cdk bootstrap
npm run cdk:deploy
```

## 自動同期の仕組み

pairfit-swagger の `main` で `openapi/openapi.yaml` が更新されると、このリポジトリへ `openapi-updated` が届きます。
ワークフローが最新の仕様から型を再生成し、`npm run typecheck` が通れば `chore/sync-openapi-<short-sha>` ブランチで PR を作ります。同じ内容の PR がすでにある場合は作り直しません。

通知を受け取るには、pairfit-swagger 側に `DISPATCH_TOKEN` の登録が必要です。手順は [pairfit-swagger の README](https://github.com/masamasamasato/pairfit-swagger#アプリバックエンドへの自動連携) を参照してください。
