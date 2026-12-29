import {
  MAP_EXTENSION_BY_CONTENT_TYPE,
  SET_PHOTO_CONTENT_TYPES,
  SET_VIDEO_CONTENT_TYPES,
  SPOT_S3_KEY_PREFIX,
  UNASSIGNED_SPOT_SEGMENT,
} from "../../../constants";
import type {
  BuildUploadS3KeyInput,
  BuildUploadS3KeyOutput,
  IsAllowedMediaContentTypeInput,
  IsAllowedMediaContentTypeOutput,
} from "./models";

/** メディア種別と Content-Type の組み合わせが許可されているかを判定する */
export function isAllowedMediaContentType({
  mediaType,
  contentType,
}: IsAllowedMediaContentTypeInput): IsAllowedMediaContentTypeOutput {
  if (!Object.hasOwn(MAP_EXTENSION_BY_CONTENT_TYPE, contentType)) return false;
  const setAllowedTypes: ReadonlySet<string> = mediaType === "photo" ? SET_PHOTO_CONTENT_TYPES : SET_VIDEO_CONTENT_TYPES;
  return setAllowedTypes.has(contentType);
}

/** アップロード先の S3 オブジェクトキーを組み立てる */
export function buildUploadS3Key({
  scopeId,
  spotId,
  mediaType,
  contentType,
  fileId,
}: BuildUploadS3KeyInput): BuildUploadS3KeyOutput {
  const segment = spotId ?? UNASSIGNED_SPOT_SEGMENT;
  const extension = MAP_EXTENSION_BY_CONTENT_TYPE[contentType] ?? "";
  return `${SPOT_S3_KEY_PREFIX}${scopeId}/${segment}/${mediaType}_${fileId}${extension}`;
}
