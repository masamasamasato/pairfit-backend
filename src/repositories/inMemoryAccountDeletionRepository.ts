// DynamoDB 導入前のインメモリ実装。起動確認や単体テストに使う。
import type { AccountDeletionRepository } from "./accountDeletionRepository";
import type {
  AccountDeletionJobRecord,
  DeletedAccountRecord,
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
} from "./models";

export interface InMemoryAccountDeletionSeed {
  listJobs?: AccountDeletionJobRecord[];
  listDeletedAccounts?: DeletedAccountRecord[];
  listBlockedPhotoKeys?: string[];
}

export class InMemoryAccountDeletionRepository implements AccountDeletionRepository {
  private readonly mapJobById = new Map<string, AccountDeletionJobRecord>();
  private readonly mapDeletedByUserId = new Map<string, DeletedAccountRecord>();
  private readonly setBlockedPhotoKeys = new Set<string>();

  constructor(seed: InMemoryAccountDeletionSeed = {}) {
    for (const job of seed.listJobs ?? []) {
      this.mapJobById.set(job.deletionId, cloneJob(job));
    }
    for (const account of seed.listDeletedAccounts ?? []) {
      this.mapDeletedByUserId.set(account.userId, { ...account });
    }
    for (const s3Key of seed.listBlockedPhotoKeys ?? []) {
      this.setBlockedPhotoKeys.add(s3Key);
    }
  }

  async findJobByUser({ userId }: FindAccountDeletionByUserInput): Promise<FindAccountDeletionByUserOutput> {
    const job = [...this.mapJobById.values()].find((item) => item.userId === userId);
    return job ? cloneJob(job) : null;
  }

  async findJobByRequestKey({ requestKey }: FindAccountDeletionByRequestKeyInput): Promise<FindAccountDeletionByRequestKeyOutput> {
    const job = [...this.mapJobById.values()].find((item) => item.listRequestKeys.includes(requestKey));
    return job ? cloneJob(job) : null;
  }

  async findJobByReceipt({ deletionReceipt }: FindAccountDeletionByReceiptInput): Promise<FindAccountDeletionByReceiptOutput> {
    const job = [...this.mapJobById.values()].find((item) => item.deletionReceipt === deletionReceipt);
    return job ? cloneJob(job) : null;
  }

  async saveJob({ job }: SaveAccountDeletionInput): Promise<SaveAccountDeletionOutput> {
    const saved = cloneJob(job);
    this.mapJobById.set(saved.deletionId, saved);
    return cloneJob(saved);
  }

  async findDeletedAccount({ userId }: FindDeletedAccountInput): Promise<FindDeletedAccountOutput> {
    const account = this.mapDeletedByUserId.get(userId);
    return account ? { ...account } : null;
  }

  async saveDeletedAccount({ account }: SaveDeletedAccountInput): Promise<SaveDeletedAccountOutput> {
    const saved = { ...account };
    this.mapDeletedByUserId.set(saved.userId, saved);
    return { ...saved };
  }

  async isPhotoKeyBlocked({ s3Key }: IsPhotoKeyBlockedInput): Promise<IsPhotoKeyBlockedOutput> {
    return this.setBlockedPhotoKeys.has(s3Key);
  }

  async isPhotoKeyDeletionInProgress({ s3Key }: IsPhotoKeyBlockedInput): Promise<IsPhotoKeyBlockedOutput> {
    if (!this.setBlockedPhotoKeys.has(s3Key)) return false;
    return [...this.mapJobById.values()].some((job) => job.deletionStarted && job.status !== "completed");
  }

  async savePhotoKeyBlock({ s3Key }: SavePhotoKeyBlockInput): Promise<SavePhotoKeyBlockOutput> {
    this.setBlockedPhotoKeys.add(s3Key);
  }
}

function cloneJob(job: AccountDeletionJobRecord): AccountDeletionJobRecord {
  return { ...job, listRequestKeys: [...job.listRequestKeys] };
}

// Handler 同士で削除状態を共有する。テストは個別のインスタンスを渡す
export const sharedAccountDeletionRepository = new InMemoryAccountDeletionRepository();
