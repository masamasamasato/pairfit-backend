import { DEFAULT_PERIOD, MAP_PERIOD_BY_NAME } from "../../../constants";
import { ServiceError } from "../../../errors/errorDefinitions";
import type { WeightRepository } from "../../../repositories/weightRepository";
import type { Period } from "../../home/logic/models";
import { calcWeightChange, latestWeight, resolvePeriodRange } from "../../home/logic/periodDiffLogic";
import { filterWeightLogsNewest } from "../logic/weightLogic";
import { toListWeightsFlowOutput, type ListWeightsFlowInput, type ListWeightsFlowOutput } from "../models";

const SET_PERIODS = new Set<string>(Object.values(MAP_PERIOD_BY_NAME));

export async function runListWeightsFlow(
  input: ListWeightsFlowInput,
  repository: WeightRepository,
): Promise<ListWeightsFlowOutput> {
  // 1. 認証済みのユーザーIDと集計期間を検証する
  if (typeof input.userId !== "string" || input.userId.length === 0) {
    throw new ServiceError("UNAUTHORIZED");
  }
  const rawPeriod = input.period ?? DEFAULT_PERIOD;
  if (typeof rawPeriod !== "string" || !SET_PERIODS.has(rawPeriod)) {
    throw new ServiceError("INVALID_PERIOD");
  }
  const userId = input.userId;
  const period = rawPeriod as Exclude<Period, "last_week">;

  // 2. 本人のプロフィールと体重記録を取得する
  const [user, listWeightLogs] = await Promise.all([
    repository.findUser({ userId }),
    repository.listWeightLogs({ userId }),
  ]);

  // 3. 集計期間の範囲・最新体重・期間内の変化量・新しい順の一覧を求める
  const listFirstDates = listWeightLogs.length > 0 ? [listWeightLogs[0]!.recordedDate] : [];
  const range = resolvePeriodRange({
    period,
    today: input.today,
    listFirstDates,
  });
  const latestWeightKg = latestWeight({
    listWeightLogs: listWeightLogs.filter((log) => log.recordedDate <= input.today),
  });
  const changeKg = calcWeightChange({ listWeightLogs, range });
  const listRecords = filterWeightLogsNewest({ listWeightLogs, range });

  // 4. 本人向けの体重履歴を返す
  return toListWeightsFlowOutput({
    period,
    latestWeightKg,
    changeKg,
    targetWeightKg: user?.targetWeightKg ?? null,
    listRecords,
  });
}
