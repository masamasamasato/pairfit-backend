// ペア情報取得・解除・招待コード発行・参加が使うデータアクセスのインターフェース。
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
  SavePairInput,
  SavePairOutput,
  UpdateUserPairIdInput,
  UpdateUserPairIdOutput,
} from "./models";

export interface PairRepository {
  findUser(input: FindUserInput): Promise<FindUserOutput>;
  findPairByUser(input: FindPairByUserInput): Promise<FindPairByUserOutput>;
  findPairByInviteCode(input: FindPairByInviteCodeInput): Promise<FindPairByInviteCodeOutput>;
  listWeightLogs(input: ListWeightLogsInput): Promise<ListWeightLogsOutput>;
  savePair(input: SavePairInput): Promise<SavePairOutput>;
  deletePair(input: DeletePairInput): Promise<DeletePairOutput>;
  updateUserPairId(input: UpdateUserPairIdInput): Promise<UpdateUserPairIdOutput>;
}
