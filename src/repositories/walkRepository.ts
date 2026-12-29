// 散歩記録一覧取得などが使うデータアクセスのインターフェース。
import type {
  FindUserInput,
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
}
