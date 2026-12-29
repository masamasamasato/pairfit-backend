import { SPOT_S3_KEY_PREFIX } from "../../../constants";
import type { IsValidSpotS3KeyInput, IsValidSpotS3KeyOutput } from "./models";

const SAFE_S3_KEY_PATTERN = /^[A-Za-z0-9/_.-]+$/;

/** スポットの写真・動画 S3 キーが自分のペア範囲内かつ安全（パス遡行・エンコード遡行なし）かを検証する */
export function isValidSpotS3Key({ s3Key, scopeId }: IsValidSpotS3KeyInput): IsValidSpotS3KeyOutput {
  if (typeof s3Key !== "string" || s3Key.length === 0) return false;
  if (!SAFE_S3_KEY_PATTERN.test(s3Key)) return false;
  if (s3Key.includes("..") || s3Key.includes("//") || s3Key.split("/").includes(".")) return false;
  return s3Key.startsWith(`${SPOT_S3_KEY_PREFIX}${scopeId}/`);
}
