// テストとローカル確認用の JWT 検証。署名・発行者・期限・対象を見る。
import { createPublicKey, verify } from "node:crypto";
import type { CognitoJwtRepository } from "./cognitoJwtRepository";
import type { JsonWebKeyRecord, VerifyCognitoJwtInput, VerifyCognitoJwtOutput } from "./models";

export interface InMemoryCognitoJwtSeed {
  issuer: string;
  audience: string;
  listKeys: JsonWebKeyRecord[];
}

export class InMemoryCognitoJwtRepository implements CognitoJwtRepository {
  constructor(private readonly seed: InMemoryCognitoJwtSeed) {}

  async verifyJwt({ token, now }: VerifyCognitoJwtInput): Promise<VerifyCognitoJwtOutput> {
    const listParts = token.split(".");
    if (listParts.length !== 3) return null;
    const [headerPart, payloadPart, signaturePart] = listParts;
    if (!headerPart || !payloadPart || !signaturePart) return null;
    const header = parseJson(headerPart);
    const payload = parseJson(payloadPart);
    if (!header || !payload) return null;
    if (header.alg !== "RS256" || typeof header.kid !== "string") return null;
    const key = this.seed.listKeys.find((item) => item.kid === header.kid);
    if (!key) return null;
    const publicKey = createPublicKey({ key: { kty: key.kty, n: key.n, e: key.e }, format: "jwk" });
    const signed = Buffer.from(`${headerPart}.${payloadPart}`);
    const signature = Buffer.from(signaturePart, "base64url");
    if (!verify("RSA-SHA256", signed, publicKey, signature)) return null;
    if (payload.iss !== this.seed.issuer) return null;
    if (payload.aud !== this.seed.audience && payload.client_id !== this.seed.audience) return null;
    if (typeof payload.exp !== "number") return null;
    if (typeof payload.sub !== "string" || payload.sub.length === 0) return null;
    return { userId: payload.sub, expired: payload.exp * 1000 <= now.getTime() };
  }
}

function parseJson(part: string): Record<string, unknown> | null {
  try {
    const parsed: unknown = JSON.parse(Buffer.from(part, "base64url").toString("utf8"));
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return null;
    return parsed as Record<string, unknown>;
  } catch {
    return null;
  }
}

