import type { PairRepository } from "../../../repositories/pairRepository";
import type { WalkRepository } from "../../../repositories/walkRepository";
import type { WalkingDistanceRepository } from "../../../repositories/walkingDistanceRepository";
import type { WeeklyResultRepository } from "../../../repositories/weeklyResultRepository";
import type { WeeklyResultRecord } from "../../../repositories/models";
import { buildDistanceSeries, todayInJst } from "../logic/periodDiffLogic";
import {
  confirmationMonday,
  decideWeeklyResult,
  hasMondayDistance,
  isCutoffPassed,
  lastWeekRange,
  wasPairedWholeWeek,
  weekDistanceKm,
  weekRangeOf,
} from "../logic/weeklyResultLogic";

export async function confirmLastWeekIfReady(
  userId: string,
  today: string,
  now: Date,
  weeklyResultRepository: WeeklyResultRepository,
  pairRepository: PairRepository,
  walkRepository: WalkRepository,
  walkingDistanceRepository: WalkingDistanceRepository,
): Promise<WeeklyResultRecord | null> {
  const range = lastWeekRange(today);
  const existing = await weeklyResultRepository.findResult({ userId, weekStartDate: range.startDate });
  if (existing) return existing;

  const pair = await pairRepository.findPairByUser({ userId });
  const partnerId = pair ? (pair.userAId === userId ? pair.userBId : pair.userAId) : null;
  const monday = confirmationMonday(range.startDate);
  const listMeWalks = await walkRepository.listWalkSessions({ userId });
  const listMeWalking = await walkingDistanceRepository.listWalkingDistances({ userId });
  const listPartnerWalks = partnerId ? await walkRepository.listWalkSessions({ userId: partnerId }) : [];
  const listPartnerWalking = partnerId ? await walkingDistanceRepository.listWalkingDistances({ userId: partnerId }) : [];
  const bothSent = partnerId != null
    && hasMondayDistance(monday, listMeWalks, listMeWalking)
    && hasMondayDistance(monday, listPartnerWalks, listPartnerWalking);
  if (!bothSent && !isCutoffPassed(range.startDate, now)) return null;

  const memberships = await weeklyResultRepository.listMemberships({ userId });
  const pairedWholeWeek = partnerId != null && wasPairedWholeWeek(
    userId,
    partnerId,
    range,
    memberships,
    pair?.userBId ? pair.createdAt : null,
  );
  const meDistanceKm = weekDistanceKm(listMeWalks, listMeWalking, range);
  const partnerDistanceKm = partnerId ? weekDistanceKm(listPartnerWalks, listPartnerWalking, range) : null;
  const weeklyResult = decideWeeklyResult(meDistanceKm, partnerDistanceKm ?? 0, pairedWholeWeek && partnerDistanceKm != null);
  const listSeries = buildDistanceSeries({
    listMeWalkSessions: listMeWalks,
    listPartnerWalkSessions: partnerId ? listPartnerWalks : null,
    listMeWalkingDistances: listMeWalking,
    listPartnerWalkingDistances: partnerId ? listPartnerWalking : null,
    range,
  });
  const confirmedAt = now.toISOString();
  const mine: WeeklyResultRecord = {
    userId,
    partnerUserId: partnerId,
    weekStartDate: range.startDate,
    weekEndDate: range.endDate,
    meDistanceKm,
    partnerDistanceKm,
    weeklyResult,
    listDistanceSeries: listSeries.map((point) => ({
      date: point.date,
      meDistanceKm: point.meDistanceKm,
      partnerDistanceKm: point.partnerDistanceKm,
    })),
    confirmedAt,
  };
  await weeklyResultRepository.saveResult({ result: mine });
  if (partnerId) {
    const partnerResult = weeklyResult === "me" ? "partner" : weeklyResult === "partner" ? "me" : weeklyResult;
    await weeklyResultRepository.saveResult({
      result: {
        ...mine,
        userId: partnerId,
        partnerUserId: userId,
        meDistanceKm: partnerDistanceKm ?? 0,
        partnerDistanceKm: meDistanceKm,
        weeklyResult: partnerResult,
        listDistanceSeries: listSeries.map((point) => ({
          date: point.date,
          meDistanceKm: point.partnerDistanceKm ?? 0,
          partnerDistanceKm: point.meDistanceKm,
        })),
      },
    });
  }
  return mine;
}

export async function confirmLastWeekBeforeChange(
  userId: string,
  now: Date,
  weeklyResultRepository: WeeklyResultRepository,
  pairRepository: PairRepository,
  walkRepository: WalkRepository,
  walkingDistanceRepository: WalkingDistanceRepository,
): Promise<void> {
  await confirmLastWeekIfReady(
    userId,
    todayInJst({ now }),
    now,
    weeklyResultRepository,
    pairRepository,
    walkRepository,
    walkingDistanceRepository,
  );
}

export async function isWeeklyWriteClosed(
  userId: string,
  recordedDate: string,
  today: string,
  now: Date,
  weeklyResultRepository: WeeklyResultRepository,
): Promise<boolean> {
  const week = weekRangeOf(recordedDate);
  if (week.endDate >= today) return false;
  const saved = await weeklyResultRepository.findResult({ userId, weekStartDate: week.startDate });
  if (saved) return true;
  return isCutoffPassed(week.startDate, now);
}
