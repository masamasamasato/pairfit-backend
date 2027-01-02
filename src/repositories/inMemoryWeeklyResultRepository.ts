// DynamoDB 導入前のインメモリ実装。
import type { WeeklyResultRepository } from "./weeklyResultRepository";
import type {
  ClosePairMembershipInput,
  ClosePairMembershipOutput,
  DeleteWeeklyResultsByUserInput,
  DeleteWeeklyResultsByUserOutput,
  FindWeeklyResultInput,
  FindWeeklyResultOutput,
  ListPairMembershipsInput,
  ListPairMembershipsOutput,
  PairMembershipRecord,
  SavePairMembershipInput,
  SavePairMembershipOutput,
  SaveWeeklyResultInput,
  SaveWeeklyResultOutput,
  WeeklyResultRecord,
} from "./models";

export interface InMemoryWeeklyResultSeed {
  listResults?: WeeklyResultRecord[];
  listMemberships?: PairMembershipRecord[];
}

export class InMemoryWeeklyResultRepository implements WeeklyResultRepository {
  private readonly listResults: WeeklyResultRecord[] = [];
  private readonly memberships: PairMembershipRecord[] = [];

  constructor(seed: InMemoryWeeklyResultSeed = {}) {
    for (const result of seed.listResults ?? []) this.listResults.push(cloneResult(result));
    for (const membership of seed.listMemberships ?? []) this.memberships.push({ ...membership });
  }

  async findResult({ userId, weekStartDate }: FindWeeklyResultInput): Promise<FindWeeklyResultOutput> {
    const found = this.listResults.find((item) => item.userId === userId && item.weekStartDate === weekStartDate);
    return found ? cloneResult(found) : null;
  }

  async saveResult({ result }: SaveWeeklyResultInput): Promise<SaveWeeklyResultOutput> {
    const index = this.listResults.findIndex((item) => item.userId === result.userId && item.weekStartDate === result.weekStartDate);
    const saved = cloneResult(result);
    if (index >= 0) this.listResults[index] = saved;
    else this.listResults.push(saved);
    return cloneResult(saved);
  }

  async deleteResultsByUser({ userId }: DeleteWeeklyResultsByUserInput): Promise<DeleteWeeklyResultsByUserOutput> {
    for (let index = this.listResults.length - 1; index >= 0; index -= 1) {
      const result = this.listResults[index]!;
      if (result.userId === userId || result.partnerUserId === userId) this.listResults.splice(index, 1);
    }
  }

  async listMemberships({ userId }: ListPairMembershipsInput): Promise<ListPairMembershipsOutput> {
    return this.memberships
      .filter((item) => item.userAId === userId || item.userBId === userId)
      .map((item) => ({ ...item }));
  }

  async saveMembership({ membership }: SavePairMembershipInput): Promise<SavePairMembershipOutput> {
    this.memberships.push({ ...membership });
    return { ...membership };
  }

  async closeMembership({ userId, unpairedAt }: ClosePairMembershipInput): Promise<ClosePairMembershipOutput> {
    for (const membership of this.memberships) {
      if ((membership.userAId === userId || membership.userBId === userId) && membership.unpairedAt == null) {
        membership.unpairedAt = unpairedAt;
      }
    }
  }
}

function cloneResult(result: WeeklyResultRecord): WeeklyResultRecord {
  return { ...result, listDistanceSeries: result.listDistanceSeries.map((point) => ({ ...point })) };
}

export const sharedWeeklyResultRepository = new InMemoryWeeklyResultRepository();
