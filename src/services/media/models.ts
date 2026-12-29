export interface CreatePresignedUploadInput {
  userId: unknown;
  isValidBody: boolean;
  mediaType?: unknown;
  contentType?: unknown;
  spotId?: unknown;
}

export interface CreatePresignedUploadOutput {
  uploadUrl: string;
  method: "PUT";
  headers: Record<string, string>;
  s3Key: string;
  expiresInSec: number;
}

export interface CreatePresignedUploadFlowInput extends CreatePresignedUploadInput {
  fileIdFactory: () => string;
}
export type CreatePresignedUploadFlowOutput = CreatePresignedUploadOutput;

export function toCreatePresignedUploadFlowOutput(
  output: CreatePresignedUploadFlowOutput,
): CreatePresignedUploadFlowOutput {
  return output;
}
