import type { WalkSessionRecord } from "../../repositories/models";

export interface WalkSummaryOutput {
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
  listWalks: WalkSummaryOutput[];
}

export type ListWalksFlowInput = ListWalksInput;
export type ListWalksFlowOutput = ListWalksOutput;

export interface ToWalkSummaryOutputInput {
  walk: WalkSessionRecord;
  spotCount: number;
  thumbnailUrl: string | null;
}

export function toWalkSummaryOutput({ walk, spotCount, thumbnailUrl }: ToWalkSummaryOutputInput): WalkSummaryOutput {
  const output: WalkSummaryOutput = {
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

export function toListWalksFlowOutput(listWalks: WalkSummaryOutput[]): ListWalksFlowOutput {
  return { listWalks };
}
