import { ISO_DATE_LENGTH, MAX_LATITUDE, MAX_LONGITUDE, METERS_PER_KM, MIN_GEOJSON_LINE_POINTS, MIN_LATITUDE, MIN_LONGITUDE, SET_VIDEO_EXTENSIONS, UTC_MIDNIGHT_SUFFIX } from "../../../constants";
import type {
  BuildMapSpotsByWalkIdInput,
  BuildMapSpotsByWalkIdOutput,
  FindThumbnailKeyInput,
  CalcAveragePaceInput,
  CalcAveragePaceOutput,
  FindThumbnailKeyOutput,
  IsValidGeoJsonLineStringInput,
  IsValidGeoJsonLineStringOutput,
  IsValidRfc3339DateTimeInput,
  IsValidRfc3339DateTimeOutput,
  ResolveMediaTypeInput,
  ResolveMediaTypeOutput,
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

/** 平均ペース（1km あたりの秒数）を計算する。距離が 0m なら null */
export function calcAveragePaceSecPerKm({ distanceM, durationSec }: CalcAveragePaceInput): CalcAveragePaceOutput {
  if (distanceM <= 0) return null;
  return Math.round(durationSec / (distanceM / METERS_PER_KM));
}

/** GeoJSON LineString の形式と緯度経度の範囲を検証する */
export function isValidGeoJsonLineString({ routeGeojson }: IsValidGeoJsonLineStringInput): IsValidGeoJsonLineStringOutput {
  if (!routeGeojson || typeof routeGeojson !== "object" || Array.isArray(routeGeojson)) return false;
  const candidate = routeGeojson as { type?: unknown; coordinates?: unknown };
  if (candidate.type !== "LineString" || !Array.isArray(candidate.coordinates) || candidate.coordinates.length < MIN_GEOJSON_LINE_POINTS) return false;
  for (const point of candidate.coordinates) {
    if (!Array.isArray(point) || point.length !== 2) return false;
    const [lng, lat] = point;
    if (typeof lng !== "number" || typeof lat !== "number" || !Number.isFinite(lng) || !Number.isFinite(lat)) {
      return false;
    }
    if (lng < MIN_LONGITUDE || lng > MAX_LONGITUDE || lat < MIN_LATITUDE || lat > MAX_LATITUDE) {
      return false;
    }
  }
  return true;
}

/** S3 キーの拡張子から写真か動画かを判定する */
export function resolveMediaType({ s3Key }: ResolveMediaTypeInput): ResolveMediaTypeOutput {
  const lowerKey = s3Key.toLowerCase();
  const isVideo = [...SET_VIDEO_EXTENSIONS].some((ext) => lowerKey.endsWith(ext));
  return isVideo ? "video" : "photo";
}

const RFC3339_DATE_TIME_PATTERN = /^(\d{4}-\d{2}-\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.\d+)?(Z|[+-]\d{2}:\d{2})$/;

/** タイムゾーン付き RFC 3339 形式かつ実在する暦日・時刻かを検証する */
export function isValidRfc3339DateTime({ dateTimeText }: IsValidRfc3339DateTimeInput): IsValidRfc3339DateTimeOutput {
  if (typeof dateTimeText !== "string") return false;
  const match = RFC3339_DATE_TIME_PATTERN.exec(dateTimeText);
  if (!match) return false;
  const [, datePart, hourStr, minStr, secStr] = match;
  const calendar = new Date(`${datePart}${UTC_MIDNIGHT_SUFFIX}`);
  if (Number.isNaN(calendar.getTime()) || calendar.toISOString().slice(0, ISO_DATE_LENGTH) !== datePart) {
    return false;
  }
  const hour = Number(hourStr);
  const minute = Number(minStr);
  const second = Number(secStr);
  if (hour > 23 || minute > 59 || second > 59) return false;
  return !Number.isNaN(Date.parse(dateTimeText));
}
