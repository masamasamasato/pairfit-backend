import type { WeeklyResultRepository } from "../../../repositories/weeklyResultRepository";
import {
  creditedWeekDistance,
  cutoffReached,
  pairedFullWeek,
  previousWeekRange,
  weeklyResultValue,
} from "../logic/weeklyResultLogic";
import type { FinalizeWeeklyResultsFlowInput, FinalizeWeeklyResultsFlowOutput } from "../models";

export async function finalizeWeeklyResultsFlow(
  repository: WeeklyResultRepository,
  input: FinalizeWeeklyResultsFlowInput,
): Promise<FinalizeWeeklyResultsFlowOutput> {
  // 1. 先週の範囲と締め時刻を決める
  const range = previousWeekRange({ now: input.now });

  // 2. 締めの前なら保存しない
  if (!cutoffReached({ now: input.now, cutoffAt: range.cutoffAt })) {
    return { savedCount: 0, skipped: true };
  }

  // 3. 利用者ごとに先週の勝敗を確定して保存する
  const { listUsers } = await repository.listUsers();
  let savedCount = 0;
  for (const user of listUsers) {
    const listMemberships = await repository.listPairMemberships({ userId: user.userId });
    const fullWeek = pairedFullWeek({
      listMemberships,
      weekStartAt: range.weekStartAt,
      nextWeekStartAt: range.nextWeekStartAt,
    });
    const listWalkSessions = await repository.listWalkSessions({ userId: user.userId });
    const listWalkingDistances = await repository.listWalkingDistances({ userId: user.userId });
    const myDistanceKm = creditedWeekDistance({
      listWalkSessions,
      listWalkingDistances,
      weekStart: range.weekStart,
      weekEnd: range.weekEnd,
      cutoffAt: range.cutoffAt,
    });
    const membership = listMemberships.find((item) => item.endedAt === null || item.endedAt >= range.weekStartAt);
    let partnerDistanceKm: number | null = null;
    if (fullWeek && membership) {
      const listPartnerWalks = await repository.listWalkSessions({ userId: membership.partnerUserId });
      const listPartnerWalking = await repository.listWalkingDistances({ userId: membership.partnerUserId });
      partnerDistanceKm = creditedWeekDistance({
        listWalkSessions: listPartnerWalks,
        listWalkingDistances: listPartnerWalking,
        weekStart: range.weekStart,
        weekEnd: range.weekEnd,
        cutoffAt: range.cutoffAt,
      });
    }
    await repository.saveWeeklyResult({
      weeklyResult: {
        userId: user.userId,
        weekStart: range.weekStart,
        weeklyResult: weeklyResultValue({ pairedFullWeek: fullWeek, myDistanceKm, partnerDistanceKm }),
        myDistanceKm,
        partnerDistanceKm,
        finalizedAt: input.now.toISOString(),
      },
    });
    savedCount += 1;
  }

  // 4. 保存した件数を返す
  return { savedCount, skipped: false };
}
