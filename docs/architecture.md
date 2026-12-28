# バックエンドの内部構成

API は Handler → Controller → Service（Flow / Logic）→ Repository の順に呼び出す。
人間は Flow 層を読んで、各 API の処理の流れをレビュー・把握する。

## 層と責務

| 層 | 場所 | 責務 |
| --- | --- | --- |
| Handler | `src/handlers/` | Lambda の入口。Repository・Service・Controller を組み立てて Controller に渡すだけ |
| Controller | `src/controllers/` | 認証済み `userId` の抽出、入力チェック、Service 呼び出し、HTTP ステータスと JSON の返却。ビジネスロジックは書かない |
| Service | `src/services/<domain>/` | ユースケースの境界。Controller からは Service だけを呼ぶ |
| Flow | `src/services/<domain>/flow/` | 処理の流れを上から順に書く。人間が読む層 |
| Logic | `src/services/<domain>/logic/` | 細かな計算。副作用のない純粋関数 |
| Repository | `src/repositories/` | データアクセス。インターフェースと実装を分け、テストではモックを注入する |

レスポンスと入力の型は、`openapi/openapi.yaml` から生成した `src/generated/api-types.ts` を使う。

## 依存方向のルール

- 依存は Handler → Controller → Service → Flow → Logic / Repository の一方向だけ。逆方向の依存は禁止
- Controller から Repository を直接呼ばない
- Flow から DB を直接操作しない。データ取得は Repository のインターフェース経由にする
- Logic は Repository を呼ばない。計算に必要なデータは引数で受け取る
- Logic から Flow を呼ばない

## Controller のメソッド名

Controller のメソッド名は、pairfit-swagger の `operationId`（API 名）と 1 対 1 で一致させる。`handle` のような汎用名は使わない。

例：`GET /v1/home/summary` → `operationId: getHomeSummary` → `HomeSummaryController.getHomeSummary`

## Flow 層の書き方

- 1つの API につき1ファイル（例：`getHomeSummaryFlow.ts`）
- 上から下へ読むと、何を取得し、何を計算し、何を返すかが順番に分かるように書く
- 各ステップには番号付きの短い日本語コメントを付け、処理は意味のある関数名（Repository / Logic の呼び出し）で表す
- 数値計算、配列の集計、分岐の詳細、DB クエリの詳細は書かない
- プライバシーの制約（ホームでは生体重・BMI を返さない）は、該当ステップのコメントで明示する

## Logic 層の書き方

- 副作用のない純粋関数にする。DB アクセス、現在時刻の取得、外部 API 呼び出しはしない
- 1ファイル1テーマ（例：体型ステージ、期間差分、旅の進捗）
- 境界値（ステージの切り替わり、記録がない場合の null）を単体テストで確認する

## 新しい API を追加する手順

1. `openapi/openapi.yaml` を更新し、`npm run generate:api` で型を生成する
2. 必要なデータ取得を `src/repositories/` のインターフェースに追加し、実装を用意する
3. 計算が必要なら `src/services/<domain>/logic/` に純粋関数を追加し、単体テストを書く
4. `src/services/<domain>/flow/` に処理の流れを書き、Service から呼ぶ。モック Repository で Flow のテストを書く
5. `operationId` と同じ名前のメソッドを持つ Controller と、その Handler を追加し、`infra/lib/pairfit-backend-stack.ts` にルートを追加する。`npm run typecheck && npm test` を通す

## 現在の実装

| API | Flow |
| --- | --- |
| `GET /v1/home/summary` | `src/services/home/flow/getHomeSummaryFlow.ts` |

Repository は初期開発用のメモリ実装（`src/repositories/inMemoryHomeRepository.ts`）で、DynamoDB 実装に差し替える前提。
体型ステージの計算式は設計資料に記載がないため、BMI を 10 段階に分ける暫定ルール（`bodyStageLogic.ts`）にしている。
