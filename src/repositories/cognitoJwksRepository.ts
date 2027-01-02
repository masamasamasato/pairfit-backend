// Cognito の公開鍵を取り、JWT の署名・発行者・期限・対象を検証する。
import { InMemoryCognitoJwtRepository } from "./inMemoryCognitoJwtRepository";
import type { CognitoJwtRepository } from "./cognitoJwtRepository";
import type { JsonWebKeyRecord, VerifyCognitoJwtInput, VerifyCognitoJwtOutput } from "./models";

export class CognitoJwksRepository implements CognitoJwtRepository {
  private cachedKeys: JsonWebKeyRecord[] | null = null;

  constructor(
    private readonly issuer: string,
    private readonly audience: string,
  ) {}

  async verifyJwt(input: VerifyCognitoJwtInput): Promise<VerifyCognitoJwtOutput> {
    if (!this.issuer || !this.audience) return null;
    const listKeys = await this.loadKeys();
    return new InMemoryCognitoJwtRepository({
      issuer: this.issuer,
      audience: this.audience,
      listKeys,
    }).verifyJwt(input);
  }

  private async loadKeys(): Promise<JsonWebKeyRecord[]> {
    if (this.cachedKeys) return this.cachedKeys;
    const response = await fetch(`${this.issuer}/.well-known/jwks.json`);
    if (!response.ok) return [];
    const body = await response.json() as { keys?: JsonWebKeyRecord[] };
    this.cachedKeys = (body.keys ?? []).filter((key) => typeof key.kid === "string" && typeof key.n === "string" && typeof key.e === "string");
    return this.cachedKeys;
  }
}

export const sharedCognitoJwtRepository = new CognitoJwksRepository(
  process.env.COGNITO_ISSUER ?? "",
  process.env.COGNITO_CLIENT_ID ?? "",
);
