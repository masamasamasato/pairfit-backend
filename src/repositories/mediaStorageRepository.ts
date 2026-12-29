// S3 署名付きアップロードURL と CloudFront 閲覧URL を生成するインターフェース。
import type { BuildMediaUrlInput, BuildMediaUrlOutput } from "./models";

export interface MediaStorageRepository {
  buildViewUrl(input: BuildMediaUrlInput): BuildMediaUrlOutput;
}
