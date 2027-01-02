// アカウント削除ジョブと、削除後の拒否判定が使うデータアクセス。
import type {
  FindAccountDeletionByReceiptInput,
  FindAccountDeletionByReceiptOutput,
  FindAccountDeletionByRequestKeyInput,
  FindAccountDeletionByRequestKeyOutput,
  FindAccountDeletionByUserInput,
  FindAccountDeletionByUserOutput,
  FindDeletedAccountInput,
  FindDeletedAccountOutput,
  IsPhotoKeyBlockedInput,
  IsPhotoKeyBlockedOutput,
  SaveAccountDeletionInput,
  SaveAccountDeletionOutput,
  SaveDeletedAccountInput,
  SaveDeletedAccountOutput,
  SavePhotoKeyBlockInput,
  SavePhotoKeyBlockOutput,
  SavePhotoKeyOwnerInput,
  SavePhotoKeyOwnerOutput,
  FindPhotoKeyOwnerInput,
  FindPhotoKeyOwnerOutput,
  ListPhotoKeysByUserInput,
  ListPhotoKeysByUserOutput,
} from "./models";

export interface AccountDeletionRepository {
  findJobByUser(input: FindAccountDeletionByUserInput): Promise<FindAccountDeletionByUserOutput>;
  findJobByRequestKey(input: FindAccountDeletionByRequestKeyInput): Promise<FindAccountDeletionByRequestKeyOutput>;
  findJobByReceipt(input: FindAccountDeletionByReceiptInput): Promise<FindAccountDeletionByReceiptOutput>;
  saveJob(input: SaveAccountDeletionInput): Promise<SaveAccountDeletionOutput>;
  findDeletedAccount(input: FindDeletedAccountInput): Promise<FindDeletedAccountOutput>;
  saveDeletedAccount(input: SaveDeletedAccountInput): Promise<SaveDeletedAccountOutput>;
  isPhotoKeyBlocked(input: IsPhotoKeyBlockedInput): Promise<IsPhotoKeyBlockedOutput>;
  isPhotoKeyDeletionInProgress(input: IsPhotoKeyBlockedInput): Promise<IsPhotoKeyBlockedOutput>;
  savePhotoKeyBlock(input: SavePhotoKeyBlockInput): Promise<SavePhotoKeyBlockOutput>;
  savePhotoKeyOwner(input: SavePhotoKeyOwnerInput): Promise<SavePhotoKeyOwnerOutput>;
  findPhotoKeyOwner(input: FindPhotoKeyOwnerInput): Promise<FindPhotoKeyOwnerOutput>;
  listPhotoKeysByUser(input: ListPhotoKeysByUserInput): Promise<ListPhotoKeysByUserOutput>;
}
