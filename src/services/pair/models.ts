import type { ColorCode, Gender, PairStatus, UserRecord } from "../../repositories/models";
import type { WithoutPrivateBodyData } from "../home/models";

/** パートナー向けの公開プロフィール。生体重・BMI・身長は含めない */
export interface PartnerProfileOutput extends WithoutPrivateBodyData {
  userId: string;
  name: string;
  gender?: Gender;
  colorCode?: ColorCode;
  area?: string | null;
  bodyStage: number;
}

export interface GetPairInput {
  userId: unknown;
}

export interface GetPairOutput {
  pairStatus: PairStatus;
  pairId: string | null;
  createdAt: string | null;
  partner: PartnerProfileOutput | null;
}
export type GetPairFlowInput = GetPairInput;
export type GetPairFlowOutput = GetPairOutput;

export interface DeletePairInput {
  userId: unknown;
}
export interface DeletePairOutput {
  pairStatus: "none";
}
export type DeletePairFlowInput = DeletePairInput & { now: Date };
export type DeletePairFlowOutput = DeletePairOutput;

export interface CreatePairInviteInput {
  userId: unknown;
}
export interface CreatePairInviteOutput {
  inviteCode: string;
  pairId: string;
  expiresAt: string;
}
export interface CreatePairInviteFlowInput extends CreatePairInviteInput {
  now: Date;
  inviteCodeFactory: () => string;
  pairIdFactory: () => string;
}
export type CreatePairInviteFlowOutput = CreatePairInviteOutput;

export interface JoinPairInput {
  userId: unknown;
  isValidBody: boolean;
  inviteCode?: unknown;
}
export type JoinPairOutput = GetPairOutput;
export interface JoinPairFlowInput extends JoinPairInput {
  now: Date;
}
export type JoinPairFlowOutput = JoinPairOutput;

export interface ToPartnerProfileOutputInput {
  partner: UserRecord;
  bodyStage: number;
}

export function toPartnerProfileOutput({ partner, bodyStage }: ToPartnerProfileOutputInput): PartnerProfileOutput {
  const output: PartnerProfileOutput = {
    userId: partner.userId,
    name: partner.name ?? "",
    bodyStage,
  };
  if (partner.gender !== undefined) output.gender = partner.gender;
  if (partner.colorCode !== undefined) output.colorCode = partner.colorCode;
  if (partner.area !== undefined) output.area = partner.area;
  return output;
}

export function toGetPairFlowOutput(input: GetPairFlowOutput): GetPairFlowOutput {
  return input;
}

export function toJoinPairFlowOutput(input: JoinPairFlowOutput): JoinPairFlowOutput {
  return input;
}

export function toCreatePairInviteFlowOutput(input: CreatePairInviteFlowOutput): CreatePairInviteFlowOutput {
  return input;
}

export function toDeletePairFlowOutput(): DeletePairFlowOutput {
  return { pairStatus: "none" };
}
