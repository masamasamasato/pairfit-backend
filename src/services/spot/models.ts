import type { MediaStorageRepository } from "../../repositories/mediaStorageRepository";
import type { SpotRecord } from "../../repositories/models";
import { resolveMediaType } from "../walk/logic/walkLogic";

export interface SpotMediaOutput {
  s3Key: string;
  mediaType: "photo" | "video";
  url: string;
}

export interface SpotOutput {
  spotId: string;
  name: string;
  lat: number;
  lng: number;
  memo: string | null;
  createdByUserId: string;
  walkId: string | null;
  createdAt: string;
  listMedia: SpotMediaOutput[];
}

export interface ListSpotsInput {
  userId: unknown;
}

export interface ListSpotsOutput {
  listSpots: SpotOutput[];
}

export type ListSpotsFlowInput = ListSpotsInput;
export type ListSpotsFlowOutput = ListSpotsOutput;

export function toSpotOutput(spot: SpotRecord, mediaStorage: MediaStorageRepository): SpotOutput {
  return {
    spotId: spot.spotId,
    name: spot.name,
    lat: spot.lat,
    lng: spot.lng,
    memo: spot.memo,
    createdByUserId: spot.createdByUserId,
    walkId: spot.walkId,
    createdAt: spot.createdAt,
    listMedia: spot.listPhotoS3Keys.map((s3Key) => ({
      s3Key,
      mediaType: resolveMediaType({ s3Key }),
      url: mediaStorage.buildViewUrl({ s3Key }),
    })),
  };
}

export function toListSpotsFlowOutput(listSpots: SpotOutput[]): ListSpotsFlowOutput {
  return { listSpots };
}

export interface CreateSpotInput {
  userId: unknown;
  isValidBody: boolean;
  name?: unknown;
  lat?: unknown;
  lng?: unknown;
  memo?: unknown;
  walkId?: unknown;
  listPhotoS3Keys?: unknown;
}

export interface CreateSpotFlowInput extends CreateSpotInput {
  now: string;
  spotIdFactory: () => string;
}
export type CreateSpotOutput = SpotOutput;
export type CreateSpotFlowOutput = SpotOutput;

export function toCreateSpotFlowOutput(spot: SpotOutput): CreateSpotFlowOutput {
  return spot;
}

export interface UpdateSpotInput {
  userId: unknown;
  spotId: unknown;
  isValidBody: boolean;
  hasName?: boolean;
  name?: unknown;
  hasMemo?: boolean;
  memo?: unknown;
  hasPhotoS3Keys?: boolean;
  listPhotoS3Keys?: unknown;
}

export type UpdateSpotFlowInput = UpdateSpotInput;
export type UpdateSpotOutput = SpotOutput;
export type UpdateSpotFlowOutput = SpotOutput;

export function toUpdateSpotFlowOutput(spot: SpotOutput): UpdateSpotFlowOutput {
  return spot;
}

export interface DeleteSpotInput {
  userId: unknown;
  spotId: unknown;
}
export type DeleteSpotFlowInput = DeleteSpotInput;
export type DeleteSpotOutput = void;
export type DeleteSpotFlowOutput = void;
