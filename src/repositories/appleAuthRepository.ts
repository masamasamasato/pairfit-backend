// Sign in with Apple の code 交換と取り消し。
import type {
  ExchangeAppleAuthorizationCodeInput,
  ExchangeAppleAuthorizationCodeOutput,
  RevokeAppleTokenInput,
  RevokeAppleTokenOutput,
} from "./models";

export interface AppleAuthRepository {
  exchangeAuthorizationCode(input: ExchangeAppleAuthorizationCodeInput): Promise<ExchangeAppleAuthorizationCodeOutput>;
  revokeToken(input: RevokeAppleTokenInput): Promise<RevokeAppleTokenOutput>;
}
