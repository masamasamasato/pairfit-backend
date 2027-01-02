// 歩行距離の保存と削除が使うデータアクセス。
import type {
  DeleteAllWalkingDistancesInput,
  DeleteAllWalkingDistancesOutput,
  ListWalkingDistancesInput,
  ListWalkingDistancesOutput,
  SaveWalkingDistanceInput,
  SaveWalkingDistanceOutput,
} from "./models";

export interface WalkingDistanceRepository {
  listWalkingDistances(input: ListWalkingDistancesInput): Promise<ListWalkingDistancesOutput>;
  saveWalkingDistance(input: SaveWalkingDistanceInput): Promise<SaveWalkingDistanceOutput>;
  deleteAllWalkingDistances(input: DeleteAllWalkingDistancesInput): Promise<DeleteAllWalkingDistancesOutput>;
}
