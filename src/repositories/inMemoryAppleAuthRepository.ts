// 外部の Apple へ接続しないインメモリ実装。
import type { AppleAuthRepository } from "./appleAuthRepository";
import type {
  ExchangeAppleAuthorizationCodeInput,
  ExchangeAppleAuthorizationCodeOutput,
  RevokeAppleTokenInput,
  RevokeAppleTokenOutput,
} from "./models";

export interface InMemoryAppleAuthSeed {
  mapSubjectByCode?: Record<string, string>;
  mapRefreshTokenByCode?: Record<string, string>;
  exchangeFails?: boolean;
  revokeFails?: boolean;
}

export class InMemoryAppleAuthRepository implements AppleAuthRepository {
  constructor(private readonly seed: InMemoryAppleAuthSeed = {}) {}

  async exchangeAuthorizationCode({
    authorizationCode,
  }: ExchangeAppleAuthorizationCodeInput): Promise<ExchangeAppleAuthorizationCodeOutput> {
    if (this.seed.exchangeFails) return null;
    const appleSubject = this.seed.mapSubjectByCode?.[authorizationCode];
    if (!appleSubject) return null;
    return {
      appleSubject,
      refreshToken: this.seed.mapRefreshTokenByCode?.[authorizationCode] ?? `refresh_${authorizationCode}`,
    };
  }

  async revokeToken(_input: RevokeAppleTokenInput): Promise<RevokeAppleTokenOutput> {
    return this.seed.revokeFails !== true;
  }
}

export const sharedAppleAuthRepository = new InMemoryAppleAuthRepository();
