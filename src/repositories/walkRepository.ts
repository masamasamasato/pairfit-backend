// 散歩記録一覧取得などが使うデータアクセスのインターフェース。
import type {
  AddWalkDistanceToTravelInput,
  DeleteWalkSessionInput,
  DeleteWalkSessionOutput,
  AddWalkDistanceToTravelOutput,
  FindUserInput,
  LinkSpotsToWalkInput,
  LinkSpotsToWalkOutput,
  SaveWalkSessionInput,
  SaveWalkSessionOutput,
  FindUserOutput,
  FindWalkSessionInput,
  FindWalkSessionOutput,
  ListSpotsByScopeInput,
  ListSpotsByScopeOutput,
  ListWalkSessionsInput,
  ListWalkSessionsOutput,
} from "./models";

export interface WalkRepository {
  findUser(input: FindUserInput): Promise<FindUserOutput>;
  listWalkSessions(input: ListWalkSessionsInput): Promise<ListWalkSessionsOutput>;
  findWalkSession(input: FindWalkSessionInput): Promise<FindWalkSessionOutput>;
  listSpotsByScope(input: ListSpotsByScopeInput): Promise<ListSpotsByScopeOutput>;
  saveWalkSession(input: SaveWalkSessionInput): Promise<SaveWalkSessionOutput>;
  linkSpotsToWalk(input: LinkSpotsToWalkInput): Promise<LinkSpotsToWalkOutput>;
  addWalkDistanceToTravel(input: AddWalkDistanceToTravelInput): Promise<AddWalkDistanceToTravelOutput>;
  deleteWalkSession(input: DeleteWalkSessionInput): Promise<DeleteWalkSessionOutput>;
}
