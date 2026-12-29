// 散歩記録一覧取得などが使うデータアクセスのインターフェース。
import type {
  AddWalkDistanceToTravelInput,
  AddWalkDistanceToTravelOutput,
  FindUserInput,
  LinkSpotsToWalkInput,
  LinkSpotsToWalkOutput,
  SaveWalkSessionInput,
  SaveWalkSessionOutput,
  FindUserOutput,
  ListSpotsByScopeInput,
  ListSpotsByScopeOutput,
  ListWalkSessionsInput,
  ListWalkSessionsOutput,
} from "./models";

export interface WalkRepository {
  findUser(input: FindUserInput): Promise<FindUserOutput>;
  listWalkSessions(input: ListWalkSessionsInput): Promise<ListWalkSessionsOutput>;
  listSpotsByScope(input: ListSpotsByScopeInput): Promise<ListSpotsByScopeOutput>;
  saveWalkSession(input: SaveWalkSessionInput): Promise<SaveWalkSessionOutput>;
  linkSpotsToWalk(input: LinkSpotsToWalkInput): Promise<LinkSpotsToWalkOutput>;
  addWalkDistanceToTravel(input: AddWalkDistanceToTravelInput): Promise<AddWalkDistanceToTravelOutput>;
}
