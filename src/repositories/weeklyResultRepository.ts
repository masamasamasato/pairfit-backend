// 週の勝敗確定バッチが使うデータアクセス。
import type {
  ListWalkSessionsInput,
  ListWalkSessionsOutput,
  PairMembershipRecord,
  UserRecord,
  WalkingDistanceRecord,
  WeeklyResultRecord,
} from "./models";

export interface ListUsersOutput {
  listUsers: UserRecord[];
}

export interface ListPairMembershipsInput {
  userId: string;
}

export interface ListWalkingDistancesInput {
  userId: string;
}

export interface SaveWeeklyResultInput {
  weeklyResult: WeeklyResultRecord;
}

export interface SavePairMembershipInput {
  membership: PairMembershipRecord;
}

export interface EndPairMembershipInput {
  userId: string;
  endedAt: string;
  endReason: "unpaired" | "partner_deleted";
}

export interface WeeklyResultRepository {
  listUsers(): Promise<ListUsersOutput>;
  listPairMemberships(input: ListPairMembershipsInput): Promise<PairMembershipRecord[]>;
  listWalkSessions(input: ListWalkSessionsInput): Promise<ListWalkSessionsOutput>;
  listWalkingDistances(input: ListWalkingDistancesInput): Promise<WalkingDistanceRecord[]>;
  saveWeeklyResult(input: SaveWeeklyResultInput): Promise<WeeklyResultRecord>;
  savePairMembership(input: SavePairMembershipInput): Promise<PairMembershipRecord>;
  endPairMembership(input: EndPairMembershipInput): Promise<void>;
}
