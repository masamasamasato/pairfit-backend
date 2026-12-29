# バックエンドの内部構成

API は Handler → Controller → Service（Flow / Logic）→ Repository の順に処理する。
ホームのレスポンスには、生体重・BMI を含めない。

| 層 | 場所 | 責務 |
| --- | --- | --- |
| Handler | `src/handlers/` | Lambda の入口。各層を組み立てる |
| Controller | `src/controllers/` | HTTP リクエストとレスポンスの変換 |
| Service / Flow | `src/services/<domain>/`、`flow/` | 処理の流れと業務エラー |
| Logic | `src/services/<domain>/logic/` | 計算 |
| Repository | `src/repositories/` | データアクセス |

<details>
<summary>各層のルール</summary>

- 依存は Handler → Controller → Service → Flow → Logic / Repository の一方向だけ。Controller から Repository を直接呼ばない
- データ取得は Repository のインターフェース経由にする。見つからなければ `null` を返し、テストではモックを注入する
- Controller のメソッド名は OpenAPI の `operationId` と一致させる（例：`GET /v1/home/summary` → `HomeSummaryController.getHomeSummary`）
- Flow は1つの API につき1ファイル。番号付きの短い日本語コメントを付け、上から順に処理の流れが読めるように書く。数値計算、集計、DB クエリの詳細は書かない
- Logic は副作用のない純粋関数で、計算に必要なデータを引数で受け取る。Repository や Flow は呼ばない
- 体型ステージの計算式は設計資料にないため、BMI を 10 段階に分ける暫定ルールを使っている

</details>

各層の入力・出力モデルは、その層の `models.ts` に置く。層をまたぐ変換処理は、変換先の `models.ts` に置く。
HTTP リクエストから Service の入力を作る変換は、Controller 層に置く。

<details>
<summary>入力・出力モデルと変換の詳細</summary>

| 層 | モデルの配置 | 入力・出力の例 |
| --- | --- | --- |
| Controller | `src/controllers/models.ts` | `GetHomeSummaryControllerInput` / `GetHomeSummaryControllerOutput` |
| Service | `src/services/<domain>/models.ts` | `GetHomeSummaryInput` / `GetHomeSummaryOutput` |
| Flow | `src/services/<domain>/models.ts` | `GetHomeSummaryFlowInput` / `GetHomeSummaryFlowOutput` |
| Logic | `src/services/<domain>/logic/models.ts` | `CalculateBodyStageInput` / `CalculateBodyStageOutput` |
| Repository | `src/repositories/models.ts` | `FindUserInput` / `FindUserOutput` |

- モデル名と変換関数名には API 名を必ず含める（例：`GetHomeSummaryFlowInput`）。Service は API 名に `Input` / `Output` を付ける。Controller と Flow は層の名前を間に入れる
- Logic と Repository は関数名・メソッド名に `Input` / `Output` を付け、入力は名前付きの項目を持つ1つのオブジェクトにする。同じファイル内だけで使う補助関数には、専用の型を用意しなくてよい
- Controller のレスポンスは、`openapi/openapi.yaml` から生成した `src/generated/api-types.ts` を使う
- Service 以下は camelCase で、HTTP に依存しない。Controller で OpenAPI の snake_case に変換する
- ホーム向けの出力には `WithoutPrivateBodyData` を付け、生体重・BMI を型の上でも入れられないようにする。変換関数では返す項目だけを選び出す
- 変換関数は `to` に変換先の名前を付ける（例：`toGetHomeSummaryControllerOutput`、`toGetHomeSummaryServiceInput`）
- Controller・Service・Flow には変換の詳細を書かない。値をそのまま渡すだけの箇所は、変換関数に分けなくてよい

</details>

エラーは `src/errors/errorDefinitions.ts` にまとめる。
業務エラーを投げるのは Service 層（Service / Flow）だけで、Controller が HTTP レスポンスに変換する。

<details>
<summary>エラー設計と追加手順</summary>

- `MAP_ERROR_BY_CODE` のキーがレスポンスの `code` になる。Service 層は `throw new ServiceError("PROFILE_NOT_FOUND");` のように投げる
- Controller は入力をそのまま渡し、検証は Flow の最初のステップで行う
- Controller は `toErrorResponse` で HTTP レスポンスにする。`ServiceError` 以外の例外（DB 障害を含む）は 500 を返し、詳細はログにだけ出す
- エラーを追加するときは、先に pairfit-swagger の OpenAPI に追加し、`bash scripts/sync-openapi.sh` で同期する。その後、`MAP_ERROR_BY_CODE` に同じコード・`status`・`message` を追加し、`tests/common.test.ts` の期待値も更新する

</details>

実装済み API は [`src/routes.ts`](../src/routes.ts) に登録する。CDK はこの一覧から Lambda とルートを作る。

<details>
<summary>API の追加手順とルーティングの詳細</summary>

1. `openapi/openapi.yaml` を更新し、`npm run generate:api` で型を生成する。各層の入力・出力モデルと必要な変換処理を定義する
2. `src/repositories/` にデータ取得、`src/services/<domain>/logic/` に必要な計算を追加する
3. `src/services/<domain>/flow/` に処理の流れを書き、Service から呼ぶ
4. `operationId` と同じ名前のメソッドを持つ Controller と、その Handler を追加する
5. `src/routes.ts` に API を1件追加する
6. `npm run typecheck && npm test` を通す

- `src/routes.ts` には実装済みの API だけを登録し、メソッド、パス、`operationId`、日本語の `summary`、認証要否を OpenAPI に合わせる
- `controller` は `クラス名.メソッド名`、`handler.file` はリポジトリのルートからの相対パス、`handler.exportName` は Lambda が呼び出すエクスポート名とする
- CDK の ID は Handler のファイル名から作る（例：`homeSummary.ts` → `HomeSummaryFunction`、`HomeSummaryIntegration`）。API ごとに Handler ファイルを分け、デプロイ後はファイル名を変更しない
- `tests/common.test.ts` で、各ルートが OpenAPI と一致すること、指定した Handler と Controller メソッドが実在することを検証する

</details>

## コーディング規約

- 分岐の結果が決まった時点で return し、if や三項演算子の入れ子をなくす
- 配列の変数・プロパティ・引数は `list`、Map や連想配列は `map` で始め、Map の名前にキーを含める
- Logic と Flow で配列から繰り返し検索するときは、先に `Map` を作り、キーで取り出す
- 意味のある固定値は定数ファイルにまとめ、UPPER_SNAKE_CASE の名前と日本語の1行コメントを付ける
- 変数名・定数名・関数名は、中身が分かる3〜4語程度の名前にし、抽象的すぎる名前や長すぎる名前を避ける。ただし、モデル名と変換関数名には API 名を必ず含める（例：`GetHomeSummaryFlowInput`）

<details>
<summary>コーディング規約の例と例外</summary>

- 早期リターンの例：`if (!challenge) return null;` で終えてから、残りの処理を書く
- 命名の例：`listWeightLogs`、`listWalkSessions`、`mapWeightByDate`、`mapDistanceByUserId`
- 大文字の定数にも同じ接頭辞を付ける（例：`LIST_BMI_LOWER_BOUNDS`、`MAP_ERROR_BY_CODE`）。Set は `set` で始める
- 単体のオブジェクトと数値には接頭辞を付けない。変換関数の `toXxx` など、関数名は既存のルールに従う
- OpenAPI の項目名、生成した型、DB の項目、CDK などの外部ライブラリが定めるプロパティ名は変えない
- 検索が1回だけで済む場合は、配列のまま `find` や `filter` を使う
- 定数の例：体型ステージの BMI の区切りは `src/constants.ts` の `LIST_BMI_LOWER_BOUNDS`、Lambda のメモリは `infra/lib/constants.ts` の `LAMBDA_MEMORY_MB` に置く。単位がある値はコメントに単位を書く
- 定数にしないもの：配列の先頭や 1 を足す処理などで使う 0・1、`src/errors/errorDefinitions.ts` のエラー定義、`src/routes.ts` のルーティング定義、テストの入力と期待値
- 命名の例：`d` は `date`、`myData` は `meMember`、`mapCumulativeDistanceByDate` は `mapTotalKmByDate` にする。文脈で分かる語を省けるのは変数名に限る。変数名でも、`list` / `map` の接頭辞と、Map の名前にキーを含めるルールは守る
- OpenAPI で決まる API の名前、JSON キー、生成型、DB 項目名、Lambda の入口名は変えない

</details>

## テスト

テストは API ごとに `tests/<operationId>.test.ts` に置き、中を仕様ごとの `describe` に分ける。
境界値などのケースごとに、主に Controller へリクエストを渡してレスポンスを検証する。
複数の API に共通する仕様のテストは `tests/common.test.ts` にまとめる。
入力データはケースごとに `inputData1`、`inputData2` のような個別の定数にし、期待値がケースごとに異なる場合は `expectedOutput1` のように対応させて定義する。
テスト名（`it`）は「ケースN：〜とき、〜であることを確認する」「ケースN：〜することを確認する」の形にし、`describe` は仕様名（名詞）にする。

<details>
<summary>テストの書き方</summary>

- 例：`tests/getHomeSummary.test.ts` の「ホーム集計取得」の中に「体型ステージ」「期間指定」を置く
- API に属さない共通仕様（エラー定義、ルーティングと OpenAPI の一致）は `tests/common.test.ts` に置く
- テスト名は `inputDataN` と同じ番号の「ケースN：」で始め、「条件のとき、」に続けて結果を書き、「ことを確認する」で終える
  - 例：「ケース1：期間を省略したとき、week を返すことを確認する」「ケース3：BMI 18.49 のとき、体型ステージ 1 であることを確認する」「ケース1：week でパートナーが連携済み、体重記録がありのとき、体重・目標体重・身長・BMI を返さないことを確認する」
- 例：「体型ステージ」の `describe` に `const inputData1 = { currentWeightKg: 18.49, heightCm: 100, targetWeightKg: null }; // BMI 18.49` と `const expectedOutput1 = 1;` を定義し、すぐ下の `it("ケース1：BMI 18.49 のとき、体型ステージ 1 であることを確認する", ...)` で `calculateBodyStage(inputData1)` と `expectedOutput1` を比較する
- 番号は仕様ごとの `describe` で 1 から付け直す。共通の初期データは `tests/helpers/` で作り、ケースごとの差分だけを `inputDataN` に書く。共通部分が多いときはスプレッド構文で再利用する
- 入力の意味が数値だけでは分かりにくいときは、定数の横に BMI などの日本語コメントを 1 行付ける
- 体型ステージのような純粋な計算は Logic を直接呼んでよい。共通のリクエスト手順は `tests/helpers/` に置く
- 仕様書と実装が異なるケースは、現行の動作でテストを書いて `// 仕様確認中` とコメントし、報告する
- 新しい API を追加したら、その API のテストファイルを追加する

</details>

Copilot のレビュー指示は [.github/copilot-instructions.md](../.github/copilot-instructions.md) と [.github/instructions/tests.instructions.md](../.github/instructions/tests.instructions.md) に置く。
