import type { AccountDeletionJobRecord, AccountDeletionStatusName } from "../../repositories/models";

export interface DeleteAccountInput {
  userId: unknown;
  authorization: unknown;
  requestKey: unknown;
  appleAuthorizationCode: unknown;
}

export interface DeleteAccountOutput {
  deletionId: string;
  deletionReceipt: string;
  status: AccountDeletionStatusName;
  deletionStarted: boolean;
}

export interface GetAccountDeletionInput {
  userId: unknown;
  authorization: unknown;
  deletionReceipt: unknown;
  hasDeletionReceipt: boolean;
}

export interface GetAccountDeletionOutput {
  deletionId: string;
  status: AccountDeletionStatusName;
  deletionStarted: boolean;
}

export interface DeleteAccountFlowInput extends DeleteAccountInput {
  now: string;
  deletionIdFactory: () => string;
  deletionReceiptFactory: () => string;
}
export type DeleteAccountFlowOutput = DeleteAccountOutput;

export interface GetAccountDeletionFlowInput extends GetAccountDeletionInput {
  now: string;
}
export type GetAccountDeletionFlowOutput = GetAccountDeletionOutput;

export function toDeleteAccountFlowOutput(job: AccountDeletionJobRecord): DeleteAccountFlowOutput {
  return {
    deletionId: job.deletionId,
    deletionReceipt: job.deletionReceipt,
    status: job.status,
    deletionStarted: job.deletionStarted,
  };
}

export function toGetAccountDeletionFlowOutput(job: AccountDeletionJobRecord): GetAccountDeletionFlowOutput {
  return {
    deletionId: job.deletionId,
    status: job.status,
    deletionStarted: job.deletionStarted,
  };
}
