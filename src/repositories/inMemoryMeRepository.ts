// DynamoDB 導入前のインメモリ実装。起動確認や単体テストに使う。
import type { MeRepository } from "./meRepository";
import type {
  DeleteAllWalkSessionsInput,
  DeleteAllWalkSessionsOutput,
  DeleteAllWeightLogsInput,
  DeleteAllWeightLogsOutput,
  FindPairByUserInput,
  FindPairByUserOutput,
  FindUserInput,
  FindUserOutput,
  ListWeightLogsInput,
  ListWeightLogsOutput,
  PairRecord,
  ResetTravelChallengesInput,
  ResetTravelChallengesOutput,
  SaveUserInput,
  SaveUserOutput,
  SaveWeightLogInput,
  SaveWeightLogOutput,
  UserRecord,
  WalkSessionRecord,
  WeightLogRecord,
} from "./models";
import { SAMPLE_ME, SAMPLE_PAIR_ID, SAMPLE_PARTNER } from "../constants";

export interface InMemoryMeSeed {
  listUsers?: UserRecord[];
  listPairs?: PairRecord[];
  mapWeightLogsByUserId?: Record<string, WeightLogRecord[]>;
  mapWalkSessionsByUserId?: Record<string, WalkSessionRecord[]>;
  hasTravelChallenges?: boolean;
}

export class InMemoryMeRepository implements MeRepository {
  private readonly mapUserById = new Map<string, UserRecord>();
  private readonly listPairs: PairRecord[];
  private readonly mapWeightLogsByUserId = new Map<string, WeightLogRecord[]>();
  private readonly mapWalkSessionsByUserId = new Map<string, WalkSessionRecord[]>();
  private readonly hasTravelChallenges: boolean;

  constructor(seed: InMemoryMeSeed = createDefaultMeSeed()) {
    for (const user of seed.listUsers ?? []) {
      this.mapUserById.set(user.userId, { ...user });
    }
    this.listPairs = (seed.listPairs ?? []).map((pair) => ({ ...pair }));
    for (const [userId, listLogs] of Object.entries(seed.mapWeightLogsByUserId ?? {})) {
      this.mapWeightLogsByUserId.set(userId, listLogs.map((log) => ({ ...log })));
    }
    for (const [userId, listWalks] of Object.entries(seed.mapWalkSessionsByUserId ?? {})) {
      this.mapWalkSessionsByUserId.set(userId, listWalks.map((walk) => ({ ...walk })));
    }
    this.hasTravelChallenges = seed.hasTravelChallenges ?? true;
  }

  async findUser({ userId }: FindUserInput): Promise<FindUserOutput> {
    const user = this.mapUserById.get(userId);
    return user ? { ...user } : null;
  }

  async findPairByUser({ userId }: FindPairByUserInput): Promise<FindPairByUserOutput> {
    const pair = this.listPairs.find((item) => item.userAId === userId || item.userBId === userId);
    return pair ? { ...pair } : null;
  }

  async listWeightLogs({ userId }: ListWeightLogsInput): Promise<ListWeightLogsOutput> {
    const listLogs = this.mapWeightLogsByUserId.get(userId) ?? [];
    return [...listLogs]
      .sort((earlier, later) => earlier.recordedDate.localeCompare(later.recordedDate))
      .map((log) => ({ ...log }));
  }

  async saveUser({ user }: SaveUserInput): Promise<SaveUserOutput> {
    const saved = { ...user };
    this.mapUserById.set(user.userId, saved);
    return { ...saved };
  }

  async saveWeightLog({ userId, weightLog }: SaveWeightLogInput): Promise<SaveWeightLogOutput> {
    const listLogs = this.mapWeightLogsByUserId.get(userId) ?? [];
    const index = listLogs.findIndex((item) => item.recordedDate === weightLog.recordedDate);
    const saved = { ...weightLog };
    if (index >= 0) {
      listLogs[index] = saved;
    } else {
      listLogs.push(saved);
    }
    this.mapWeightLogsByUserId.set(userId, listLogs);
    return { ...saved };
  }

  async deleteAllWeightLogs({ userId }: DeleteAllWeightLogsInput): Promise<DeleteAllWeightLogsOutput> {
    const listLogs = this.mapWeightLogsByUserId.get(userId) ?? [];
    const deletedCount = listLogs.length;
    this.mapWeightLogsByUserId.set(userId, []);
    return deletedCount;
  }

  async deleteAllWalkSessions({ userId }: DeleteAllWalkSessionsInput): Promise<DeleteAllWalkSessionsOutput> {
    const listWalks = this.mapWalkSessionsByUserId.get(userId) ?? [];
    const deletedCount = listWalks.length;
    this.mapWalkSessionsByUserId.set(userId, []);
    return deletedCount;
  }

  async resetTravelChallenges(_input: ResetTravelChallengesInput): Promise<ResetTravelChallengesOutput> {
    return this.hasTravelChallenges;
  }
}

function createDefaultMeSeed(): InMemoryMeSeed {
  return {
    listUsers: [
      { ...SAMPLE_ME, area: "東京都" },
      { ...SAMPLE_PARTNER, area: "神奈川県" },
    ],
    listPairs: [
      {
        pairId: SAMPLE_PAIR_ID,
        userAId: SAMPLE_ME.userId,
        userBId: SAMPLE_PARTNER.userId,
        inviteCode: null,
        expiresAt: null,
        createdAt: "2026-12-01T09:00:00+09:00",
      },
    ],
    mapWeightLogsByUserId: {
      [SAMPLE_ME.userId]: [{ recordedDate: "2026-12-28", weightKg: 65.0, updatedAt: "2026-12-28T09:00:00+09:00" }],
    },
    mapWalkSessionsByUserId: {
      [SAMPLE_ME.userId]: [{ walkId: "walk_sample_1", startedAt: "2026-12-28T09:00:00+09:00", distanceM: 1800, durationSec: 1200 }],
    },
    hasTravelChallenges: true,
  };
}
