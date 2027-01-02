import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  OTHER_REQUEST_KEY,
  TEST_JWT_AUDIENCE,
  TEST_JWT_ISSUER,
  VALID_REQUEST_KEY,
  requestDeleteAccount,
  signTestJwt,
  validTestJwt,
} from "./helpers/account";
import { InMemorySpotRepository } from "../src/repositories/inMemorySpotRepository";
import { SpotController } from "../src/controllers/spotController";
import { InMemoryMediaStorageRepository } from "../src/repositories/inMemoryMediaStorageRepository";
import { SpotService } from "../src/services/spot/spotService";
import { InMemoryAccountDeletionRepository } from "../src/repositories/inMemoryAccountDeletionRepository";
import { createMeSeed } from "./helpers/me";

describe("アカウント削除", () => {
  describe("再試行キー", () => {
    const inputData1 = { userId: "usr_me" };
    const expectedOutput1 = { status: 400, code: "INVALID_REQUEST" };
    it("ケース1：再試行キーがないとき、400 INVALID_REQUEST を返すことを確認する", async () => {
      const response = await requestDeleteAccount(inputData1);
      assert.equal(response.status, expectedOutput1.status);
      assert.equal(response.body.code, expectedOutput1.code);
    });

    const inputData2 = { userId: undefined, requestKey: "short" };
    const expectedOutput2 = { status: 400, code: "INVALID_REQUEST" };
    it("ケース2：JWT がなく再試行キーが短いとき、401 ではなく 400 を返すことを確認する", async () => {
      const response = await requestDeleteAccount(inputData2);
      assert.equal(response.status, expectedOutput2.status);
      assert.equal(response.body.code, expectedOutput2.code);
    });

    const inputData3 = { userId: undefined, requestKey: VALID_REQUEST_KEY };
    const expectedOutput3 = { status: 401, code: "UNAUTHORIZED" };
    it("ケース3：JWT がなく未登録の再試行キーのとき、401 UNAUTHORIZED を返すことを確認する", async () => {
      const response = await requestDeleteAccount(inputData3);
      assert.equal(response.status, expectedOutput3.status);
      assert.equal(response.body.code, expectedOutput3.code);
    });
  });

  describe("受付", () => {
    const inputData1 = { userId: "usr_me", requestKey: VALID_REQUEST_KEY };
    const expectedOutput1 = {
      status: 202,
      deletion_id: "del_fixed",
      deletion_receipt: "rcpt_7f3c9a1e5b8d2f4a6c0e9b1d3f5a7c9",
      statusText: "pending",
      deletion_started: true,
    };
    it("ケース1：JWT と再試行キーがあるとき、202 で削除ジョブを返すことを確認する", async () => {
      const response = await requestDeleteAccount(inputData1);
      assert.equal(response.status, expectedOutput1.status);
      assert.equal(response.body.deletion_id, expectedOutput1.deletion_id);
      assert.equal(response.body.deletion_receipt, expectedOutput1.deletion_receipt);
      assert.equal(response.body.status, expectedOutput1.statusText);
      assert.equal(response.body.deletion_started, expectedOutput1.deletion_started);
    });

    const inputData2 = { userId: "usr_me", requestKey: VALID_REQUEST_KEY };
    it("ケース2：同じ再試行キーで再送したとき、同じ deletion_id と receipt を返すことを確認する", async () => {
      const first = await requestDeleteAccount(inputData2);
      const second = await requestDeleteAccount({
        ...inputData2,
        seed: {
          listJobs: [{
            deletionId: first.body.deletion_id,
            userId: "usr_me",
            deletionReceipt: first.body.deletion_receipt,
            status: "pending",
            deletionStarted: true,
            listRequestKeys: [VALID_REQUEST_KEY],
            appleRefreshToken: null,
            appleRevoked: false,
            startedAt: "2026-12-28T00:00:00.000Z",
            completedAt: null,
            lastUploadExpiresAt: null,
          }],
        },
      });
      assert.equal(second.status, 202);
      assert.equal(second.body.deletion_id, first.body.deletion_id);
      assert.equal(second.body.deletion_receipt, first.body.deletion_receipt);
    });

    const inputData3 = { userId: undefined, requestKey: VALID_REQUEST_KEY };
    it("ケース3：JWT がなく登録済みの再試行キーのとき、同じジョブを返すことを確認する", async () => {
      const response = await requestDeleteAccount({
        ...inputData3,
        seed: {
          listJobs: [{
            deletionId: "del_fixed",
            userId: "usr_me",
            deletionReceipt: "rcpt_7f3c9a1e5b8d2f4a6c0e9b1d3f5a7c9",
            status: "pending",
            deletionStarted: true,
            listRequestKeys: [VALID_REQUEST_KEY],
            appleRefreshToken: null,
            appleRevoked: false,
            startedAt: "2026-12-28T00:00:00.000Z",
            completedAt: null,
            lastUploadExpiresAt: null,
          }],
        },
      });
      assert.equal(response.status, 202);
      assert.equal(response.body.deletion_id, "del_fixed");
    });
  });

  describe("Apple の取り消し", () => {
    const appleUserSeed = {
      listUsers: [{
        userId: "usr_me",
        name: "まさと",
        gender: "male" as const,
        heightCm: 170,
        targetWeightKg: 60,
        pairId: null,
        usesAppleSignIn: true,
        appleSubject: "apple_me",
      }],
      listPairs: [],
    };

    const inputData1 = { userId: "usr_me", requestKey: VALID_REQUEST_KEY, meSeed: appleUserSeed };
    const expectedOutput1 = { status: 400, code: "APPLE_AUTHORIZATION_CODE_REQUIRED" };
    it("ケース1：Apple 利用で code がないとき、400 APPLE_AUTHORIZATION_CODE_REQUIRED を返すことを確認する", async () => {
      const response = await requestDeleteAccount(inputData1);
      assert.equal(response.status, expectedOutput1.status);
      assert.equal(response.body.code, expectedOutput1.code);
    });

    const inputData2 = {
      userId: "usr_me",
      requestKey: VALID_REQUEST_KEY,
      appleAuthorizationCode: "bad_code",
      meSeed: appleUserSeed,
      appleSeed: { exchangeFails: true },
    };
    const expectedOutput2 = { status: 400, code: "APPLE_AUTHORIZATION_CODE_INVALID" };
    it("ケース2：Apple の code を交換できないとき、400 APPLE_AUTHORIZATION_CODE_INVALID を返すことを確認する", async () => {
      const response = await requestDeleteAccount(inputData2);
      assert.equal(response.status, expectedOutput2.status);
      assert.equal(response.body.code, expectedOutput2.code);
    });

    const inputData3 = {
      userId: "usr_me",
      requestKey: VALID_REQUEST_KEY,
      appleAuthorizationCode: "good_code",
      meSeed: appleUserSeed,
      appleSeed: { mapSubjectByCode: { good_code: "apple_other" } },
    };
    const expectedOutput3 = { status: 400, code: "APPLE_SUBJECT_MISMATCH" };
    it("ケース3：Apple の利用者が一致しないとき、400 APPLE_SUBJECT_MISMATCH を返すことを確認する", async () => {
      const response = await requestDeleteAccount(inputData3);
      assert.equal(response.status, expectedOutput3.status);
      assert.equal(response.body.code, expectedOutput3.code);
    });

    const inputData4 = {
      userId: "usr_me",
      requestKey: VALID_REQUEST_KEY,
      appleAuthorizationCode: "good_code",
      meSeed: appleUserSeed,
      appleSeed: { mapSubjectByCode: { good_code: "apple_me" }, revokeFails: true },
    };
    const expectedOutput4 = { status: 500, code: "APPLE_REVOKE_FAILED" };
    it("ケース4：Apple の取り消しに失敗したとき、500 を返し receipt を含めないことを確認する", async () => {
      const response = await requestDeleteAccount(inputData4);
      assert.equal(response.status, expectedOutput4.status);
      assert.equal(response.body.code, expectedOutput4.code);
      assert.equal(response.body.deletion_receipt, undefined);
      const job = await response.deletionRepository.findJobByUser({ userId: "usr_me" });
      assert.equal(job?.status, "failed");
      assert.equal(job?.deletionStarted, false);
    });
  });

  describe("境界の再試行キー", () => {
    const inputData1 = { userId: "usr_me", requestKey: "a".repeat(31) };
    it("ケース1：再試行キーが 31 文字のとき、400 INVALID_REQUEST を返すことを確認する", async () => {
      const response = await requestDeleteAccount(inputData1);
      assert.equal(response.status, 400);
    });

    const inputData2 = { userId: "usr_me", requestKey: "a".repeat(32) };
    it("ケース2：再試行キーが 32 文字のとき、202 を返すことを確認する", async () => {
      const response = await requestDeleteAccount(inputData2);
      assert.equal(response.status, 202);
    });

    const inputData3 = { userId: "usr_me", requestKey: "a".repeat(128) };
    it("ケース3：再試行キーが 128 文字のとき、202 を返すことを確認する", async () => {
      const response = await requestDeleteAccount(inputData3);
      assert.equal(response.status, 202);
    });

    const inputData4 = { userId: "usr_me", requestKey: "a".repeat(129) };
    it("ケース4：再試行キーが 129 文字のとき、400 INVALID_REQUEST を返すことを確認する", async () => {
      const response = await requestDeleteAccount(inputData4);
      assert.equal(response.status, 400);
    });

    const inputData5 = { userId: "usr_me", requestKey: OTHER_REQUEST_KEY };
    it("ケース5：既存ジョブがある利用者が別のキーで削除したとき、新しいジョブを作らないことを確認する", async () => {
      const response = await requestDeleteAccount({
        ...inputData5,
        seed: {
          listJobs: [{
            deletionId: "del_fixed",
            userId: "usr_me",
            deletionReceipt: "rcpt_7f3c9a1e5b8d2f4a6c0e9b1d3f5a7c9",
            status: "pending",
            deletionStarted: true,
            listRequestKeys: [VALID_REQUEST_KEY],
            appleRefreshToken: null,
            appleRevoked: false,
            startedAt: "2026-12-28T00:00:00.000Z",
            completedAt: null,
            lastUploadExpiresAt: null,
          }],
        },
      });
      assert.equal(response.status, 202);
      assert.equal(response.body.deletion_id, "del_fixed");
    });
  });

  describe("JWT の検証", () => {
    const inputData1 = { authorization: `Bearer ${validTestJwt()}`, requestKey: VALID_REQUEST_KEY };
    it("ケース1：API Gateway の認証がなくても、正しい JWT なら利用者を特定して 202 を返すことを確認する", async () => {
      const response = await requestDeleteAccount(inputData1);
      assert.equal(response.status, 202);
      assert.equal(response.body.deletion_started, true);
    });

    const inputData2 = {
      authorization: `Bearer ${validTestJwt("usr_me", { exp: Math.floor(new Date("2026-12-28T09:00:00+09:00").getTime() / 1000) - 1 })}`,
      requestKey: VALID_REQUEST_KEY,
    };
    it("ケース2：期限切れの JWT のとき、401 UNAUTHORIZED を返すことを確認する", async () => {
      const response = await requestDeleteAccount(inputData2);
      assert.equal(response.status, 401);
      assert.equal(response.body.code, "UNAUTHORIZED");
    });

    const inputData3 = {
      authorization: `Bearer ${validTestJwt("usr_me", { iss: "https://example.invalid/pool" })}`,
      requestKey: VALID_REQUEST_KEY,
    };
    it("ケース3：発行者が違う JWT のとき、401 UNAUTHORIZED を返すことを確認する", async () => {
      const response = await requestDeleteAccount(inputData3);
      assert.equal(response.status, 401);
    });

    const inputData4 = {
      authorization: `Bearer ${validTestJwt("usr_me", { aud: "other-client" })}`,
      requestKey: VALID_REQUEST_KEY,
    };
    it("ケース4：対象が違う JWT のとき、401 UNAUTHORIZED を返すことを確認する", async () => {
      const response = await requestDeleteAccount(inputData4);
      assert.equal(response.status, 401);
    });

    const inputData5 = {
      authorization: `Bearer ${signTestJwt({
        sub: "usr_me",
        iss: TEST_JWT_ISSUER,
        aud: TEST_JWT_AUDIENCE,
        exp: Math.floor(new Date("2026-12-28T09:00:00+09:00").getTime() / 1000) + 3600,
      })}x`,
      requestKey: VALID_REQUEST_KEY,
    };
    it("ケース5：署名が壊れた JWT のとき、401 UNAUTHORIZED を返すことを確認する", async () => {
      const response = await requestDeleteAccount(inputData5);
      assert.equal(response.status, 401);
    });
  });

  describe("削除の再開", () => {
    it("ケース1：削除の途中で失敗したとき、failed を記録し再送で残りを消すことを確認する", async () => {
      const spotRepository = new InMemorySpotRepository({
        listUsers: [
          { userId: "usr_me", heightCm: 170, targetWeightKg: 60, pairId: "pair_01" },
          { userId: "usr_partner", heightCm: 158, targetWeightKg: 50, pairId: "pair_01" },
        ],
        mapSpotsByScopeId: {
          pair_01: [{
            spotId: "spot_me",
            pairId: "pair_01",
            createdByUserId: "usr_me",
            name: "本人のスポット",
            lat: 35.68,
            lng: 139.76,
            memo: null,
            walkId: null,
            createdAt: "2026-12-27T06:58:00+09:00",
            listPhotoS3Keys: ["spots/pair_01/spot_me/photo_me.jpg"],
          }],
        },
      });
      const originalDelete = spotRepository.deleteSpotByScope.bind(spotRepository);
      let shouldFail = true;
      spotRepository.deleteSpotByScope = async (input) => {
        if (shouldFail) {
          shouldFail = false;
          throw new Error("削除の途中で失敗");
        }
        return originalDelete(input);
      };
      const first = await requestDeleteAccount({
        userId: "usr_me",
        requestKey: VALID_REQUEST_KEY,
        spotRepository,
        seed: { mapPhotoKeyOwnerByS3Key: { "spots/pair_01/spot_me/photo_me.jpg": "usr_me" } },
      });
      assert.equal(first.status, 500);
      const failedJob = await first.deletionRepository.findJobByUser({ userId: "usr_me" });
      assert.equal(failedJob?.status, "failed");
      assert.equal(failedJob?.deletionStarted, true);
      assert.equal(failedJob?.dataDeleted, false);

      const second = await requestDeleteAccount({
        userId: "usr_me",
        requestKey: VALID_REQUEST_KEY,
        spotRepository,
        seed: {
          listJobs: failedJob ? [failedJob] : [],
          mapPhotoKeyOwnerByS3Key: { "spots/pair_01/spot_me/photo_me.jpg": "usr_me" },
        },
      });
      assert.equal(second.status, 202);
      const resumed = await second.deletionRepository.findJobByUser({ userId: "usr_me" });
      assert.equal(resumed?.dataDeleted, true);
      assert.equal(resumed?.status, "pending");
      const listLeft = await spotRepository.listSpotsByScope({ scopeId: "pair_01" });
      assert.equal(listLeft.length, 0);
    });
  });

  describe("パートナーへの写真の引き継ぎ", () => {
    it("ケース1：本人スポットのパートナー写真を同じ位置のパートナースポットへ残し、解除後も一覧できることを確認する", async () => {
      const spotRepository = new InMemorySpotRepository({
        listUsers: [
          { userId: "usr_me", heightCm: 170, targetWeightKg: 60, pairId: "pair_01" },
          { userId: "usr_partner", heightCm: 158, targetWeightKg: 50, pairId: "pair_01" },
        ],
        mapSpotsByScopeId: {
          pair_01: [
            {
              spotId: "spot_me",
              pairId: "pair_01",
              createdByUserId: "usr_me",
              name: "本人のスポット",
              lat: 35.68,
              lng: 139.76,
              memo: null,
              walkId: null,
              createdAt: "2026-12-27T06:58:00+09:00",
              listPhotoS3Keys: [
                "spots/pair_01/spot_me/photo_me.jpg",
                "spots/pair_01/spot_me/photo_partner.jpg",
              ],
            },
            {
              spotId: "spot_partner",
              pairId: "pair_01",
              createdByUserId: "usr_partner",
              name: "パートナーのスポット",
              lat: 35.68,
              lng: 139.76,
              memo: null,
              walkId: null,
              createdAt: "2026-12-27T07:00:00+09:00",
              listPhotoS3Keys: ["spots/pair_01/spot_partner/photo_partner.jpg"],
            },
          ],
        },
      });
      const response = await requestDeleteAccount({
        userId: "usr_me",
        requestKey: VALID_REQUEST_KEY,
        spotRepository,
        seed: {
          mapPhotoKeyOwnerByS3Key: {
            "spots/pair_01/spot_me/photo_me.jpg": "usr_me",
            "spots/pair_01/spot_me/photo_partner.jpg": "usr_partner",
            "spots/pair_01/spot_partner/photo_partner.jpg": "usr_partner",
          },
        },
      });
      assert.equal(response.status, 202);
      const partnerSpot = await spotRepository.findSpotByScope({ scopeId: "usr_partner", spotId: "spot_partner" });
      assert.ok(partnerSpot);
      assert.equal(partnerSpot?.listPhotoS3Keys.includes("spots/pair_01/spot_me/photo_partner.jpg"), true);
      assert.equal(await response.deletionRepository.isPhotoKeyBlocked({ s3Key: "spots/pair_01/spot_me/photo_me.jpg" }), true);
      assert.equal(await response.deletionRepository.isPhotoKeyBlocked({ s3Key: "spots/pair_01/spot_me/photo_partner.jpg" }), false);

      const mediaStorage = new InMemoryMediaStorageRepository("https://cdn.example.com");
      const controller = new SpotController(new SpotService(spotRepository, mediaStorage));
      const listResponse = await controller.listSpots({
        requestContext: { authorizer: { jwt: { claims: { sub: "usr_partner" } } } },
      } as unknown as Parameters<SpotController["listSpots"]>[0]);
      const body = JSON.parse(listResponse.body) as { spots: { spot_id: string }[] };
      assert.equal(body.spots.some((spot) => spot.spot_id === "spot_partner"), true);
    });

    it("ケース2：パートナースポットに本人の写真があるとき、引き継いだ写真を残して本人の写真だけ外すことを確認する", async () => {
      const spotRepository = new InMemorySpotRepository({
        listUsers: [
          { userId: "usr_me", heightCm: 170, targetWeightKg: 60, pairId: "pair_01" },
          { userId: "usr_partner", heightCm: 158, targetWeightKg: 50, pairId: "pair_01" },
        ],
        mapSpotsByScopeId: {
          pair_01: [
            {
              spotId: "spot_me",
              pairId: "pair_01",
              createdByUserId: "usr_me",
              name: "本人のスポット",
              lat: 35.68,
              lng: 139.76,
              memo: null,
              walkId: null,
              createdAt: "2026-12-27T06:58:00+09:00",
              listPhotoS3Keys: [
                "spots/pair_01/spot_me/photo_me.jpg",
                "spots/pair_01/spot_me/photo_partner.jpg",
              ],
            },
            {
              spotId: "spot_partner",
              pairId: "pair_01",
              createdByUserId: "usr_partner",
              name: "パートナーのスポット",
              lat: 35.68,
              lng: 139.76,
              memo: null,
              walkId: null,
              createdAt: "2026-12-27T07:00:00+09:00",
              listPhotoS3Keys: [
                "spots/pair_01/spot_partner/photo_partner.jpg",
                "spots/pair_01/spot_partner/photo_me.jpg",
              ],
            },
          ],
        },
      });
      const response = await requestDeleteAccount({
        userId: "usr_me",
        requestKey: VALID_REQUEST_KEY,
        spotRepository,
        seed: {
          mapPhotoKeyOwnerByS3Key: {
            "spots/pair_01/spot_me/photo_me.jpg": "usr_me",
            "spots/pair_01/spot_me/photo_partner.jpg": "usr_partner",
            "spots/pair_01/spot_partner/photo_partner.jpg": "usr_partner",
            "spots/pair_01/spot_partner/photo_me.jpg": "usr_me",
          },
        },
      });
      assert.equal(response.status, 202);
      const partnerSpot = await spotRepository.findSpotByScope({ scopeId: "usr_partner", spotId: "spot_partner" });
      assert.deepEqual(partnerSpot?.listPhotoS3Keys, [
        "spots/pair_01/spot_partner/photo_partner.jpg",
        "spots/pair_01/spot_me/photo_partner.jpg",
      ]);
    });
  });

  describe("写真キーの削除判定", () => {
    it("ケース1：別の利用者の削除中でも、その写真を消していないキーは削除中と判定しないことを確認する", async () => {
      const deletionRepository = new InMemoryAccountDeletionRepository({
        listJobs: [
          {
            deletionId: "del_other",
            userId: "usr_other",
            deletionReceipt: "rcpt_otherotherotherotherotherother",
            status: "pending",
            deletionStarted: true,
            listRequestKeys: [OTHER_REQUEST_KEY],
            appleRefreshToken: null,
            appleRevoked: false,
            startedAt: "2026-12-28T00:00:00.000Z",
            completedAt: null,
            lastUploadExpiresAt: null,
            dataDeleted: true,
          },
          {
            deletionId: "del_me",
            userId: "usr_me",
            deletionReceipt: "rcpt_7f3c9a1e5b8d2f4a6c0e9b1d3f5a7c9",
            status: "completed",
            deletionStarted: true,
            listRequestKeys: [VALID_REQUEST_KEY],
            appleRefreshToken: null,
            appleRevoked: false,
            startedAt: "2026-12-28T00:00:00.000Z",
            completedAt: "2026-12-28T00:30:00.000Z",
            lastUploadExpiresAt: null,
            dataDeleted: true,
          },
        ],
      });
      await deletionRepository.savePhotoKeyBlock({ s3Key: "spots/pair_01/spot_me/photo_me.jpg", deletionId: "del_me" });
      assert.equal(await deletionRepository.isPhotoKeyDeletionInProgress({ s3Key: "spots/pair_01/spot_me/photo_me.jpg" }), false);
    });
  });

  describe("実際の写真キーと招待中のスポット", () => {
    it("ケース1：実際のキー形式でも、記録した追加者の写真だけを消すことを確認する", async () => {
      const spotRepository = new InMemorySpotRepository({
        listUsers: [
          { userId: "usr_me", heightCm: 170, targetWeightKg: 60, pairId: "pair_01" },
          { userId: "usr_partner", heightCm: 158, targetWeightKg: 50, pairId: "pair_01" },
        ],
        mapSpotsByScopeId: {
          pair_01: [{
            spotId: "spot_me",
            pairId: "pair_01",
            createdByUserId: "usr_me",
            name: "本人のスポット",
            lat: 35.68,
            lng: 139.76,
            memo: null,
            walkId: null,
            createdAt: "2026-12-27T06:58:00+09:00",
            listPhotoS3Keys: [
              "spots/pair_01/spot_me/photo_me.jpg",
              "spots/pair_01/spot_me/photo_partner.jpg",
            ],
          }],
        },
      });
      const response = await requestDeleteAccount({
        userId: "usr_me",
        requestKey: VALID_REQUEST_KEY,
        spotRepository,
        seed: {
          mapPhotoKeyOwnerByS3Key: {
            "spots/pair_01/spot_me/photo_me.jpg": "usr_me",
            "spots/pair_01/spot_me/photo_partner.jpg": "usr_partner",
            "spots/pair_01/temp/photo_unlinked.jpg": "usr_me",
          },
        },
      });
      assert.equal(response.status, 202);
      assert.equal(await response.deletionRepository.isPhotoKeyBlocked({ s3Key: "spots/pair_01/spot_me/photo_me.jpg" }), true);
      assert.equal(await response.deletionRepository.isPhotoKeyBlocked({ s3Key: "spots/pair_01/temp/photo_unlinked.jpg" }), true);
      assert.equal(await response.deletionRepository.isPhotoKeyBlocked({ s3Key: "spots/pair_01/spot_me/photo_partner.jpg" }), false);
      const handover = await spotRepository.findSpotByScope({ scopeId: "usr_partner", spotId: "spot_handover_spot_me" });
      assert.deepEqual(handover?.listPhotoS3Keys, ["spots/pair_01/spot_me/photo_partner.jpg"]);
    });

    it("ケース2：招待を出して未参加の人が退会したとき、本人範囲のスポットを消すことを確認する", async () => {
      const spotRepository = new InMemorySpotRepository({
        listUsers: [{ userId: "usr_me", heightCm: 170, targetWeightKg: 60, pairId: null }],
        mapSpotsByScopeId: {
          usr_me: [{
            spotId: "spot_invite",
            pairId: "usr_me",
            createdByUserId: "usr_me",
            name: "招待中のスポット",
            lat: 35.68,
            lng: 139.76,
            memo: null,
            walkId: null,
            createdAt: "2026-12-27T06:58:00+09:00",
            listPhotoS3Keys: ["spots/usr_me/spot_invite/photo_01.jpg"],
          }],
        },
      });
      const response = await requestDeleteAccount({
        userId: "usr_me",
        requestKey: VALID_REQUEST_KEY,
        spotRepository,
        meSeed: createMeSeed({
          listUsers: [{ userId: "usr_me", heightCm: 170, targetWeightKg: 60, pairId: null }],
          listPairs: [{
            pairId: "pair_invite",
            userAId: "usr_me",
            userBId: null,
            inviteCode: "ABCD1234",
            expiresAt: "2026-12-29T09:00:00+09:00",
            createdAt: "2026-12-28T09:00:00+09:00",
          }],
        }),
        seed: { mapPhotoKeyOwnerByS3Key: { "spots/usr_me/spot_invite/photo_01.jpg": "usr_me" } },
      });
      assert.equal(response.status, 202);
      assert.deepEqual(await spotRepository.listSpotsByScope({ scopeId: "usr_me" }), []);
    });
  });

  describe("期限切れ JWT と削除済みアカウント", () => {
    it("ケース1：削除済みアカウントの期限切れ JWT で削除したとき、401 ACCOUNT_DELETED を返すことを確認する", async () => {
      const response = await requestDeleteAccount({
        authorization: `Bearer ${validTestJwt("usr_me", { exp: Math.floor(new Date("2026-12-28T09:00:00+09:00").getTime() / 1000) - 1 })}`,
        requestKey: VALID_REQUEST_KEY,
        seed: { listDeletedAccounts: [{ userId: "usr_me", completedAt: "2026-12-28T00:30:00.000Z" }] },
      });
      assert.equal(response.status, 401);
      assert.equal(response.body.code, "ACCOUNT_DELETED");
    });
  });

  describe("週ごとの結果", () => {
    it("ケース1：アカウント削除したとき、退会者とパートナー側の週結果を消すことを確認する", async () => {
      const response = await requestDeleteAccount({
        userId: "usr_me",
        requestKey: VALID_REQUEST_KEY,
        weeklySeed: {
          listResults: [
            {
              userId: "usr_me",
              partnerUserId: "usr_partner",
              weekStartDate: "2026-12-21",
              weekEndDate: "2026-12-27",
              meDistanceKm: 5,
              partnerDistanceKm: 3,
              weeklyResult: "me",
              listDistanceSeries: [],
              confirmedAt: "2026-12-28T03:00:00.000Z",
            },
            {
              userId: "usr_partner",
              partnerUserId: "usr_me",
              weekStartDate: "2026-12-21",
              weekEndDate: "2026-12-27",
              meDistanceKm: 3,
              partnerDistanceKm: 5,
              weeklyResult: "partner",
              listDistanceSeries: [],
              confirmedAt: "2026-12-28T03:00:00.000Z",
            },
          ],
        },
      });
      assert.equal(response.status, 202);
      assert.equal(await response.weeklyResultRepository.findResult({ userId: "usr_me", weekStartDate: "2026-12-21" }), null);
      assert.equal(await response.weeklyResultRepository.findResult({ userId: "usr_partner", weekStartDate: "2026-12-21" }), null);
    });
  });
});
