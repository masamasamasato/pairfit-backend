// 旅チャレンジ一覧取得などが使うデータアクセスのインターフェース。
import type {
  FindPartnerInput,
  FindPartnerOutput,
  FindUserInput,
  FindUserOutput,
  ListTravelStatesByScopeInput,
  ListTravelStatesByScopeOutput,
} from "./models";

export interface TravelChallengeRepository {
  findUser(input: FindUserInput): Promise<FindUserOutput>;
  findPartner(input: FindPartnerInput): Promise<FindPartnerOutput>;
  listTravelStatesByScope(input: ListTravelStatesByScopeInput): Promise<ListTravelStatesByScopeOutput>;
}
