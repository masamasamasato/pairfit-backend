// スポット一覧取得などが使うデータアクセスのインターフェース。
import type {
  DeleteSpotByScopeInput,
  DeleteSpotByScopeOutput,
  FindSpotByScopeInput,
  FindSpotByScopeOutput,
  FindUserInput,
  FindUserOutput,
  ListSpotsByScopeInput,
  ListSpotsByScopeOutput,
  SaveSpotInput,
  SaveSpotOutput,
  UpdateSpotByScopeInput,
  UpdateSpotByScopeOutput,
  UpdateUserPairIdInput,
  UpdateUserPairIdOutput,
  MoveSpotsToScopeInput,
  MoveSpotsToScopeOutput,
} from "./models";

export interface SpotRepository {
  findUser(input: FindUserInput): Promise<FindUserOutput>;
  listSpotsByScope(input: ListSpotsByScopeInput): Promise<ListSpotsByScopeOutput>;
  findSpotByScope(input: FindSpotByScopeInput): Promise<FindSpotByScopeOutput>;
  saveSpot(input: SaveSpotInput): Promise<SaveSpotOutput>;
  updateSpotByScope(input: UpdateSpotByScopeInput): Promise<UpdateSpotByScopeOutput>;

  deleteSpotByScope(input: DeleteSpotByScopeInput): Promise<DeleteSpotByScopeOutput>;
  updateUserPairId(input: UpdateUserPairIdInput): Promise<UpdateUserPairIdOutput>;
  moveSpotsToScope(input: MoveSpotsToScopeInput): Promise<MoveSpotsToScopeOutput>;
}
