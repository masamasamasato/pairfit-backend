import type { SpotRecord } from "../../../repositories/models";

export interface BuildMapSpotsByWalkIdInput {
  listSpots: SpotRecord[];
}
export type BuildMapSpotsByWalkIdOutput = Map<string, SpotRecord[]>;

export interface FindThumbnailKeyInput {
  listSpots: SpotRecord[];
}
export type FindThumbnailKeyOutput = string | null;
