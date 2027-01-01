// CloudFormation スタック名
export const STACK_ID = "PairfitBackendStack";
// CloudFormation スタックの説明
export const STACK_DESCRIPTION = "PairFit バックエンド（Cognito / HTTP API / Lambda / DynamoDB / S3 / CloudFront）";

// Cognito ユーザープール名
export const USER_POOL_NAME = "pairfit-users";
// Cognito の iOS アプリクライアント名
export const USER_CLIENT_NAME = "pairfit-ios";
// HTTP API 名
export const HTTP_API_NAME = "pairfit-api";
// CloudFront ディストリビューションの説明
export const DISTRIBUTION_COMMENT = "PairFit スポット写真・動画の配信";

// DynamoDB のユーザーテーブル名
export const USERS_TABLE = "Users";
// DynamoDB のペアテーブル名
export const PAIRS_TABLE = "Pairs";
// DynamoDB の体重記録テーブル名
export const WEIGHT_TABLE = "WeightLogs";
// DynamoDB の散歩記録テーブル名
export const WALKS_TABLE = "WalkSessions";
// DynamoDB のスポットテーブル名
export const SPOTS_TABLE = "Spots";
// DynamoDB の旅チャレンジテーブル名
export const TRAVEL_TABLE = "TravelChallenges";

// S3 と HTTP API の CORS で許可するオリジン（すべて許可）
export const LIST_CORS_ORIGINS = ["*"];
// S3 の CORS で許可するリクエストヘッダー（すべて許可）
export const LIST_S3_HEADERS = ["*"];
// S3 の CORS でクライアントに公開するレスポンスヘッダー
export const LIST_EXPOSED_HEADERS = ["ETag"];
// S3 の CORS 事前確認の結果をキャッシュする時間（秒）
export const S3_CORS_MAX_AGE = 3000;
// HTTP API の CORS で許可するリクエストヘッダー
export const LIST_API_HEADERS = ["authorization", "content-type"];

// Lambda のタイムアウト（秒）
export const LAMBDA_TIMEOUT_SEC = 10;
// Lambda に割り当てるメモリ（MB）
export const LAMBDA_MEMORY_MB = 256;
// Lambda のバンドル先となる Node.js のバージョン
export const LAMBDA_BUNDLE_TARGET = "node22";
// 週次の勝敗確定バッチのタイムアウト（秒）
export const WEEKLY_RESULT_BATCH_TIMEOUT_SEC = 60;
// 週次の勝敗を保存する DynamoDB テーブル名
export const WEEKLY_RESULTS_TABLE = "WeeklyResults";
// ペアの成立と終了を保存する DynamoDB テーブル名
export const PAIR_MEMBERSHIPS_TABLE = "PairMemberships";
// 歩行距離を保存する DynamoDB テーブル名
export const WALKING_DISTANCES_TABLE = "WalkingDistances";
// 週次バッチの Handler ファイル
export const WEEKLY_RESULT_HANDLER_FILE = "src/handlers/finalizeWeeklyResults.ts";
// 週次バッチの Handler が呼び出すエクスポート名
export const WEEKLY_RESULT_HANDLER_EXPORT = "handler";
// EventBridge Scheduler が Lambda を起動するときのモード
export const SCHEDULER_FLEXIBLE_WINDOW_OFF = "OFF";
// Handler ファイルの拡張子
export const HANDLER_EXTENSION = ".ts";
