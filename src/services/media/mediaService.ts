import { randomUUID } from "node:crypto";
import { MEDIA_FILE_ID_LENGTH } from "../../constants";
import type { MediaStorageRepository } from "../../repositories/mediaStorageRepository";
import type { AccountDeletionRepository } from "../../repositories/accountDeletionRepository";
import { sharedAccountDeletionRepository } from "../../repositories/inMemoryAccountDeletionRepository";
import type { SpotRepository } from "../../repositories/spotRepository";
import { runCreatePresignedUploadFlow } from "./flow/createPresignedUploadFlow";
import type { CreatePresignedUploadInput, CreatePresignedUploadOutput } from "./models";

export class MediaService {
  constructor(
    private readonly spotRepository: SpotRepository,
    private readonly mediaStorage: MediaStorageRepository,
    private readonly fileIdFactory: () => string = () => randomUUID().replace(/-/g, "").slice(0, MEDIA_FILE_ID_LENGTH),
    private readonly deletionRepository: AccountDeletionRepository = sharedAccountDeletionRepository,
  ) {}

  async createPresignedUpload(input: CreatePresignedUploadInput): Promise<CreatePresignedUploadOutput> {
    return runCreatePresignedUploadFlow(
      { ...input, fileIdFactory: this.fileIdFactory },
      this.spotRepository,
      this.mediaStorage,
      this.deletionRepository,
    );
  }
}
