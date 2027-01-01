// DynamoDB 導入前のインメモリ実装。
import type { WeeklyResultRepository, EndPairMembershipInput, ListPairMembershipsInput, ListWalkingDistancesInput, SavePairMembershipInput, SaveWeeklyResultInput, ListUsersOutput } from "./weeklyResultRepository";
import type { ListWalkSessionsInput, ListWalkSessionsOutput, PairMembershipRecord, UserRecord, WalkSessionRecord, WalkingDistanceRecord, WeeklyResultRecord } from "./models";

export interface InMemoryWeeklyResultSeed {
  listUsers?: UserRecord[];
  listMemberships?: PairMembershipRecord[];
  mapWalkSessionsByUserId?: Record<string, WalkSessionRecord[]>;
  mapWalkingDistancesByUserId?: Record<string, WalkingDistanceRecord[]>;
}

export class InMemoryWeeklyResultRepository implements WeeklyResultRepository {
  private readonly listStoredUsers: UserRecord[];
  private readonly listMemberships: PairMembershipRecord[];
  private readonly mapWalkSessionsByUserId: Map<string, WalkSessionRecord[]>;
  private readonly mapWalkingDistancesByUserId: Map<string, WalkingDistanceRecord[]>;
  readonly listSavedResults: WeeklyResultRecord[] = [];

  constructor(seed: InMemoryWeeklyResultSeed = {}) {
    this.listStoredUsers = (seed.listUsers ?? []).map((user) => ({ ...user }));
    this.listMemberships = (seed.listMemberships ?? []).map((membership) => ({ ...membership }));
    this.mapWalkSessionsByUserId = new Map(
      Object.entries(seed.mapWalkSessionsByUserId ?? {}).map(([userId, listWalks]) => [userId, listWalks.map((walk) => ({ ...walk }))]),
    );
    this.mapWalkingDistancesByUserId = new Map(
      Object.entries(seed.mapWalkingDistancesByUserId ?? {}).map(([userId, listDistances]) => [userId, listDistances.map((distance) => ({ ...distance }))]),
    );
  }

  async listUsers(): Promise<ListUsersOutput> {
    return { listUsers: this.listStoredUsers.map((user) => ({ ...user })) };
  }

  async listPairMemberships({ userId }: ListPairMembershipsInput): Promise<PairMembershipRecord[]> {
    return this.listMemberships.filter((membership) => membership.userId === userId).map((membership) => ({ ...membership }));
  }

  async listWalkSessions({ userId }: ListWalkSessionsInput): Promise<ListWalkSessionsOutput> {
    return (this.mapWalkSessionsByUserId.get(userId) ?? []).map((walk) => ({ ...walk }));
  }

  async listWalkingDistances({ userId }: ListWalkingDistancesInput): Promise<WalkingDistanceRecord[]> {
    return (this.mapWalkingDistancesByUserId.get(userId) ?? []).map((distance) => ({ ...distance }));
  }

  async saveWeeklyResult({ weeklyResult }: SaveWeeklyResultInput): Promise<WeeklyResultRecord> {
    this.listSavedResults.push({ ...weeklyResult });
    return { ...weeklyResult };
  }

  async savePairMembership({ membership }: SavePairMembershipInput): Promise<PairMembershipRecord> {
    this.listMemberships.push({ ...membership });
    return { ...membership };
  }

  async endPairMembership({ userId, endedAt, endReason }: EndPairMembershipInput): Promise<void> {
    for (const membership of this.listMemberships) {
      if (membership.userId !== userId || membership.endedAt !== null) continue;
      membership.endedAt = endedAt;
      membership.endReason = endReason;
    }
  }
}
