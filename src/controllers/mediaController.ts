import type { MediaService } from "../services/media/mediaService";
import {
  toCreatePresignedUploadControllerOutput,
  toCreatePresignedUploadServiceInput,
  toErrorResponse,
  type CreatePresignedUploadControllerInput,
  type CreatePresignedUploadControllerOutput,
} from "./models";

export class MediaController {
  constructor(private readonly service: MediaService) {}

  async createPresignedUpload(
    event: CreatePresignedUploadControllerInput,
  ): Promise<CreatePresignedUploadControllerOutput> {
    try {
      const upload = await this.service.createPresignedUpload(toCreatePresignedUploadServiceInput(event));
      return toCreatePresignedUploadControllerOutput(upload);
    } catch (error) {
      return toErrorResponse({ error });
    }
  }
}
