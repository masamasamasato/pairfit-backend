import { generateKeyPairSync, createSign } from "node:crypto";
import { AccountController } from "../../src/controllers/accountController";
import { InMemoryAccountDeletionRepository, type InMemoryAccountDeletionSeed } from "../../src/repositories/inMemoryAccountDeletionRepository";
import { InMemoryAppleAuthRepository, type InMemoryAppleAuthSeed } from "../../src/repositories/inMemoryAppleAuthRepository";
import { InMemoryCognitoJwtRepository } from "../../src/repositories/inMemoryCognitoJwtRepository";
import { InMemoryMeRepository } from "../../src/repositories/inMemoryMeRepository";
import { InMemoryPairRepository } from "../../src/repositories/inMemoryPairRepository";
import { InMemorySpotRepository, type InMemorySpotSeed } from "../../src/repositories/inMemorySpotRepository";
import { InMemoryWalkingDistanceRepository, type InMemoryWalkingDistanceSeed } from "../../src/repositories/inMemoryWalkingDistanceRepository";
import { InMemoryWeeklyResultRepository, type InMemoryWeeklyResultSeed } from "../../src/repositories/inMemoryWeeklyResultRepository";
import type { SpotRepository } from "../../src/repositories/spotRepository";
import { AccountDeletionService } from "../../src/services/account/accountDeletionService";
import { createMeSeed } from "./me";

export const FIXED_NOW = new Date("2026-12-28T09:00:00+09:00");
export const VALID_REQUEST_KEY = "req_7f3c9a1e5b8d2f4a6c0e9b1d3f5a7c9e";
export const OTHER_REQUEST_KEY = "req_aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa";
export const TEST_JWT_ISSUER = "https://cognito-idp.ap-northeast-1.amazonaws.com/test-pool";
export const TEST_JWT_AUDIENCE = "test-client";

const { privateKey, publicKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
const publicJwk = publicKey.export({ format: "jwk" });

export function signTestJwt(claims: Record<string, unknown>): string {
  const header = Buffer.from(JSON.stringify({ alg: "RS256", kid: "test-key" })).toString("base64url");
  const payload = Buffer.from(JSON.stringify(claims)).toString("base64url");
  const signer = createSign("RSA-SHA256");
  signer.update(`${header}.${payload}`);
  return `${header}.${payload}.${signer.sign(privateKey).toString("base64url")}`;
}

export function validTestJwt(userId = "usr_me", overrides: Record<string, unknown> = {}): string {
  return signTestJwt({
    sub: userId,
    iss: TEST_JWT_ISSUER,
    aud: TEST_JWT_AUDIENCE,
    exp: Math.floor(FIXED_NOW.getTime() / 1000) + 3600,
    ...overrides,
  });
}

export interface AccountRequestInput {
  userId?: unknown;
  authorization?: string;
  requestKey?: unknown;
  appleAuthorizationCode?: unknown;
  deletionReceipt?: unknown;
  seed?: InMemoryAccountDeletionSeed;
  appleSeed?: InMemoryAppleAuthSeed;
  now?: Date;
  meSeed?: ReturnType<typeof createMeSeed>;
  spotSeed?: InMemorySpotSeed;
  spotRepository?: SpotRepository;
  walkingSeed?: InMemoryWalkingDistanceSeed;
  weeklySeed?: InMemoryWeeklyResultSeed;
}

function createController(input: AccountRequestInput) {
  const deletionRepository = new InMemoryAccountDeletionRepository(input.seed);
  const meSeed = input.meSeed ?? createMeSeed({
    listUsers: [
      {
        userId: "usr_me",
        name: "まさと",
        gender: "male",
        heightCm: 170,
        targetWeightKg: 60,
        pairId: "pair_01",
      },
      {
        userId: "usr_partner",
        name: "はるか",
        gender: "female",
        heightCm: 158,
        targetWeightKg: 50,
        pairId: "pair_01",
      },
    ],
  });
  const spotRepository = input.spotRepository ?? new InMemorySpotRepository(input.spotSeed ?? {
    listUsers: meSeed.listUsers,
    mapSpotsByScopeId: {},
  });
  const walkingDistanceRepository = new InMemoryWalkingDistanceRepository(input.walkingSeed);
  const weeklyResultRepository = new InMemoryWeeklyResultRepository(input.weeklySeed);
  const controller = new AccountController(
    new AccountDeletionService(
      deletionRepository,
      new InMemoryAppleAuthRepository(input.appleSeed),
      new InMemoryMeRepository(meSeed),
      new InMemoryPairRepository({
        listUsers: meSeed.listUsers,
        listPairs: meSeed.listPairs,
      }),
      spotRepository,
      walkingDistanceRepository,
      weeklyResultRepository,
      new InMemoryCognitoJwtRepository({
        issuer: TEST_JWT_ISSUER,
        audience: TEST_JWT_AUDIENCE,
        listKeys: [{ kid: "test-key", kty: "RSA", n: publicJwk.n!, e: publicJwk.e! }],
      }),
      () => input.now ?? FIXED_NOW,
      () => "del_fixed",
      () => "rcpt_7f3c9a1e5b8d2f4a6c0e9b1d3f5a7c9",
    ),
  );
  return { controller, deletionRepository, spotRepository, walkingDistanceRepository, weeklyResultRepository };
}

function authContext(userId: unknown) {
  if (userId === undefined) return {};
  return { authorizer: { jwt: { claims: { sub: userId } } } };
}

export async function requestDeleteAccount(input: AccountRequestInput = {}) {
  const { controller, deletionRepository, spotRepository, walkingDistanceRepository, weeklyResultRepository } = createController(input);
  const headers: Record<string, string> = {};
  if (input.requestKey !== undefined) headers["deletion-request-key"] = String(input.requestKey);
  if (typeof input.appleAuthorizationCode === "string") headers["apple-authorization-code"] = input.appleAuthorizationCode;
  if (input.authorization) headers.authorization = input.authorization;
  const event = {
    headers,
    requestContext: input.authorization
      ? {}
      : ("userId" in input ? authContext(input.userId) : authContext("usr_me")),
  } as Parameters<AccountController["deleteAccount"]>[0];
  const response = await controller.deleteAccount(event);
  return { status: response.statusCode, body: JSON.parse(response.body), deletionRepository, spotRepository, walkingDistanceRepository, weeklyResultRepository };
}

export async function requestGetAccountDeletion(input: AccountRequestInput = {}) {
  const { controller, deletionRepository } = createController(input);
  const headers: Record<string, string> = {};
  if (input.deletionReceipt !== undefined) headers["deletion-receipt"] = String(input.deletionReceipt);
  if (input.authorization) headers.authorization = input.authorization;
  const event = {
    headers,
    requestContext: input.authorization || input.deletionReceipt !== undefined
      ? {}
      : ("userId" in input ? authContext(input.userId) : authContext("usr_me")),
  } as Parameters<AccountController["getAccountDeletion"]>[0];
  const response = await controller.getAccountDeletion(event);
  return {
    status: response.statusCode,
    body: JSON.parse(response.body),
    cacheControl: response.headers?.["cache-control"],
    deletionRepository,
  };
}
