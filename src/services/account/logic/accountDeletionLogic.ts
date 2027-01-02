import {
  DELETION_RECEIPT_RETENTION_DAYS,
  DELETION_SECRET_MAX_LENGTH,
  DELETION_SECRET_MIN_LENGTH,
  DELETION_SECRET_PATTERN,
  DELETION_START_WAIT_SEC,
  DELETION_UPLOAD_WAIT_SEC,
  MILLISECONDS_PER_DAY,
  MILLISECONDS_PER_SEC,
} from "../../../constants";
import type {
  IsDeletionWaitElapsedInput,
  IsDeletionWaitElapsedOutput,
  IsReceiptExpiredInput,
  IsReceiptExpiredOutput,
  IsValidDeletionSecretInput,
  IsValidDeletionSecretOutput,
} from "./models";

export function isValidDeletionSecret({ value }: IsValidDeletionSecretInput): IsValidDeletionSecretOutput {
  if (typeof value !== "string") return false;
  if (value.length < DELETION_SECRET_MIN_LENGTH || value.length > DELETION_SECRET_MAX_LENGTH) return false;
  return DELETION_SECRET_PATTERN.test(value);
}

export function isDeletionWaitElapsed({
  startedAt,
  lastUploadExpiresAt,
  now,
}: IsDeletionWaitElapsedInput): IsDeletionWaitElapsedOutput {
  if (startedAt == null) return false;
  const nowMs = Date.parse(now);
  const startReadyMs = Date.parse(startedAt) + DELETION_START_WAIT_SEC * MILLISECONDS_PER_SEC;
  const uploadReadyMs = lastUploadExpiresAt == null
    ? startReadyMs
    : Date.parse(lastUploadExpiresAt) + DELETION_UPLOAD_WAIT_SEC * MILLISECONDS_PER_SEC;
  return nowMs >= Math.max(startReadyMs, uploadReadyMs);
}

export function isReceiptExpired({ completedAt, now }: IsReceiptExpiredInput): IsReceiptExpiredOutput {
  if (completedAt == null) return false;
  const expiresMs = Date.parse(completedAt) + DELETION_RECEIPT_RETENTION_DAYS * MILLISECONDS_PER_DAY;
  return Date.parse(now) > expiresMs;
}
