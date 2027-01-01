import {
  DAYS_PER_WEEK,
  ISO_DATE_LENGTH,
  JST_OFFSET_MS,
  MILLISECONDS_PER_SECOND,
  MINUTES_PER_HOUR,
  SECONDS_PER_MINUTE,
  MAP_LEADER_BY_NAME,
  METERS_PER_KM,
  PAIR_END_PARTNER_DELETED,
  ROUNDING_FACTOR,
  UTC_MIDNIGHT_SUFFIX,
  WEEKLY_RESULT_CUTOFF,
  WEEKLY_RESULT_NONE,
  WEEKLY_RESULT_TIE,
  WEEK_START_DAY,
} from "../../../constants";
import type {
  CreditedWeekDistanceInput,
  CutoffReachedInput,
  FullWeekPairInput,
  PreviousWeekRangeInput,
  PreviousWeekRangeOutput,
  WeeklyResultValueInput,
} from "./models";

function jstDate(date: Date): string {
  return new Date(date.getTime() + JST_OFFSET_MS).toISOString().slice(0, ISO_DATE_LENGTH);
}

function addDays(date: string, days: number): string {
  const shiftedDate = new Date(`${date}${UTC_MIDNIGHT_SUFFIX}`);
  shiftedDate.setUTCDate(shiftedDate.getUTCDate() + days);
  return shiftedDate.toISOString().slice(0, ISO_DATE_LENGTH);
}

function jstWeekday(date: string): number {
  return new Date(`${date}${UTC_MIDNIGHT_SUFFIX}`).getUTCDay();
}

function jstInstant(date: string, hour: number, minute: number): string {
  const utcMs = Date.parse(`${date}${UTC_MIDNIGHT_SUFFIX}`) - JST_OFFSET_MS
    + hour * MINUTES_PER_HOUR * SECONDS_PER_MINUTE * MILLISECONDS_PER_SECOND
    + minute * SECONDS_PER_MINUTE * MILLISECONDS_PER_SECOND;
  return new Date(utcMs).toISOString();
}

function round1(rawNumber: number): number {
  return Math.round(rawNumber * ROUNDING_FACTOR) / ROUNDING_FACTOR;
}

function walkDateJst(startedAt: string): string {
  return jstDate(new Date(startedAt));
}

function arrivedBeforeCutoff(receivedAt: string | undefined, startedAt: string, cutoffAt: string): boolean {
  const arrivedAt = receivedAt ?? startedAt;
  return Date.parse(arrivedAt) < Date.parse(cutoffAt);
}

/** いまの週の直前の月曜から日曜と、その週の締め時刻を返す */
export function previousWeekRange({ now }: PreviousWeekRangeInput): PreviousWeekRangeOutput {
  const today = jstDate(now);
  const weekday = jstWeekday(today);
  const daysFromMonday = (weekday - WEEK_START_DAY + DAYS_PER_WEEK) % DAYS_PER_WEEK;
  const thisWeekStart = addDays(today, -daysFromMonday);
  const weekStart = addDays(thisWeekStart, -DAYS_PER_WEEK);
  const weekEnd = addDays(thisWeekStart, -1);
  return {
    weekStart,
    weekEnd,
    weekStartAt: jstInstant(weekStart, 0, 0),
    nextWeekStartAt: jstInstant(thisWeekStart, 0, 0),
    cutoffAt: jstInstant(thisWeekStart, WEEKLY_RESULT_CUTOFF.HOUR, WEEKLY_RESULT_CUTOFF.MINUTE),
  };
}

/** 締め時刻に達したかを返す */
export function cutoffReached({ now, cutoffAt }: CutoffReachedInput): boolean {
  return now.getTime() >= Date.parse(cutoffAt);
}

/** 先週のあいだ途切れずペアだったかを返す */
export function pairedFullWeek({ listMemberships, weekStartAt, nextWeekStartAt }: FullWeekPairInput): boolean {
  return listMemberships.some((membership) => {
    if (membership.endReason === PAIR_END_PARTNER_DELETED && membership.endedAt !== null && membership.endedAt < nextWeekStartAt) {
      return false;
    }
    if (Date.parse(membership.pairedAt) > Date.parse(weekStartAt)) return false;
    if (membership.endedAt === null) return true;
    return Date.parse(membership.endedAt) >= Date.parse(nextWeekStartAt);
  });
}

/** 先週の距離は、日ごとに散歩と歩行距離の大きい方を足す */
export function creditedWeekDistance({
  listWalkSessions,
  listWalkingDistances,
  weekStart,
  weekEnd,
  cutoffAt,
}: CreditedWeekDistanceInput): number {
  const mapWalkKmByDate = new Map<string, number>();
  for (const walk of listWalkSessions) {
    const date = walkDateJst(walk.startedAt);
    if (date < weekStart || date > weekEnd) continue;
    if (!arrivedBeforeCutoff(walk.receivedAt, walk.startedAt, cutoffAt)) continue;
    mapWalkKmByDate.set(date, (mapWalkKmByDate.get(date) ?? 0) + walk.distanceM / METERS_PER_KM);
  }
  const mapWalkingKmByDate = new Map<string, number>();
  for (const walking of listWalkingDistances) {
    if (walking.recordedDate < weekStart || walking.recordedDate > weekEnd) continue;
    if (Date.parse(walking.receivedAt) >= Date.parse(cutoffAt)) continue;
    mapWalkingKmByDate.set(walking.recordedDate, walking.distanceKm);
  }
  const listDates = new Set([...mapWalkKmByDate.keys(), ...mapWalkingKmByDate.keys()]);
  let totalKm = 0;
  for (const date of listDates) {
    totalKm += Math.max(mapWalkKmByDate.get(date) ?? 0, mapWalkingKmByDate.get(date) ?? 0);
  }
  return round1(totalKm);
}

/** 先週の勝敗を返す */
export function weeklyResultValue({ pairedFullWeek, myDistanceKm, partnerDistanceKm }: WeeklyResultValueInput): "me" | "partner" | "tie" | "none" {
  if (!pairedFullWeek || partnerDistanceKm === null) return WEEKLY_RESULT_NONE;
  if (myDistanceKm > partnerDistanceKm) return MAP_LEADER_BY_NAME.ME;
  if (partnerDistanceKm > myDistanceKm) return MAP_LEADER_BY_NAME.PARTNER;
  return WEEKLY_RESULT_TIE;
}
