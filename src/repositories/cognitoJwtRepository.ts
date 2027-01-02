// Cognito の JWT を検証する。
import type { VerifyCognitoJwtInput, VerifyCognitoJwtOutput } from "./models";

export interface CognitoJwtRepository {
  verifyJwt(input: VerifyCognitoJwtInput): Promise<VerifyCognitoJwtOutput>;
}
