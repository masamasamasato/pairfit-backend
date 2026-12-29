import type { SpotRecord } from "../../../repositories/models";

export interface BuildMapSpotsByWalkIdInput {
  listSpots: SpotRecord[];
}
export type BuildMapSpotsByWalkIdOutput = Map<string, SpotRecord[]>;

export interface FindThumbnailKeyInput {
  listSpots: SpotRecord[];
}
export type FindThumbnailKeyOutput = string | null;

export interface CalcAveragePaceInput {
  distanceM: number;
  durationSec: number;
}
export type CalcAveragePaceOutput = number | null;

export interface IsValidGeoJsonLineStringInput {
  routeGeojson: unknown;
}
export type IsValidGeoJsonLineStringOutput = boolean;

export interface ResolveMediaTypeInput {
  s3Key: string;
}
export type ResolveMediaTypeOutput = "photo" | "video";

export interface IsValidRfc3339DateTimeInput {
  dateTimeText: unknown;
}
export type IsValidRfc3339DateTimeOutput = boolean;
