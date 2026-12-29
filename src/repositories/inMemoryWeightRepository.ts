// DynamoDB 導入前のインメモリ実装。起動確認や単体テストに使う。
import type { WeightRepository } from "./weightRepository";
import type {
  DeleteWeightLogInput,
  DeleteWeightLogOutput,
  FindUserInput,
  FindUserOutput,
  ListWeightLogsInput,
  ListWeightLogsOutput,
  SaveWeightLogInput,
  SaveWeightLogOutput,
  UserRecord,
  WeightLogRecord,
} from "./models";
import { SAMPLE_ME } from "../constants";

export interface InMemoryWeightSeed {
  listUsers?: UserRecord[];
  mapWeightLogsByUserId?: Record<string, WeightLogRecord[]>;
}

export class InMemoryWeightRepository implements WeightRepository {
  private readonly mapUserById = new Map<string, UserRecord>();
  private readonly mapWeightLogsByUserId = new Map<string, WeightLogRecord[]>();

  constructor(seed: InMemoryWeightSeed = createDefaultWeightSeed()) {
    for (const user of seed.listUsers ?? []) {
      this.mapUserById.set(user.userId, { ...user });
    }
    for (const [userId, listLogs] of Object.entries(seed.mapWeightLogsByUserId ?? {})) {
      this.mapWeightLogsByUserId.set(userId, listLogs.map((log) => ({ ...log })));
    }
  }

  async findUser({ userId }: FindUserInput): Promise<FindUserOutput> {
    const user = this.mapUserById.get(userId);
    return user ? { ...user } : null;
  }

  async listWeightLogs({ userId }: ListWeightLogsInput): Promise<ListWeightLogsOutput> {
    const listLogs = this.mapWeightLogsByUserId.get(userId) ?? [];
    return [...listLogs]
      .sort((earlier, later) => earlier.recordedDate.localeCompare(later.recordedDate))
      .map((log) => ({ ...log }));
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

  async deleteWeightLog({ userId, recordedDate }: DeleteWeightLogInput): Promise<DeleteWeightLogOutput> {
    const listLogs = this.mapWeightLogsByUserId.get(userId) ?? [];
    const index = listLogs.findIndex((item) => item.recordedDate === recordedDate);
    if (index < 0) return false;
    listLogs.splice(index, 1);
    this.mapWeightLogsByUserId.set(userId, listLogs);
    return true;
  }
}

function createDefaultWeightSeed(): InMemoryWeightSeed {
  return {
    listUsers: [{ ...SAMPLE_ME }],
    mapWeightLogsByUserId: {
      [SAMPLE_ME.userId]: [
        { recordedDate: "2026-12-22", weightKg: 66.2, updatedAt: "2026-12-22T09:00:00+09:00" },
        { recordedDate: "2026-12-28", weightKg: 65.5, updatedAt: "2026-12-28T09:00:00+09:00" },
      ],
    },
  };
}
