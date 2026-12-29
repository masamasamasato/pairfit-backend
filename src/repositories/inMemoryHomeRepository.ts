// 初期開発用のメモリ実装。
// サンプルの内容は pairfit-swagger のモック example に合わせている。
import type { HomeRepository } from "./homeRepository";
import type {
  FindDisplayedTravelChallengeInput, FindDisplayedTravelChallengeOutput,
  FindPartnerInput, FindPartnerOutput,
  FindUserInput, FindUserOutput,
  ListWalkSessionsInput, ListWalkSessionsOutput,
  ListWeightLogsInput, ListWeightLogsOutput,
  UserRecord,
} from "./models";

const ME: UserRecord = {
  userId: "usr_me",
  name: "あなた",
  gender: "male",
  colorCode: "#3A668C",
  heightCm: 172,
  targetWeightKg: 64,
  pairId: "pair_01",
};

const PARTNER: UserRecord = {
  userId: "usr_partner",
  name: "パートナー",
  gender: "female",
  colorCode: "#C25934",
  heightCm: 158,
  targetWeightKg: 50,
  pairId: "pair_01",
};

const daysAgo = (base: Date, days: number): string =>
  new Date(base.getTime() - days * 86_400_000).toISOString().slice(0, 10);

export class InMemoryHomeRepository implements HomeRepository {
  constructor(private readonly now: () => Date = () => new Date()) {}

  async findUser({ userId }: FindUserInput): Promise<FindUserOutput> {
    return { ...ME, userId };
  }

  async findPartner(_input: FindPartnerInput): Promise<FindPartnerOutput> {
    return { ...PARTNER };
  }

  async listWeightLogs({ userId }: ListWeightLogsInput): Promise<ListWeightLogsOutput> {
    const today = this.now();
    const start = userId === PARTNER.userId ? 54.0 : 68.0;
    const step = userId === PARTNER.userId ? 0.05 : 0.1;
    return Array.from({ length: 31 }, (_, i) => ({
      recordedDate: daysAgo(today, 30 - i),
      weightKg: Math.round((start - step * i) * 10) / 10,
    }));
  }

  async listWalkSessions({ userId }: ListWalkSessionsInput): Promise<ListWalkSessionsOutput> {
    const today = this.now();
    const base = userId === PARTNER.userId ? 1400 : 1800;
    return Array.from({ length: 31 }, (_, i) => ({
      startedAt: `${daysAgo(today, 30 - i)}T09:00:00+09:00`,
      distanceM: base + (i % 3) * 300,
    }));
  }

  async findDisplayedTravelChallenge(_input: FindDisplayedTravelChallengeInput): Promise<FindDisplayedTravelChallengeOutput> {
    return {
      courseId: "kanto",
      courseName: "関東一周",
      displayed: true,
      totalDistanceKm: 520,
      checkpoints: [
        { name: "横浜", distanceKm: 60 },
        { name: "千葉", distanceKm: 140 },
        { name: "水戸", distanceKm: 260 },
        { name: "宇都宮", distanceKm: 360 },
        { name: "前橋", distanceKm: 450 },
        { name: "東京", distanceKm: 520 },
      ],
    };
  }
}
