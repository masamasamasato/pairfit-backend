// スポット一覧取得などが使うデータアクセスのインターフェース。
import type {
  FindUserInput,
  FindUserOutput,
  ListSpotsByScopeInput,
  ListSpotsByScopeOutput,
  SaveSpotInput,
  SaveSpotOutput,
} from "./models";

export interface SpotRepository {
  findUser(input: FindUserInput): Promise<FindUserOutput>;
  listSpotsByScope(input: ListSpotsByScopeInput): Promise<ListSpotsByScopeOutput>;
  saveSpot(input: SaveSpotInput): Promise<SaveSpotOutput>;
}
