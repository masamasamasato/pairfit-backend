// 体重記録一覧取得などが使うデータアクセスのインターフェース。
import type {
  DeleteWeightLogInput,
  DeleteWeightLogOutput,
  FindUserInput,
  FindUserOutput,
  ListWeightLogsInput,
  ListWeightLogsOutput,
  SaveWeightLogInput,
  SaveWeightLogOutput,
} from "./models";

export interface WeightRepository {
  findUser(input: FindUserInput): Promise<FindUserOutput>;
  listWeightLogs(input: ListWeightLogsInput): Promise<ListWeightLogsOutput>;
  saveWeightLog(input: SaveWeightLogInput): Promise<SaveWeightLogOutput>;
  deleteWeightLog(input: DeleteWeightLogInput): Promise<DeleteWeightLogOutput>;
}
