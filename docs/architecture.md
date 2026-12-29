# バックエンドの内部構成

API は Handler → Controller → Service（Flow / Logic）→ Repository の順に呼び出す。
人間は Flow 層を読んで、各 API の処理の流れをレビュー・把握する。

## 層と責務

| 層 | 場所 | 責務 |
| --- | --- | --- |
| Handler | `src/handlers/` | Lambda の入口。Repository・Service・Controller を組み立てて Controller に渡すだけ |
| Controller | `src/controllers/` | リクエストからの値の取り出し、Service 呼び出し、Service の出力とエラーの HTTP レスポンスへの変換。ビジネスロジックは書かない |
| Service | `src/services/<domain>/` | ユースケースの境界。Controller からは Service だけを呼ぶ |
| Flow | `src/services/<domain>/flow/` | 処理の流れを上から順に書く。人間が読む層 |
| Logic | `src/services/<domain>/logic/` | 細かな計算。副作用のない純粋関数 |
| Repository | `src/repositories/` | データアクセス。インターフェースと実装を分け、テストではモックを注入する |

HTTP レスポンスの型は、`openapi/openapi.yaml` から生成した `src/generated/api-types.ts` を Controller で使う。

## 依存方向のルール

- 依存は Handler → Controller → Service → Flow → Logic / Repository の一方向だけ。逆方向の依存は禁止
- Controller から Repository を直接呼ばない
- Flow から DB を直接操作しない。データ取得は Repository のインターフェース経由にする
- Logic は Repository を呼ばない。計算に必要なデータは引数で受け取る
- Logic から Flow を呼ばない
- Controller と Service（Flow を含む）は、共通の `src/errors/errorDefinitions.ts` を参照する。このファイルは他の層に依存しない

## Controller のメソッド名

Controller のメソッド名は、pairfit-swagger の `operationId`（API 名）と 1 対 1 で一致させる。`handle` のような汎用名は使わない。

例：`GET /v1/home/summary` → `operationId: getHomeSummary` → `HomeSummaryController.getHomeSummary`

## 各層の入力・出力

各層は入力と出力を専用の型で定義する。
Service 以下は HTTP に依存しないモデルを使う。

<details>
<summary>入力・出力モデルの詳細</summary>

| 層 | 入力 | 出力 | エラーを投げるか |
| --- | --- | --- | --- |
| Controller | `GetHomeSummaryControllerInput` | `GetHomeSummaryControllerOutput` | 業務エラーは投げない。Service のエラーを HTTP レスポンスに変換する |
| Service | `GetHomeSummaryInput` | `GetHomeSummaryOutput` | 投げる |
| Flow | `GetHomeSummaryFlowInput` | `GetHomeSummaryFlowOutput` | 投げる |
| Logic | 例：`CalculateBodyStageInput` | 例：`CalculateBodyStageOutput` | 業務エラーは投げず、計算結果を返す |
| Repository | 例：`FindUserInput` | 例：`FindUserOutput`（`UserRecord` または `null`） | 業務エラーは投げない。見つからなければ `null` を返す |

| 層 | モデルの配置 |
| --- | --- |
| Controller | `src/controllers/models.ts` |
| Service / Flow | `src/services/<domain>/models.ts` |
| Logic | `src/services/<domain>/logic/models.ts` |
| Repository | `src/repositories/models.ts` |

- Service は API 名（`operationId`）に `Input` / `Output` を付ける。Controller と Flow は層の名前を間に入れる（例：`GetHomeSummaryControllerInput`、`GetHomeSummaryFlowInput`）
- Logic と Repository は関数名・メソッド名に `Input` / `Output` を付ける。入力は名前付きの項目を持つ1つのオブジェクトにする
- Controller の入力は HTTP イベント、出力は OpenAPI の生成型に沿った JSON レスポンスとする
- Service 以下のモデルは camelCase とし、Controller が OpenAPI の snake_case に変換する
- ホーム・パートナー向けの出力には、生体重・BMI を型の上でも入れられないようにする

</details>

## 層をまたぐ変換

層をまたぐ変換処理は、変換先のモデルと同じ層の `models.ts` に置く。
HTTP リクエストから Service の入力を作る変換は、Controller 層の `models.ts` に置く。

<details>
<summary>変換処理の詳細</summary>

- 変換関数は変換元と変換先の両方を参照できる層に置き、依存方向のルールを守る。Service 層は HTTP に依存させないため、HTTP リクエストの変換は Controller 層で行う
- Controller 層（`src/controllers/models.ts`）：HTTP イベント → Service の入力、Service の出力 → OpenAPI のレスポンス、エラー → HTTP レスポンス
- Service 層（`src/services/<domain>/models.ts`）：Repository や Logic の出力 → Service / Flow の出力
- Logic 層・Repository 層：別の形式のモデルへ詰め替える処理がある場合は、その層の `models.ts` に置く。計算処理そのものは Logic に残す
- 関数名は `to` に変換先のモデル名を付ける（例：`toHomeSummaryResponse`、`toHomeMember`）。Service の入力を作る場合は、変換先が Service だと分かる名前にする（例：`toGetHomeSummaryServiceInput`）
- Controller・Service・Flow は、層をまたぐデータ変換では変換関数を呼び出し、変換の詳細を書かない
- 値をそのまま渡すだけの箇所や、同名の項目を渡すだけの箇所は、無理に関数に分けない

</details>

## エラー

エラーは `src/errors/errorDefinitions.ts` に定義し、Service 層はキーを指定して投げ、Controller は定義どおり変換する。
エラーを投げるのは Service 層（Service / Flow）だけで、Repository と Logic は業務エラーを投げない。

<details>
<summary>エラー設計の詳細とエラーの追加手順</summary>

- `ERRORS` にすべてのエラーを `as const` で定義する。キーがレスポンスの `code` になり、各エラーは HTTP ステータス（`status`）と日本語の `message` を持つ
- 業務エラーのクラスは `ServiceError` のみ。Flow / Service は `throw new ServiceError("PROFILE_NOT_FOUND");` のように書き、コードやメッセージを直書きしない
- 存在しないキーを指定すると、`npm run typecheck` がエラーになる
- Controller は `try/catch` で受け、`src/controllers/models.ts` の `toErrorResponse` で `ERRORS` の定義を HTTP レスポンスに変換する
- Controller は JWT の `sub` と `period` をそのまま Service に渡し、欠落や不正の判定は Flow の最初のステップで行う
- `ServiceError` 以外の例外では `INTERNAL_SERVER_ERROR`（500）を返し、詳細はログにだけ出力する
- Repository で発生した DB 障害なども、業務エラーに変換せず、Controller が 500 として扱う

新しいエラーの追加手順：

1. pairfit-swagger の `openapi/openapi.yaml` にエラーレスポンスを追加し、`bash scripts/sync-openapi.sh` で同期する
2. `src/errors/errorDefinitions.ts` の `ERRORS` に、OpenAPI と同じエラーコードをキーとして `status` と `message` を追加し、短いコメントを付ける
3. Flow / Service の該当箇所で `throw new ServiceError("追加したエラーコード");` と書く
4. `tests/errorDefinitions.test.ts` の期待値に追加し、`npm run typecheck && npm test` を通す

</details>

## Flow 層の書き方

- 1つの API につき1ファイル（例：`getHomeSummaryFlow.ts`）
- 上から下へ読むと、何を取得し、何を計算し、何を返すかが順番に分かるように書く
- 各ステップには番号付きの短い日本語コメントを付け、処理は意味のある関数名（Repository / Logic の呼び出し）で表す
- 数値計算、配列の集計、分岐の詳細、DB クエリの詳細は書かない
- プライバシーの制約（ホームでは生体重・BMI を返さない）は、該当ステップのコメントで明示する

## Logic 層の書き方

- 業務エラーは投げない。副作用のない純粋関数にする。DB アクセス、現在時刻の取得、外部 API 呼び出しはしない
- 1ファイル1テーマ（例：体型ステージ、期間差分、旅の進捗）
- 境界値（ステージの切り替わり、記録がない場合の null）を単体テストで確認する

## 新しい API を追加する手順

1. `openapi/openapi.yaml` を更新し、`npm run generate:api` で型を生成する。各層の入力・出力モデルと、必要な変換処理を定義する
2. 必要なデータ取得を `src/repositories/` のインターフェースに追加し、実装を用意する
3. 計算が必要なら `src/services/<domain>/logic/` に純粋関数を追加し、単体テストを書く
4. `src/services/<domain>/flow/` に処理の流れを書き、Service から呼ぶ。モック Repository で Flow のテストを書く
5. `operationId` と同じ名前のメソッドを持つ Controller と、その Handler を追加する
6. `src/routes.ts` にその API を1件追加する。CDK はこの一覧から API ごとに Lambda とルートを作る
7. `npm run typecheck && npm test` を通す

<details>
<summary>ルーティングの詳細</summary>

- `src/routes.ts` には実装済みの API だけを登録する。HTTP メソッド、パス、`operationId`、日本語の `summary`、認証要否は `openapi/openapi.yaml` に合わせる
- `controller` は `クラス名.メソッド名` で書き、メソッド名は `operationId` と一致させる（例：`HomeSummaryController.getHomeSummary`）
- `handler.file` はリポジトリのルートからの相対パス、`handler.exportName` は Lambda が呼び出すエクスポート名とする
- CDK の Lambda と統合の ID は Handler のファイル名から作る（例：`src/handlers/homeSummary.ts` → `HomeSummaryFunction`、`HomeSummaryIntegration`）。API ごとに Handler ファイルを分ける。ファイル名を変えると論理 ID も変わるため、デプロイ後にファイル名を変更しない
- `tests/routes.test.ts` で、各ルートが OpenAPI と一致すること、指定した Handler と Controller メソッドが実在することを検証する

</details>

## 現在の実装

| API | Flow |
| --- | --- |
| `GET /v1/home/summary` | `src/services/home/flow/getHomeSummaryFlow.ts` |

Repository は初期開発用のメモリ実装（`src/repositories/inMemoryHomeRepository.ts`）で、DynamoDB 実装に差し替える前提。
体型ステージの計算式は設計資料に記載がないため、BMI を 10 段階に分ける暫定ルール（`bodyStageLogic.ts`）にしている。
