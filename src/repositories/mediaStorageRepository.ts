// S3 署名付きアップロードURL と CloudFront 閲覧URL を生成するインターフェース。
import type { BuildMediaUrlInput, BuildMediaUrlOutput, CreatePresignedUploadUrlInput, CreatePresignedUploadUrlOutput } from "./models";

export interface MediaStorageRepository {
  buildViewUrl(input: BuildMediaUrlInput): BuildMediaUrlOutput;
  createPresignedUploadUrl(input: CreatePresignedUploadUrlInput): Promise<CreatePresignedUploadUrlOutput>;
}
