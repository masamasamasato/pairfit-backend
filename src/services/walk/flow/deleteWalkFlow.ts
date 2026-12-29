import { ServiceError } from "../../../errors/errorDefinitions";
import type { WalkRepository } from "../../../repositories/walkRepository";
import type { DeleteWalkFlowInput, DeleteWalkFlowOutput } from "../models";

export async function runDeleteWalkFlow(
  input: DeleteWalkFlowInput,
  repository: WalkRepository,
): Promise<DeleteWalkFlowOutput> {
  // 1. 認証済みのユーザーIDと散歩IDを検証する
  if (typeof input.userId !== "string" || input.userId.length === 0) {
    throw new ServiceError("UNAUTHORIZED");
  }
  if (typeof input.walkId !== "string" || input.walkId.trim().length === 0) {
    throw new ServiceError("INVALID_REQUEST");
  }
  const userId = input.userId;
  const walkId = input.walkId.trim();

  // 2. 本人の散歩記録を削除する（他ユーザーの記録や未存在は 404）
  const [user, deletedWalk] = await Promise.all([
    repository.findUser({ userId }),
    repository.deleteWalkSession({ userId, walkId }),
  ]);
  if (!deletedWalk) {
    throw new ServiceError("WALK_NOT_FOUND");
  }

  // 3. 旅チャレンジの累計距離から削除した散歩の距離を差し引く
  const scopeId = user?.pairId ?? userId;
  await repository.addWalkDistanceToTravel({
    scopeId,
    userId,
    deltaDistanceM: -deletedWalk.distanceM,
  });
}
