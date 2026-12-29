import type { WalkSessionRecord } from "../../repositories/models";

export interface ListWalksSummaryOutput {
  walkId: string;
  title: string | null;
  startedAt: string;
  endedAt?: string;
  distanceM: number;
  durationSec: number;
  spotCount: number;
  thumbnailUrl: string | null;
}

export interface ListWalksInput {
  userId: unknown;
}

export interface ListWalksOutput {
  listWalks: ListWalksSummaryOutput[];
}

export type ListWalksFlowInput = ListWalksInput;
export type ListWalksFlowOutput = ListWalksOutput;

export interface ToListWalksSummaryOutputInput {
  walk: WalkSessionRecord;
  spotCount: number;
  thumbnailUrl: string | null;
}

export function toListWalksSummaryOutput({ walk, spotCount, thumbnailUrl }: ToListWalksSummaryOutputInput): ListWalksSummaryOutput {
  const output: ListWalksSummaryOutput = {
    walkId: walk.walkId ?? walk.startedAt,
    title: walk.title ?? null,
    startedAt: walk.startedAt,
    distanceM: walk.distanceM,
    durationSec: walk.durationSec ?? 0,
    spotCount,
    thumbnailUrl,
  };
  if (walk.endedAt !== undefined) output.endedAt = walk.endedAt;
  return output;
}

export function toListWalksFlowOutput(listWalks: ListWalksSummaryOutput[]): ListWalksFlowOutput {
  return { listWalks };
}

export interface WalkMediaOutput {
  s3Key: string;
  mediaType: "photo" | "video";
  url: string;
}

export interface WalkSpotOutput {
  spotId: string;
  name: string;
  lat: number;
  lng: number;
  memo: string | null;
  createdByUserId: string;
  walkId: string | null;
  createdAt: string;
  listMedia: WalkMediaOutput[];
}

export interface WalkDetailOutput {
  walkId: string;
  title: string | null;
  startedAt: string;
  endedAt?: string;
  distanceM: number;
  durationSec: number;
  averagePaceSecPerKm: number | null;
  spotCount: number;
  routeGeojson: {
    type: "LineString";
    coordinates: [number, number][];
  };
  listSpots: WalkSpotOutput[];
}

export interface CreateWalkInput {
  userId: unknown;
  isValidBody: boolean;
  title?: unknown;
  startedAt?: unknown;
  endedAt?: unknown;
  distanceM?: unknown;
  durationSec?: unknown;
  routeGeojson?: unknown;
  listSpotIds?: unknown;
}

export interface CreateWalkFlowInput extends CreateWalkInput {
  walkIdFactory: () => string;
}
export type CreateWalkOutput = WalkDetailOutput;
export type CreateWalkFlowOutput = WalkDetailOutput;

export function toCreateWalkFlowOutput(input: CreateWalkFlowOutput): CreateWalkFlowOutput {
  return input;
}

export interface GetWalkInput {
  userId: unknown;
  walkId: unknown;
}
export type GetWalkFlowInput = GetWalkInput;
export type GetWalkOutput = WalkDetailOutput;
export type GetWalkFlowOutput = WalkDetailOutput;

export function toGetWalkFlowOutput(input: GetWalkFlowOutput): GetWalkFlowOutput {
  return input;
}

export interface DeleteWalkInput {
  userId: unknown;
  walkId: unknown;
}
export type DeleteWalkFlowInput = DeleteWalkInput;
export type DeleteWalkOutput = void;
export type DeleteWalkFlowOutput = void;
