import { AccountController } from "../../src/controllers/accountController";
import { InMemoryAccountDeletionRepository, type InMemoryAccountDeletionSeed } from "../../src/repositories/inMemoryAccountDeletionRepository";
import { InMemoryAppleAuthRepository, type InMemoryAppleAuthSeed } from "../../src/repositories/inMemoryAppleAuthRepository";
import { InMemoryMeRepository } from "../../src/repositories/inMemoryMeRepository";
import { InMemoryPairRepository } from "../../src/repositories/inMemoryPairRepository";
import { InMemorySpotRepository } from "../../src/repositories/inMemorySpotRepository";
import { AccountDeletionService } from "../../src/services/account/accountDeletionService";
import { createMeSeed } from "./me";

export const FIXED_NOW = new Date("2026-12-28T09:00:00+09:00");
export const VALID_REQUEST_KEY = "req_7f3c9a1e5b8d2f4a6c0e9b1d3f5a7c9e";
export const OTHER_REQUEST_KEY = "req_aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa";

export interface AccountRequestInput {
  userId?: unknown;
  requestKey?: unknown;
  appleAuthorizationCode?: unknown;
  deletionReceipt?: unknown;
  seed?: InMemoryAccountDeletionSeed;
  appleSeed?: InMemoryAppleAuthSeed;
  now?: Date;
  meSeed?: ReturnType<typeof createMeSeed>;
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
  const controller = new AccountController(
    new AccountDeletionService(
      deletionRepository,
      new InMemoryAppleAuthRepository(input.appleSeed),
      new InMemoryMeRepository(meSeed),
      new InMemoryPairRepository({
        listUsers: meSeed.listUsers,
        listPairs: meSeed.listPairs,
      }),
      new InMemorySpotRepository({ listUsers: meSeed.listUsers, mapSpotsByScopeId: {} }),
      () => input.now ?? FIXED_NOW,
      () => "del_fixed",
      () => "rcpt_7f3c9a1e5b8d2f4a6c0e9b1d3f5a7c9",
    ),
  );
  return { controller, deletionRepository };
}

function authContext(userId: unknown) {
  if (userId === undefined) return {};
  return { authorizer: { jwt: { claims: { sub: userId } } } };
}

export async function requestDeleteAccount(input: AccountRequestInput = {}) {
  const { controller, deletionRepository } = createController(input);
  const headers: Record<string, string> = {};
  if (input.requestKey !== undefined) headers["deletion-request-key"] = String(input.requestKey);
  if (typeof input.appleAuthorizationCode === "string") headers["apple-authorization-code"] = input.appleAuthorizationCode;
  const event = {
    headers,
    requestContext: "userId" in input ? authContext(input.userId) : authContext("usr_me"),
  } as Parameters<AccountController["deleteAccount"]>[0];
  const response = await controller.deleteAccount(event);
  return { status: response.statusCode, body: JSON.parse(response.body), deletionRepository };
}

export async function requestGetAccountDeletion(input: AccountRequestInput = {}) {
  const { controller, deletionRepository } = createController(input);
  const headers: Record<string, string> = {};
  if (input.deletionReceipt !== undefined) headers["deletion-receipt"] = String(input.deletionReceipt);
  const event = {
    headers,
    requestContext: "userId" in input ? authContext(input.userId) : authContext("usr_me"),
  } as Parameters<AccountController["getAccountDeletion"]>[0];
  const response = await controller.getAccountDeletion(event);
  return {
    status: response.statusCode,
    body: JSON.parse(response.body),
    cacheControl: response.headers?.["cache-control"],
    deletionRepository,
  };
}
