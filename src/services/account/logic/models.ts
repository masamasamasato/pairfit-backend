export interface IsValidDeletionSecretInput {
  value: unknown;
}
export type IsValidDeletionSecretOutput = boolean;

export interface IsDeletionWaitElapsedInput {
  startedAt: string | null;
  lastUploadExpiresAt: string | null;
  now: string;
}
export type IsDeletionWaitElapsedOutput = boolean;

export interface IsReceiptExpiredInput {
  completedAt: string | null;
  now: string;
}
export type IsReceiptExpiredOutput = boolean;
