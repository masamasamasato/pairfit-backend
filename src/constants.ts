// 日時と集計期間
// 1秒の長さ（ミリ秒）
export const MILLISECONDS_PER_SEC = 1000;
// 1日の長さ（ミリ秒）
export const MILLISECONDS_PER_DAY = 24 * 60 * 60 * 1000;
// 日本標準時と協定世界時の差（ミリ秒、+9時間）
export const JST_OFFSET_MS = 9 * 60 * 60 * 1000;
// YYYY-MM-DD 形式の日付の文字数（文字）
export const ISO_DATE_LENGTH = 10;
// YYYY-MM 形式の年月の文字数（文字）
export const YEAR_MONTH_LENGTH = 7;
// 日付を協定世界時の0時の日時にする接尾辞
export const UTC_MIDNIGHT_SUFFIX = "T00:00:00Z";
// 年月に付けて月の1日にする接尾辞
export const MONTH_START_SUFFIX = "-01";
// 1週間の日数（日）
export const DAYS_PER_WEEK = 7;
// 週の開始曜日（月曜日。日曜日が0、土曜日が6）
export const WEEK_START_DAY = 1;
// グラフの日付数の上限判定値（日）。この数以下の間は日付を追加する
export const MAX_SERIES_DAYS = 3660;
// APIで指定できる集計期間
export const MAP_PERIOD_BY_NAME = {
  WEEK: "week",
  MONTH: "month",
  START: "start",
} as const;
// ホーム集計の先週確定期間
export const LAST_WEEK_PERIOD = "last_week";
// 先週の勝敗を確定する月曜の時刻（日本時間の時）
export const WEEKLY_RESULT_CUTOFF_HOUR = 12;
// 期間を省略したときに使う集計期間
export const DEFAULT_PERIOD = MAP_PERIOD_BY_NAME.WEEK;

// 計算
// 各体型ステージの下限BMI（kg/m²）。先頭がステージ1、末尾がステージ10
export const LIST_BMI_LOWER_BOUNDS = [0, 18.5, 20, 21.5, 23, 25, 27.5, 30, 32.5, 35];
// 体型ステージの最小値
export const MIN_BODY_STAGE = 1;
// 歩行距離
// 歩行距離として受け付ける過去日数（日）
export const WALKING_DISTANCE_MAX_PAST_DAYS = 7;
// 歩行距離の下限（km）
export const MIN_WALKING_DISTANCE_KM = 0;
// 歩行距離の上限（km）
export const MAX_WALKING_DISTANCE_KM = 200;
// 歩行距離の刻み判定で使う倍率
export const WALKING_DISTANCE_STEP_FACTOR = 10;
// 歩行距離の刻み判定の許容誤差
export const WALKING_DISTANCE_STEP_TOLERANCE = 1e-8;

// 体重または身長からBMIを計算できないときの体型ステージ
export const DEFAULT_BODY_STAGE = 5;
// 1メートルあたりのセンチメートル（cm）
export const CM_PER_METER = 100;
// BMIの計算で身長を2乗する指数
export const BMI_HEIGHT_EXPONENT = 2;
// 体重と距離を小数第1位に丸めるときの倍率
export const ROUNDING_FACTOR = 10;
// 1キロメートルあたりのメートル（m）
export const METERS_PER_KM = 1000;
// リードしている側を表す値
export const MAP_LEADER_BY_NAME = {
  ME: "me",
  PARTNER: "partner",
  TIE: "tie",
} as const;

// HTTPレスポンス
// 正常に処理できたときのHTTPステータス
export const HTTP_STATUS_OK = 200;
// レスポンス形式を示すHTTPヘッダー名
export const CONTENT_TYPE_HEADER = "content-type";
// JSONレスポンスのContent-Type
export const JSON_CONTENT_TYPE = "application/json";
// 想定外のエラーが発生したときにログへ出す文言
export const UNEXPECTED_ERROR_LOG = "想定外のエラーが発生しました。";

// 初期開発用のサンプルデータ
// サンプルの本人とパートナーが属するペアのID
export const SAMPLE_PAIR_ID = "pair_01";
// サンプルの本人のプロフィール（身長はcm、目標体重はkg）
export const SAMPLE_ME = {
  userId: "usr_me",
  name: "あなた",
  gender: "male",
  colorCode: "#3A668C",
  heightCm: 172,
  targetWeightKg: 64,
  pairId: SAMPLE_PAIR_ID,
} as const;
// サンプルのパートナーのプロフィール（身長はcm、目標体重はkg）
export const SAMPLE_PARTNER = {
  userId: "usr_partner",
  name: "パートナー",
  gender: "female",
  colorCode: "#C25934",
  heightCm: 158,
  targetWeightKg: 50,
  pairId: SAMPLE_PAIR_ID,
} as const;
// サンプル記録を作り始める日（今日から何日前か、日）
export const SAMPLE_DAYS_AGO = 30;
// サンプル記録の件数（今日を含む、件）
export const SAMPLE_RECORD_COUNT = SAMPLE_DAYS_AGO + 1;
// サンプルの本人の体重記録の作り方（開始体重はkg、1日の減少量はkg/日）
export const SAMPLE_ME_WEIGHT = { startKg: 68.0, dailyDecreaseKg: 0.1 };
// サンプルのパートナーの体重記録の作り方（開始体重はkg、1日の減少量はkg/日）
export const SAMPLE_PARTNER_WEIGHT = { startKg: 54.0, dailyDecreaseKg: 0.05 };
// サンプルの本人の散歩距離の基準値（m）
export const ME_WALK_M = 1800;
// サンプルのパートナーの散歩距離の基準値（m）
export const PARTNER_WALK_M = 1400;
// サンプルの散歩距離が繰り返す周期（日）
export const SAMPLE_WALK_CYCLE_DAYS = 3;
// サンプルの散歩距離を周期の中で増やす幅（m）
export const SAMPLE_WALK_STEP_M = 300;
// サンプルの散歩を開始する時刻（日本標準時の9時）
export const SAMPLE_WALK_TIME = "T09:00:00+09:00";
// サンプルの旅コース（距離はスタートからのkm）
export const SAMPLE_TRAVEL_CHALLENGE = {
  courseId: "kanto",
  courseName: "関東一周",
  displayed: true,
  startedAt: "2026-11-01T20:15:00+09:00",
  totalDistanceKm: 520,
  checkpoints: [
    { name: "横浜", distanceKm: 60 },
    { name: "千葉", distanceKm: 140 },
    { name: "水戸", distanceKm: 260 },
    { name: "宇都宮", distanceKm: 360 },
    { name: "前橋", distanceKm: 450 },
    { name: "東京", distanceKm: 520 },
  ],
} as const;

// HTTP ステータス（作成・削除）
// 作成に成功したときのHTTPステータス
export const HTTP_STATUS_CREATED = 201;
// 削除に成功し本文を返さないときのHTTPステータス
export const HTTP_STATUS_NO_CONTENT = 204;
// 非同期処理を受け付けたときのHTTPステータス
export const HTTP_STATUS_ACCEPTED = 202;
// キャッシュ制御のHTTPヘッダー名
export const CACHE_CONTROL_HEADER = "cache-control";
// 状態をキャッシュしない指定
export const CACHE_CONTROL_NO_STORE = "no-store";

// アカウント削除
// 削除の再試行キーと receipt の最小文字数（文字）
export const DELETION_SECRET_MIN_LENGTH = 32;
// 削除の再試行キーと receipt の最大文字数（文字）
export const DELETION_SECRET_MAX_LENGTH = 128;
// 削除の再試行キーと receipt に使える文字
export const DELETION_SECRET_PATTERN = /^[A-Za-z0-9_-]+$/;
// 削除ジョブIDの先頭文字列
export const DELETION_ID_PREFIX = "del_";
// 削除 receipt の先頭文字列
export const DELETION_RECEIPT_PREFIX = "rcpt_";
// 削除の秘密値を作るときの乱数バイト数（バイト）
export const DELETION_SECRET_BYTES = 24;
// 削除開始から最終消去まで待つ時間（秒）
export const DELETION_START_WAIT_SEC = 1800;
// 署名付きURLの期限後に PUT 完了を待つ時間（秒）
export const DELETION_UPLOAD_WAIT_SEC = 900;
// 完了後に receipt と削除済み判定を残す期間（日）
export const DELETION_RECEIPT_RETENTION_DAYS = 7;
// 削除ジョブの状態
export const MAP_DELETION_STATUS_BY_NAME = {
  PENDING: "pending",
  COMPLETED: "completed",
  FAILED: "failed",
} as const;

// プロフィール・体重・ペアの共通定義
// 許可する性別の一覧
export const SET_GENDERS = new Set(["female", "male", "other"] as const);
// 許可するイメージカラーの一覧（6色）
export const SET_COLOR_CODES = new Set([
  "#C25934",
  "#3A668C",
  "#3D6E5E",
  "#B85572",
  "#C3882E",
  "#6B5A8E",
] as const);
// 性別ごとのイメージカラー初期値
export const MAP_DEFAULT_COLOR_BY_GENDER = {
  female: "#C25934",
  male: "#3A668C",
  other: "#3D6E5E",
} as const;
// ペア状態の一覧
export const MAP_PAIR_STATUS_BY_NAME = {
  NONE: "none",
  INVITED: "invited",
  PAIRED: "paired",
} as const;
// ユーザー名の最大文字数（文字）
export const MAX_NAME_LENGTH = 20;
// 身長の下限（cm）
export const MIN_HEIGHT_CM = 50;
// 身長の上限（cm）
export const MAX_HEIGHT_CM = 250;
// 居住エリアの最大文字数（文字。仕様書・OpenAPIに上限記載なしのため暫定設定）
export const MAX_AREA_LENGTH = 50;
// 体重の下限（kg）
export const MIN_WEIGHT_KG = 20;
// 体重の上限（kg）
export const MAX_WEIGHT_KG = 300;
// 体重の0.1kg単位を検証するときの倍率
export const WEIGHT_STEP_FACTOR = 10;
// 浮動小数点の丸め誤差を吸収する許容値
export const WEIGHT_STEP_TOLERANCE = 1e-9;

// ペア・招待コード
// 招待コードの先頭文字列
export const INVITE_CODE_PREFIX = "PF-";
// 招待コードのランダム部分の文字数（文字。OpenAPI例 PF-7K2M9Q に合わせた値）
export const INVITE_CODE_LENGTH = 6;
// 招待コードに使う紛らわしくない英数字
export const INVITE_CODE_CHARSET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
// 招待コードの形式チェック用正規表現
export const INVITE_CODE_PATTERN = /^PF-[A-Z0-9]{6}$/;
// 招待コードの有効期間（日。OpenAPI例の7日間に合わせた値）
export const INVITE_EXPIRES_DAYS = 7;
// 招待コード生成の最大試行回数（回）
export const MAX_INVITE_CODE_ATTEMPTS = 5;
// ペアIDの先頭文字列
export const PAIR_ID_PREFIX = "pair_";

// 散歩・スポット・メディア
// 散歩IDの先頭文字列
export const WALK_ID_PREFIX = "walk_";
// 散歩タイトルの最大文字数（文字。仕様書・OpenAPIに上限記載なしのため暫定設定）
export const MAX_WALK_TITLE_LENGTH = 100;
// 緯度の下限（度）
export const MIN_LATITUDE = -90;
// 緯度の上限（度）
export const MAX_LATITUDE = 90;
// 経度の下限（度）
export const MIN_LONGITUDE = -180;
// 経度の上限（度）
export const MAX_LONGITUDE = 180;
// 動画とみなすファイル拡張子の一覧
export const SET_VIDEO_EXTENSIONS = new Set([".mp4", ".mov"] as const);
// インメモリ実装で返すCloudFront配信用URLの仮ベースURL
export const DEFAULT_MEDIA_BASE_URL = "https://d1234pairfit.cloudfront.net";
// 署名付きURLの有効期間（秒。15分。OpenAPI例の900秒に合わせた値）
export const PRESIGNED_UPLOAD_EXPIRES_SEC = 900;

// GeoJSON LineString に必要な最小座標点数（点）
export const MIN_GEOJSON_LINE_POINTS = 2;

// スポット
// スポットIDの先頭文字列
export const SPOT_ID_PREFIX = "spot_";
// スポット名の最大文字数（文字）
export const MAX_SPOT_NAME_LENGTH = 40;
// スポットメモの最大文字数（文字。仕様書・OpenAPIに上限記載なしのため暫定設定）
export const MAX_SPOT_MEMO_LENGTH = 500;
// スポットメディアのS3キー先頭文字列
export const SPOT_S3_KEY_PREFIX = "spots/";

// メディアアップロード用署名付きURL
// 写真で許可する Content-Type 一覧
export const SET_PHOTO_CONTENT_TYPES = new Set(["image/jpeg", "image/png", "image/heic"] as const);
// 動画で許可する Content-Type 一覧
export const SET_VIDEO_CONTENT_TYPES = new Set(["video/mp4", "video/quicktime"] as const);
// Content-Type ごとのファイル拡張子
export const MAP_EXTENSION_BY_CONTENT_TYPE: Record<string, string> = {
  "image/jpeg": ".jpg",
  "image/png": ".png",
  "image/heic": ".heic",
  "video/mp4": ".mp4",
  "video/quicktime": ".mov",
};
// インメモリ実装で返す S3 署名付きPUT URL の仮ベースURL
export const DEFAULT_UPLOAD_BASE_URL = "https://pairfit-media.invalid";
// 新規スポット時に S3 キーへ入れる仮セグメント名
export const UNASSIGNED_SPOT_SEGMENT = "temp";
// spot_id に許可する安全な文字パターン（パストラバーサル防止）
export const SAFE_SPOT_ID_PATTERN = /^[A-Za-z0-9_-]{1,64}$/;
// メディアアップロード用ファイルIDの長さ（文字）
export const MEDIA_FILE_ID_LENGTH = 12;
// アップロードに使う HTTP メソッド
export const PRESIGNED_UPLOAD_METHOD = "PUT";
// アップロード時に必須の Content-Type ヘッダ名
export const PRESIGNED_CONTENT_TYPE_HEADER = "Content-Type";

// 旅チャレンジ
// 進捗率を小数第3位に丸める倍率
export const PROGRESS_RATE_ROUNDING_FACTOR = 1000;
// 現在地の緯度経度を小数第4位に丸める倍率
export const COORDINATE_ROUNDING_FACTOR = 10000;
// 進捗率の上限（100% = 1）
export const MAX_PROGRESS_RATE = 1;
// 有効な旅チャレンジのコースID一覧
export const SET_COURSE_IDS = new Set(["kanto", "japan", "world"] as const);
// 旅チャレンジのマスタコース一覧（距離はkm、座標は概算のチェックポイント位置）
export const LIST_TRAVEL_COURSE_MASTERS = [
  {
    courseId: "kanto",
    courseName: "関東一周",
    totalDistanceKm: 520,
    listCheckpoints: [
      { name: "東京", distanceKm: 0, lat: 35.6812, lng: 139.7671 },
      { name: "横浜", distanceKm: 34.6, lat: 35.4437, lng: 139.638 },
      { name: "鎌倉", distanceKm: 56, lat: 35.3192, lng: 139.5467 },
      { name: "箱根", distanceKm: 112.5, lat: 35.2324, lng: 139.1069 },
      { name: "日光", distanceKm: 290, lat: 36.7199, lng: 139.6982 },
      { name: "東京（ゴール）", distanceKm: 520, lat: 35.6812, lng: 139.7671 },
    ],
  },
  {
    courseId: "japan",
    courseName: "日本一周",
    totalDistanceKm: 7800,
    listCheckpoints: [
      { name: "東京", distanceKm: 0, lat: 35.6812, lng: 139.7671 },
      { name: "横浜", distanceKm: 34.6, lat: 35.4437, lng: 139.638 },
      { name: "名古屋", distanceKm: 350, lat: 35.1709, lng: 136.8815 },
      { name: "大阪", distanceKm: 515, lat: 34.7025, lng: 135.4959 },
      { name: "福岡", distanceKm: 1100, lat: 33.5902, lng: 130.4017 },
      { name: "札幌", distanceKm: 2600, lat: 43.0618, lng: 141.3545 },
      { name: "東京（ゴール）", distanceKm: 7800, lat: 35.6812, lng: 139.7671 },
    ],
  },
  {
    courseId: "world",
    courseName: "世界一周",
    totalDistanceKm: 40075,
    listCheckpoints: [
      { name: "東京", distanceKm: 0, lat: 35.6812, lng: 139.7671 },
      { name: "ソウル", distanceKm: 1150, lat: 37.5665, lng: 126.978 },
      { name: "シンガポール", distanceKm: 5300, lat: 1.3521, lng: 103.8198 },
      { name: "ドバイ", distanceKm: 11200, lat: 25.2048, lng: 55.2708 },
      { name: "ロンドン", distanceKm: 16700, lat: 51.5074, lng: -0.1278 },
      { name: "ニューヨーク", distanceKm: 22300, lat: 40.7128, lng: -74.006 },
      { name: "東京（ゴール）", distanceKm: 40075, lat: 35.6812, lng: 139.7671 },
    ],
  },
] as const;
