// 週ごとの勝敗と、ペア期間の記録が使うデータアクセス。
import type {
  ClosePairMembershipInput,
  ClosePairMembershipOutput,
  DeleteWeeklyResultsByUserInput,
  DeleteWeeklyResultsByUserOutput,
  FindWeeklyResultInput,
  FindWeeklyResultOutput,
  ListPairMembershipsInput,
  ListPairMembershipsOutput,
  SavePairMembershipInput,
  SavePairMembershipOutput,
  SaveWeeklyResultInput,
  SaveWeeklyResultOutput,
} from "./models";

export interface WeeklyResultRepository {
  findResult(input: FindWeeklyResultInput): Promise<FindWeeklyResultOutput>;
  saveResult(input: SaveWeeklyResultInput): Promise<SaveWeeklyResultOutput>;
  deleteResultsByUser(input: DeleteWeeklyResultsByUserInput): Promise<DeleteWeeklyResultsByUserOutput>;
  listMemberships(input: ListPairMembershipsInput): Promise<ListPairMembershipsOutput>;
  saveMembership(input: SavePairMembershipInput): Promise<SavePairMembershipOutput>;
  closeMembership(input: ClosePairMembershipInput): Promise<ClosePairMembershipOutput>;
}
