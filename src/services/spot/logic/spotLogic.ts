import { SPOT_S3_KEY_PREFIX } from "../../../constants";
import type { IsValidSpotS3KeyInput, IsValidSpotS3KeyOutput } from "./models";

/** スポットの写真・動画 S3 キーが自分のペア範囲内かつ安全かを検証する */
export function isValidSpotS3Key({ s3Key, scopeId }: IsValidSpotS3KeyInput): IsValidSpotS3KeyOutput {
  if (typeof s3Key !== "string" || s3Key.length === 0) return false;
  if (s3Key.includes("..") || s3Key.includes("\\")) return false;
  return s3Key.startsWith(`${SPOT_S3_KEY_PREFIX}${scopeId}/`);
}
