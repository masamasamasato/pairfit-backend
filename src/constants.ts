// 日時と集計期間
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
// 期間を省略したときに使う集計期間
export const DEFAULT_PERIOD = MAP_PERIOD_BY_NAME.WEEK;

// 計算
// 各体型ステージの下限BMI（kg/m²）。先頭がステージ1、末尾がステージ10
export const LIST_BMI_LOWER_BOUNDS = [0, 18.5, 20, 21.5, 23, 25, 27.5, 30, 32.5, 35];
// 体型ステージの最小値
export const MIN_BODY_STAGE = 1;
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
