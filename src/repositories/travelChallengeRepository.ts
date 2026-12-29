// 旅チャレンジ一覧取得などが使うデータアクセスのインターフェース。
import type {
  FindPartnerInput,
  FindPartnerOutput,
  FindUserInput,
  FindUserOutput,
  ListTravelStatesByScopeInput,
  ListTravelStatesByScopeOutput,
  SaveTravelStatesByScopeInput,
  SaveTravelStatesByScopeOutput,
} from "./models";

export interface TravelChallengeRepository {
  findUser(input: FindUserInput): Promise<FindUserOutput>;
  findPartner(input: FindPartnerInput): Promise<FindPartnerOutput>;
  listTravelStatesByScope(input: ListTravelStatesByScopeInput): Promise<ListTravelStatesByScopeOutput>;
  saveTravelStatesByScope(input: SaveTravelStatesByScopeInput): Promise<SaveTravelStatesByScopeOutput>;
}
