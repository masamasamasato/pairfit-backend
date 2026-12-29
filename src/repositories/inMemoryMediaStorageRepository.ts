// CloudFront / S3 署名実装導入前のインメモリ実装。テストでも差し替え可能。
import { DEFAULT_MEDIA_BASE_URL, DEFAULT_UPLOAD_BASE_URL } from "../constants";
import type { MediaStorageRepository } from "./mediaStorageRepository";
import type {
  BuildMediaUrlInput,
  BuildMediaUrlOutput,
  CreatePresignedUploadUrlInput,
  CreatePresignedUploadUrlOutput,
} from "./models";

export class InMemoryMediaStorageRepository implements MediaStorageRepository {
  constructor(
    private readonly mediaBaseUrl: string = DEFAULT_MEDIA_BASE_URL,
    private readonly uploadBaseUrl: string = DEFAULT_UPLOAD_BASE_URL,
  ) {}

  buildViewUrl({ s3Key }: BuildMediaUrlInput): BuildMediaUrlOutput {
    const cleanKey = s3Key.replace(/^\/+/, "");
    const encodedKey = cleanKey.split("/").map((segment) => encodeURIComponent(segment)).join("/");
    return `${this.mediaBaseUrl}/${encodedKey}`;
  }

  async createPresignedUploadUrl({
    s3Key,
    contentType,
    expiresInSec,
  }: CreatePresignedUploadUrlInput): Promise<CreatePresignedUploadUrlOutput> {
    const cleanKey = s3Key.replace(/^\/+/, "");
    const params = new URLSearchParams({
      "X-Amz-Expires": String(expiresInSec),
      "Content-Type": contentType,
    });
    return `${this.uploadBaseUrl}/${cleanKey}?${params.toString()}`;
  }
}
