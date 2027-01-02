// プロフィール取得・更新・記録リセットが使うデータアクセスのインターフェース。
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
  ResetTravelChallengesInput,
  ResetTravelChallengesOutput,
  SaveUserInput,
  SaveUserOutput,
  SaveWeightLogInput,
  SaveWeightLogOutput,
  DeleteUserInput,
  DeleteUserOutput,
} from "./models";

export interface MeRepository {
  findUser(input: FindUserInput): Promise<FindUserOutput>;
  findPairByUser(input: FindPairByUserInput): Promise<FindPairByUserOutput>;
  listWeightLogs(input: ListWeightLogsInput): Promise<ListWeightLogsOutput>;
  saveUser(input: SaveUserInput): Promise<SaveUserOutput>;
  saveWeightLog(input: SaveWeightLogInput): Promise<SaveWeightLogOutput>;
  deleteAllWeightLogs(input: DeleteAllWeightLogsInput): Promise<DeleteAllWeightLogsOutput>;
  deleteAllWalkSessions(input: DeleteAllWalkSessionsInput): Promise<DeleteAllWalkSessionsOutput>;
  resetTravelChallenges(input: ResetTravelChallengesInput): Promise<ResetTravelChallengesOutput>;
  deleteUser(input: DeleteUserInput): Promise<DeleteUserOutput>;
}
