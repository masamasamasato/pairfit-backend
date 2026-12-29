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
