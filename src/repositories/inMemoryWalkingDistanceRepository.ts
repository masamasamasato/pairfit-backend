// DynamoDB 導入前のインメモリ実装。
import type { WalkingDistanceRepository } from "./walkingDistanceRepository";
import type {
  DeleteAllWalkingDistancesInput,
  DeleteAllWalkingDistancesOutput,
  ListWalkingDistancesInput,
  ListWalkingDistancesOutput,
  SaveWalkingDistanceInput,
  SaveWalkingDistanceOutput,
  WalkingDistanceRecord,
} from "./models";

export interface InMemoryWalkingDistanceSeed {
  mapWalkingDistancesByUserId?: Record<string, WalkingDistanceRecord[]>;
}

export class InMemoryWalkingDistanceRepository implements WalkingDistanceRepository {
  private readonly mapWalkingDistancesByUserId = new Map<string, WalkingDistanceRecord[]>();

  constructor(seed: InMemoryWalkingDistanceSeed = {}) {
    for (const [userId, listRecords] of Object.entries(seed.mapWalkingDistancesByUserId ?? {})) {
      this.mapWalkingDistancesByUserId.set(userId, listRecords.map((record) => ({ ...record })));
    }
  }

  async listWalkingDistances({ userId }: ListWalkingDistancesInput): Promise<ListWalkingDistancesOutput> {
    return (this.mapWalkingDistancesByUserId.get(userId) ?? []).map((record) => ({ ...record }));
  }

  async saveWalkingDistance({ userId, walkingDistance }: SaveWalkingDistanceInput): Promise<SaveWalkingDistanceOutput> {
    const listRecords = this.mapWalkingDistancesByUserId.get(userId) ?? [];
    const index = listRecords.findIndex((item) => item.recordedDate === walkingDistance.recordedDate);
    const saved = { ...walkingDistance };
    if (index >= 0) {
      listRecords[index] = saved;
    } else {
      listRecords.push(saved);
    }
    this.mapWalkingDistancesByUserId.set(userId, listRecords);
    return { ...saved };
  }

  async deleteAllWalkingDistances({ userId }: DeleteAllWalkingDistancesInput): Promise<DeleteAllWalkingDistancesOutput> {
    const listRecords = this.mapWalkingDistancesByUserId.get(userId) ?? [];
    const deletedCount = listRecords.length;
    this.mapWalkingDistancesByUserId.set(userId, []);
    return deletedCount;
  }
}

export const sharedWalkingDistanceRepository = new InMemoryWalkingDistanceRepository();
