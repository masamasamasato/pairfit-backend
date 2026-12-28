// ホーム集計（GET /v1/home/summary）が使うデータアクセスのインターフェース。
// DynamoDB 実装に差し替えても、Service（Flow）側のコードは変えずに済むようにする。
// テストではモック実装を注入する。
import type {
  FindDisplayedTravelChallengeInput, FindDisplayedTravelChallengeOutput,
  FindPartnerInput, FindPartnerOutput,
  FindUserInput, FindUserOutput,
  ListWalkSessionsInput, ListWalkSessionsOutput,
  ListWeightLogsInput, ListWeightLogsOutput,
} from "./models";

export interface HomeRepository {
  findUser(input: FindUserInput): Promise<FindUserOutput>;
  /** ペア相手。未連携なら null */
  findPartner(input: FindPartnerInput): Promise<FindPartnerOutput>;
  /** 日付の古い順の体重記録 */
  listWeightLogs(input: ListWeightLogsInput): Promise<ListWeightLogsOutput>;
  listWalkSessions(input: ListWalkSessionsInput): Promise<ListWalkSessionsOutput>;
  /** ホームのミニマップに表示中の旅チャレンジ。なければ null */
  findDisplayedTravelChallenge(
    input: FindDisplayedTravelChallengeInput,
  ): Promise<FindDisplayedTravelChallengeOutput>;
}
