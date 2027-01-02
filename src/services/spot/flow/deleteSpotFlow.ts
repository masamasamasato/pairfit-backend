import { ServiceError } from "../../../errors/errorDefinitions";
import type { AccountDeletionRepository } from "../../../repositories/accountDeletionRepository";
import { sharedAccountDeletionRepository } from "../../../repositories/inMemoryAccountDeletionRepository";
import type { SpotRepository } from "../../../repositories/spotRepository";
import { assertAccountWritable } from "../../account/accountAccess";
import type { DeleteSpotFlowInput, DeleteSpotFlowOutput } from "../models";

export async function runDeleteSpotFlow(
  input: DeleteSpotFlowInput,
  repository: SpotRepository,
  deletionRepository: AccountDeletionRepository = sharedAccountDeletionRepository,
): Promise<DeleteSpotFlowOutput> {
  // 1. 認証済みのユーザーIDとスポットIDを検証する
  if (typeof input.userId !== "string" || input.userId.length === 0) {
    throw new ServiceError("UNAUTHORIZED");
  }
  await assertAccountWritable(input.userId, deletionRepository, new Date().toISOString());
  if (typeof input.spotId !== "string" || input.spotId.trim().length === 0) {
    throw new ServiceError("INVALID_REQUEST");
  }
  const userId = input.userId;
  const spotId = input.spotId.trim();

  // 2. 本人のペア範囲から対象スポットを削除する（他ペアや未存在は 404）
  const user = await repository.findUser({ userId });
  const scopeId = user?.pairId ?? userId;
  const deleted = await repository.deleteSpotByScope({ scopeId, spotId });
  if (!deleted) {
    throw new ServiceError("SPOT_NOT_FOUND");
  }
}
