import { ServiceError } from "../../../errors/errorDefinitions";
import type { AccountDeletionRepository } from "../../../repositories/accountDeletionRepository";
import { sharedAccountDeletionRepository } from "../../../repositories/inMemoryAccountDeletionRepository";
import type { WalkRepository } from "../../../repositories/walkRepository";
import { assertAccountWritable } from "../../account/accountAccess";
import type { DeleteWalkFlowInput, DeleteWalkFlowOutput } from "../models";

export async function runDeleteWalkFlow(
  input: DeleteWalkFlowInput,
  repository: WalkRepository,
  deletionRepository: AccountDeletionRepository = sharedAccountDeletionRepository,
): Promise<DeleteWalkFlowOutput> {
  // 1. 認証済みのユーザーIDと散歩IDを検証する
  if (typeof input.userId !== "string" || input.userId.length === 0) {
    throw new ServiceError("UNAUTHORIZED");
  }
  await assertAccountWritable(input.userId, deletionRepository, new Date().toISOString());
  if (typeof input.walkId !== "string" || input.walkId.trim().length === 0) {
    throw new ServiceError("INVALID_REQUEST");
  }
  const userId = input.userId;
  const walkId = input.walkId.trim();

  // 2. 本人のスコープを先に確定する
  const user = await repository.findUser({ userId });
  const scopeId = user?.pairId ?? userId;

  // 3. 本人の散歩記録の削除と旅チャレンジ累計距離の減算を同一操作で実行する（未存在・他ユーザーは 404）
  const deletedWalk = await repository.deleteWalkSession({ userId, scopeId, walkId });
  if (!deletedWalk) {
    throw new ServiceError("WALK_NOT_FOUND");
  }
}
