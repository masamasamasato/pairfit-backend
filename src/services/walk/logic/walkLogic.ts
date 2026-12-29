import { SET_VIDEO_EXTENSIONS } from "../../../constants";
import type {
  BuildMapSpotsByWalkIdInput,
  BuildMapSpotsByWalkIdOutput,
  FindThumbnailKeyInput,
  FindThumbnailKeyOutput,
} from "./models";

/** 散歩IDごとのスポット一覧を Map にまとめる */
export function buildMapSpotsByWalkId({ listSpots }: BuildMapSpotsByWalkIdInput): BuildMapSpotsByWalkIdOutput {
  const mapSpotsByWalkId = new Map<string, typeof listSpots>();
  for (const spot of listSpots) {
    if (!spot.walkId) continue;
    const listCurrent = mapSpotsByWalkId.get(spot.walkId) ?? [];
    listCurrent.push(spot);
    mapSpotsByWalkId.set(spot.walkId, listCurrent);
  }
  return mapSpotsByWalkId;
}

/** 散歩に紐づくスポットから最初の写真S3キーを取り出す（動画は除外） */
export function findThumbnailKey({ listSpots }: FindThumbnailKeyInput): FindThumbnailKeyOutput {
  for (const spot of listSpots) {
    for (const s3Key of spot.listPhotoS3Keys) {
      const lowerKey = s3Key.toLowerCase();
      const isVideo = [...SET_VIDEO_EXTENSIONS].some((ext) => lowerKey.endsWith(ext));
      if (!isVideo) return s3Key;
    }
  }
  return null;
}
