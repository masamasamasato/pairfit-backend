export interface IsAllowedMediaContentTypeInput {
  mediaType: "photo" | "video";
  contentType: string;
}
export type IsAllowedMediaContentTypeOutput = boolean;

export interface BuildUploadS3KeyInput {
  scopeId: string;
  spotId: string | null;
  mediaType: "photo" | "video";
  contentType: string;
  fileId: string;
}
export type BuildUploadS3KeyOutput = string;
