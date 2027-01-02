// 初期開発用のメモリ実装。
// サンプルの内容は pairfit-swagger のモック example に合わせている。
import type { HomeRepository } from "./homeRepository";
import type {
  FindChallengeInput, FindChallengeOutput,
  FindPartnerInput, FindPartnerOutput,
  FindUserInput, FindUserOutput,
  ListWalkSessionsInput, ListWalkSessionsOutput,
  ListWeightLogsInput, ListWeightLogsOutput,
} from "./models";
import {
  MILLISECONDS_PER_DAY,
  ISO_DATE_LENGTH,
  ROUNDING_FACTOR,
  SAMPLE_ME,
  SAMPLE_PARTNER,
  SAMPLE_DAYS_AGO,
  SAMPLE_RECORD_COUNT,
  SAMPLE_ME_WEIGHT,
  SAMPLE_PARTNER_WEIGHT,
  ME_WALK_M,
  PARTNER_WALK_M,
  SAMPLE_WALK_CYCLE_DAYS,
  SAMPLE_WALK_STEP_M,
  SAMPLE_WALK_TIME,
  SAMPLE_TRAVEL_CHALLENGE,
} from "../constants";

const daysAgo = (today: Date, days: number): string =>
  new Date(today.getTime() - days * MILLISECONDS_PER_DAY).toISOString().slice(0, ISO_DATE_LENGTH);

export class InMemoryHomeRepository implements HomeRepository {
  constructor(private readonly now: () => Date = () => new Date()) {}

  async findUser({ userId }: FindUserInput): Promise<FindUserOutput> {
    return { ...SAMPLE_ME, userId };
  }

  async findPartner(_partnerInput: FindPartnerInput): Promise<FindPartnerOutput> {
    return { ...SAMPLE_PARTNER };
  }

  async listWeightLogs({ userId }: ListWeightLogsInput): Promise<ListWeightLogsOutput> {
    const today = this.now();
    const { startKg, dailyDecreaseKg } = userId === SAMPLE_PARTNER.userId ? SAMPLE_PARTNER_WEIGHT : SAMPLE_ME_WEIGHT;
    return Array.from({ length: SAMPLE_RECORD_COUNT }, (_, dayIndex) => ({
      recordedDate: daysAgo(today, SAMPLE_DAYS_AGO - dayIndex),
      weightKg: Math.round((startKg - dailyDecreaseKg * dayIndex) * ROUNDING_FACTOR) / ROUNDING_FACTOR,
    }));
  }

  async listWalkSessions({ userId }: ListWalkSessionsInput): Promise<ListWalkSessionsOutput> {
    const today = this.now();
    const baseMeters = userId === SAMPLE_PARTNER.userId ? PARTNER_WALK_M : ME_WALK_M;
    return Array.from({ length: SAMPLE_RECORD_COUNT }, (_, dayIndex) => ({
      startedAt: `${daysAgo(today, SAMPLE_DAYS_AGO - dayIndex)}${SAMPLE_WALK_TIME}`,
      distanceM: baseMeters + (dayIndex % SAMPLE_WALK_CYCLE_DAYS) * SAMPLE_WALK_STEP_M,
    }));
  }

  async findDisplayedChallenge(_challengeInput: FindChallengeInput): Promise<FindChallengeOutput> {
    return {
      ...SAMPLE_TRAVEL_CHALLENGE,
      startedAt: SAMPLE_TRAVEL_CHALLENGE.startedAt,
      checkpoints: SAMPLE_TRAVEL_CHALLENGE.checkpoints.map((checkpoint) => ({ ...checkpoint })),
    };
  }
}
