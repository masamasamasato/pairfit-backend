import {
  DAYS_PER_WEEK,
  ISO_DATE_LENGTH,
  JST_OFFSET_MS,
  UTC_MIDNIGHT_SUFFIX,
  WEEK_START_DAY,
  WEEKLY_RESULT_CUTOFF_HOUR,
} from "../../../constants";
import type { PairMembershipRecord, WalkSessionRecord, WalkingDistanceRecord, WeeklyResultName } from "../../../repositories/models";
import { calcPeriodDistance } from "./periodDiffLogic";
import type { DateRange } from "./models";

export function jstDateOf(isoText: string): string {
  return new Date(new Date(isoText).getTime() + JST_OFFSET_MS).toISOString().slice(0, ISO_DATE_LENGTH);
}

export function addDays(date: string, days: number): string {
  const shifted = new Date(`${date}${UTC_MIDNIGHT_SUFFIX}`);
  shifted.setUTCDate(shifted.getUTCDate() + days);
  return shifted.toISOString().slice(0, ISO_DATE_LENGTH);
}

export function weekRangeOf(date: string): DateRange {
  const weekday = new Date(`${date}${UTC_MIDNIGHT_SUFFIX}`).getUTCDay();
  const startDate = addDays(date, -((weekday - WEEK_START_DAY + DAYS_PER_WEEK) % DAYS_PER_WEEK));
  return { startDate, endDate: addDays(startDate, DAYS_PER_WEEK - 1) };
}

export function lastWeekRange(today: string): DateRange {
  const thisWeek = weekRangeOf(today);
  return { startDate: addDays(thisWeek.startDate, -DAYS_PER_WEEK), endDate: addDays(thisWeek.startDate, -1) };
}

export function confirmationMonday(weekStartDate: string): string {
  return addDays(weekStartDate, DAYS_PER_WEEK);
}

export function isCutoffPassed(weekStartDate: string, now: Date): boolean {
  const monday = confirmationMonday(weekStartDate);
  const cutoffUtcMs = Date.parse(`${monday}T00:00:00Z`) - JST_OFFSET_MS + WEEKLY_RESULT_CUTOFF_HOUR * 60 * 60 * 1000;
  return now.getTime() >= cutoffUtcMs;
}

export function hasMondayDistance(
  monday: string,
  listWalkSessions: WalkSessionRecord[],
  listWalkingDistances: WalkingDistanceRecord[],
): boolean {
  if (listWalkingDistances.some((item) => item.recordedDate === monday)) return true;
  return listWalkSessions.some((item) => jstDateOf(item.startedAt) === monday);
}

export function weekDistanceKm(
  listWalkSessions: WalkSessionRecord[],
  listWalkingDistances: WalkingDistanceRecord[],
  range: DateRange,
): number {
  return calcPeriodDistance({ listWalkSessions, listWalkingDistances, range });
}

export function wasPairedWholeWeek(
  userId: string,
  partnerUserId: string,
  range: DateRange,
  listMemberships: PairMembershipRecord[],
  pairCreatedAt: string | null,
): boolean {
  const matched = listMemberships.filter((item) =>
    (item.userAId === userId && item.userBId === partnerUserId)
    || (item.userBId === userId && item.userAId === partnerUserId),
  );
  if (matched.some((membership) => coversWholeWeek(membership.pairedAt, membership.unpairedAt, range))) {
    return true;
  }
  if (matched.length > 0) return false;
  return pairCreatedAt != null && coversWholeWeek(pairCreatedAt, null, range);
}

function coversWholeWeek(pairedAt: string, unpairedAt: string | null, range: DateRange): boolean {
  if (jstDateOf(pairedAt) > range.startDate) return false;
  if (unpairedAt && jstDateOf(unpairedAt) <= range.endDate) return false;
  return true;
}

export function decideWeeklyResult(meKm: number, partnerKm: number, pairedWholeWeek: boolean): WeeklyResultName {
  if (!pairedWholeWeek) return "none";
  if (meKm > partnerKm) return "me";
  if (partnerKm > meKm) return "partner";
  return "tie";
}
