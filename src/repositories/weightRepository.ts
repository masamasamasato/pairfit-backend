// 体重記録一覧取得などが使うデータアクセスのインターフェース。
import type {
  FindUserInput,
  FindUserOutput,
  ListWeightLogsInput,
  ListWeightLogsOutput,
} from "./models";

export interface WeightRepository {
  findUser(input: FindUserInput): Promise<FindUserOutput>;
  listWeightLogs(input: ListWeightLogsInput): Promise<ListWeightLogsOutput>;
}
