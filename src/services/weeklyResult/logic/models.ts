import type { PairMembershipRecord, WalkSessionRecord, WalkingDistanceRecord } from "../../../repositories/models";

export interface PreviousWeekRangeInput {
  now: Date;
}

export interface PreviousWeekRangeOutput {
  weekStart: string;
  weekEnd: string;
  weekStartAt: string;
  nextWeekStartAt: string;
  cutoffAt: string;
}

export interface CutoffReachedInput {
  now: Date;
  cutoffAt: string;
}

export interface FullWeekPairInput {
  listMemberships: PairMembershipRecord[];
  weekStartAt: string;
  nextWeekStartAt: string;
}

export interface CreditedWeekDistanceInput {
  listWalkSessions: WalkSessionRecord[];
  listWalkingDistances: WalkingDistanceRecord[];
  weekStart: string;
  weekEnd: string;
  cutoffAt: string;
}

export interface WeeklyResultValueInput {
  pairedFullWeek: boolean;
  myDistanceKm: number;
  partnerDistanceKm: number | null;
}
