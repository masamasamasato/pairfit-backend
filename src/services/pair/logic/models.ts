import type { PairRecord } from "../../../repositories/models";

export interface IsInviteActiveInput {
  pair: PairRecord;
  nowMs: number;
}
export type IsInviteActiveOutput = boolean;

export interface IsValidInviteCodeInput {
  inviteCode: unknown;
}
export type IsValidInviteCodeOutput = boolean;

export interface GenerateInviteCodeInput {
  randomByteProvider?: (length: number) => Uint8Array;
}
export type GenerateInviteCodeOutput = string;

export interface CalcInviteExpiresAtInput {
  nowMs: number;
}
export type CalcInviteExpiresAtOutput = string;
