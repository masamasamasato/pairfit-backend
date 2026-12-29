# 開発とコードレビューの規約

レビューの要約とコメントは、すべて日本語で書く。指摘は結論から短く書き、何が起きるかを一文で説明して、具体的な修正例を付ける。例：「【高】リクエストのユーザーIDを使うと、他人のデータを読めてしまいます。検証済み JWT の `sub` を使うように直してください。」設計と実装の詳細は `docs/architecture.md` に従う。

## セキュリティ（全 PR で必須）

変更内容にかかわらず、すべての PR で次の観点が関係しないかを確認し、関係する観点は既存コードへの影響も含めて評価する。
結果はレビューの要約の冒頭に書く。問題がなければ「セキュリティ：認証・入力値・個人情報の出力を確認し、リスクなし」のように、確認した観点を一文で残す。検証できなかった点があれば、リスクなしと断定せず、その点を書く。
リスクは重大度を付けて重大な順に指摘する。高は他ユーザーのデータ漏えい、認証回避、秘密情報の漏えいなど。中は特定の条件がそろうと被害が出るもの。低は影響が限定的なもの。

- 認証・認可：ユーザーは検証済み JWT の `sub` で識別し、リクエストの本文・クエリ・パスにあるユーザーIDを信用しない。アクセスできるのは本人と連携中のパートナーのデータだけに限る。ルーティングの認証要否を OpenAPI と照合する
- 入力値：型、範囲、長さ、日付の形式と前後関係を Flow の最初のステップで検証する（Controller は入力をそのまま渡す）。外部からの入力値を、コマンドや検索式に直接組み込まない
- 個人情報：レスポンスに生体重・BMI を含めない。ホーム向けの出力には `WithoutPrivateBodyData` を付け、返す項目だけを選び出す。体重・BMI・身長などをレスポンスやログに出さない
- 秘密情報：トークン、パスワード、アクセスキーをコードや設定に直書きせず、ログにも出さない。リクエストやエラー全体をログに出すことで、秘密情報が漏れていないか確認する
- エラー：レスポンスのエラーメッセージに、スタックトレース、DB の内部情報、内部 URL などの内部情報を含めない
- DynamoDB：キーと取得条件を本人または連携中のパートナーに限定する。外部から受け取ったキーで他ユーザーのデータを読めないこと。Scan や絞り込みのない検索で他人のデータを返さないこと
- IAM：CDK の grant は必要な操作（読み取りだけなら `grantReadData`）と対象リソースに限る。アクションやリソースに `*` を使わない
- S3：公開をすべてブロックする。署名付き URL は有効期限を短くし、対象オブジェクトと Content-Type を署名に含めて制限する
- CORS：許可するオリジン、メソッド、ヘッダーを必要なものに限る。認証情報を伴う通信で `*` を許可しない
- 依存パッケージ：追加・更新するパッケージに既知の脆弱性がないか、不要なパッケージでないかを確認する。ロックファイルが更新されていること
- GitHub Actions：`permissions` を最小限にする。AWS には OIDC で接続し、信頼するリポジトリとブランチを限定する。シークレットは GitHub Secrets から渡し、ログや成果物に出さない。外部から受け取った値をスクリプトに直接埋め込まない。`pull_request_target` で外部のコードを実行しない

## 層とルーティング

- 依存は Handler → Controller → Service → Flow → Logic / Repository の一方向だけ。Controller から Repository を直接呼ばない
- Flow は1つの API につき1ファイル。番号付きの短い日本語コメントを付け、人が上から順に処理の流れを読めるように書く。数値計算、集計、DB クエリの詳細は Flow に書かない
- Logic は副作用のない純粋関数で計算だけを行う。Repository や Flow を呼ばない
- Repository はインターフェース経由で使う。データが見つからなければ `null` を返す
- Controller のメソッド名は OpenAPI の `operationId` と一致させる（例：`HomeSummaryController.getHomeSummary`）
- 実装済み API は `src/routes.ts` に登録し、メソッド、パス、`operationId`、日本語の `summary`、認証要否を OpenAPI に合わせる。CDK はこの一覧から Lambda とルートを作る
- API ごとに Handler ファイルを分け、デプロイ後はファイル名を変更しない

## エラー

- エラーのコード、`status`、`message` は `src/errors/errorDefinitions.ts` にまとめる
- エラーを投げるのは Service 層（Service / Flow）だけで、`throw new ServiceError("PROFILE_NOT_FOUND");` のように書く。Repository と Logic では throw しない
- Controller は HTTP リクエストとレスポンスの変換だけを行う。エラーは `toErrorResponse` で変換し、`ServiceError` 以外の例外は 500 を返す

## モデルと変換

- 各層の入力・出力モデルはその層の `models.ts` に置く。層をまたぐ変換は変換先の `models.ts` に置き、HTTP リクエストから Service の入力を作る変換は `src/controllers/models.ts` に置く
- モデル名と変換関数名には API 名を必ず含める（例：`GetHomeSummaryFlowInput`、`toGetHomeSummaryServiceInput`）。Logic と Repository のモデルは、関数名・メソッド名に `Input` / `Output` を付ける
- Controller のレスポンスは `src/generated/api-types.ts` を使う。生成ファイルは直接編集しない
- Service 以下は camelCase で HTTP に依存しない。OpenAPI の snake_case への変換は Controller で行う
- Controller・Service・Flow に変換の詳細を書かない。値をそのまま渡すだけの箇所は、変換関数に分けなくてよい

## コーディング

- 重複や不要な処理をなくし、簡潔でシンプルに書く。新しい抽象化を増やさない
- 分岐の結果が決まった時点で return し、if や三項演算子の入れ子をなくす
- 配列は `list`、Map や連想配列は `map`、Set は `set` で始める。Map の名前にキーを含める（例：`listWeightLogs`、`mapDistanceByDate`）。定数にも同じ接頭辞を付ける
- OpenAPI の項目名、生成した型、DB の項目、外部ライブラリが定めるプロパティ名は変えない
- Logic と Flow で配列から繰り返し検索するときは、先に `Map` を作ってキーで取り出す。検索が1回だけなら配列のまま `find` や `filter` を使う
- 意味のある固定値を直書きせず、`src/constants.ts`（インフラは `infra/lib/constants.ts`）に UPPER_SNAKE_CASE で定義する。日本語の1行コメントを付け、単位がある値は単位も書く。配列の先頭や 1 を足す処理などで使う 0・1、エラー定義、ルーティング定義、テストの入力と期待値は除く
- 名前は中身が分かる3〜4語程度にする。`data` や `d` のような抽象的な名前と、具体的すぎて長い名前を避ける。モデル名と変換関数名は、長くなっても API 名を省かない
- コメント、コミットメッセージ、ドキュメントは日本語で書く

## テスト

API や仕様を追加・変更したときは、対応するテストを追加・更新する。テストの規約は `.github/instructions/tests.instructions.md` に従う。
