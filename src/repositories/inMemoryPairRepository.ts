// DynamoDB 導入前のインメモリ実装。起動確認や単体テストに使う。
import type { PairRepository } from "./pairRepository";
import type {
  DeletePairInput,
  DeletePairOutput,
  FindPairByInviteCodeInput,
  FindPairByInviteCodeOutput,
  FindPairByUserInput,
  FindPairByUserOutput,
  FindUserInput,
  FindUserOutput,
  ListWeightLogsInput,
  ListWeightLogsOutput,
  PairRecord,
  SavePairInput,
  SavePairOutput,
  UpdateUserPairIdInput,
  UpdateUserPairIdOutput,
  UserRecord,
  WeightLogRecord,
} from "./models";
import { SAMPLE_ME, SAMPLE_PAIR_ID, SAMPLE_PARTNER } from "../constants";

export interface InMemoryPairSeed {
  listUsers?: UserRecord[];
  listPairs?: PairRecord[];
  mapWeightLogsByUserId?: Record<string, WeightLogRecord[]>;
}

export class InMemoryPairRepository implements PairRepository {
  private readonly mapUserById = new Map<string, UserRecord>();
  private readonly mapPairById = new Map<string, PairRecord>();
  private readonly mapWeightLogsByUserId = new Map<string, WeightLogRecord[]>();

  constructor(seed: InMemoryPairSeed = createDefaultPairSeed()) {
    for (const user of seed.listUsers ?? []) {
      this.mapUserById.set(user.userId, { ...user });
    }
    for (const pair of seed.listPairs ?? []) {
      this.mapPairById.set(pair.pairId, { ...pair });
    }
    for (const [userId, listLogs] of Object.entries(seed.mapWeightLogsByUserId ?? {})) {
      this.mapWeightLogsByUserId.set(userId, listLogs.map((log) => ({ ...log })));
    }
  }

  async findUser({ userId }: FindUserInput): Promise<FindUserOutput> {
    const user = this.mapUserById.get(userId);
    return user ? { ...user } : null;
  }

  async findPairByUser({ userId }: FindPairByUserInput): Promise<FindPairByUserOutput> {
    for (const pair of this.mapPairById.values()) {
      if (pair.userAId === userId || pair.userBId === userId) {
        return { ...pair };
      }
    }
    return null;
  }

  async findPairByInviteCode({ inviteCode }: FindPairByInviteCodeInput): Promise<FindPairByInviteCodeOutput> {
    for (const pair of this.mapPairById.values()) {
      if (pair.inviteCode === inviteCode) {
        return { ...pair };
      }
    }
    return null;
  }

  async listWeightLogs({ userId }: ListWeightLogsInput): Promise<ListWeightLogsOutput> {
    const listLogs = this.mapWeightLogsByUserId.get(userId) ?? [];
    return [...listLogs]
      .sort((earlier, later) => earlier.recordedDate.localeCompare(later.recordedDate))
      .map((log) => ({ ...log }));
  }

  async savePair({ pair }: SavePairInput): Promise<SavePairOutput> {
    const saved = { ...pair };
    this.mapPairById.set(pair.pairId, saved);
    return { ...saved };
  }

  async deletePair({ pairId }: DeletePairInput): Promise<DeletePairOutput> {
    return this.mapPairById.delete(pairId);
  }

  async updateUserPairId({ userId, pairId }: UpdateUserPairIdInput): Promise<UpdateUserPairIdOutput> {
    const user = this.mapUserById.get(userId);
    if (!user) return;
    this.mapUserById.set(userId, { ...user, pairId });
  }
}

function createDefaultPairSeed(): InMemoryPairSeed {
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
      [SAMPLE_PARTNER.userId]: [{ recordedDate: "2026-12-28", weightKg: 52.0 }],
    },
  };
}
