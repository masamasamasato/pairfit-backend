import { randomBytes } from "node:crypto";
import {
  INVITE_CODE_CHARSET,
  INVITE_CODE_LENGTH,
  INVITE_CODE_PATTERN,
  INVITE_CODE_PREFIX,
  INVITE_EXPIRES_DAYS,
  MILLISECONDS_PER_DAY,
} from "../../../constants";
import type {
  CalcInviteExpiresAtInput,
  CalcInviteExpiresAtOutput,
  GenerateInviteCodeInput,
  GenerateInviteCodeOutput,
  IsInviteActiveInput,
  IsInviteActiveOutput,
  IsValidInviteCodeInput,
  IsValidInviteCodeOutput,
} from "./models";

/** 招待コードが未使用かつ有効期限内であるかを判定する */
export function isInviteActive({ pair, nowMs }: IsInviteActiveInput): IsInviteActiveOutput {
  if (pair.userBId !== null) return false;
  if (!pair.inviteCode || !pair.expiresAt) return false;
  const expiresMs = Date.parse(pair.expiresAt);
  if (Number.isNaN(expiresMs)) return false;
  return expiresMs > nowMs;
}

/** 招待コードの形式が正しいかを判定する */
export function isValidInviteCode({ inviteCode }: IsValidInviteCodeInput): IsValidInviteCodeOutput {
  if (typeof inviteCode !== "string") return false;
  return INVITE_CODE_PATTERN.test(inviteCode.trim());
}

/** PF-XXXXXX 形式の招待コードを生成する */
export function generateInviteCode({ randomByteProvider }: GenerateInviteCodeInput = {}): GenerateInviteCodeOutput {
  const bytes = randomByteProvider ? randomByteProvider(INVITE_CODE_LENGTH) : randomBytes(INVITE_CODE_LENGTH);
  let code = INVITE_CODE_PREFIX;
  for (let index = 0; index < INVITE_CODE_LENGTH; index += 1) {
    const byte = bytes[index] ?? 0;
    code += INVITE_CODE_CHARSET[byte % INVITE_CODE_CHARSET.length];
  }
  return code;
}

/** 現在時刻から招待コードの有効期限（ISO 8601）を計算する */
export function calcInviteExpiresAt({ nowMs }: CalcInviteExpiresAtInput): CalcInviteExpiresAtOutput {
  return new Date(nowMs + INVITE_EXPIRES_DAYS * MILLISECONDS_PER_DAY).toISOString();
}
