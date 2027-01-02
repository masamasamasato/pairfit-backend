import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { requestSaveWalkingDistance } from "./helpers/walkingDistance";
import { requestResetMyData } from "./helpers/me";
import { requestDeleteAccount, VALID_REQUEST_KEY } from "./helpers/account";

const validBody = { distance_km: 4.2, source: "healthkit" };

describe("歩行距離保存", () => {
  describe("認証", () => {
    const inputData1 = { userId: undefined, body: validBody };
    it("ケース1：認証情報がないとき、401 UNAUTHORIZED を返すことを確認する", async () => {
      const response = await requestSaveWalkingDistance(inputData1);
      assert.equal(response.status, 401);
      assert.equal(response.body.code, "UNAUTHORIZED");
    });
  });

  describe("保存と上書き", () => {
    it("ケース1：その日の歩行距離を保存したとき、200 で保存内容を返すことを確認する", async () => {
      const response = await requestSaveWalkingDistance({ recordedDate: "2026-12-28", body: validBody });
      assert.equal(response.status, 200);
      assert.equal(response.body.recorded_date, "2026-12-28");
      assert.equal(response.body.distance_km, 4.2);
      assert.equal(response.body.source, "healthkit");
      assert.equal(typeof response.body.updated_at, "string");
    });

    it("ケース2：同じ日付を再度保存したとき、件数を増やさず上書きすることを確認する", async () => {
      const repositorySeed = {
        mapWalkingDistancesByUserId: {
          usr_me: [{ recordedDate: "2026-12-28", distanceKm: 1.0, source: "healthkit" as const, updatedAt: "2026-12-28T00:00:00.000Z" }],
        },
      };
      const response = await requestSaveWalkingDistance({
        recordedDate: "2026-12-28",
        body: { distance_km: 5.5, source: "healthkit" },
        seed: repositorySeed,
      });
      assert.equal(response.status, 200);
      const listRecords = await response.repository.listWalkingDistances({ userId: "usr_me" });
      assert.equal(listRecords.length, 1);
      assert.equal(listRecords[0]?.distanceKm, 5.5);
    });
  });

  describe("日付と入力値", () => {
    it("ケース1：日本時間の今日より後の日付のとき、400 INVALID_REQUEST を返すことを確認する", async () => {
      const response = await requestSaveWalkingDistance({ recordedDate: "2026-12-29", body: validBody });
      assert.equal(response.status, 400);
      assert.equal(response.body.code, "INVALID_REQUEST");
    });

    it("ケース2：7日より古い日付のとき、400 INVALID_REQUEST を返すことを確認する", async () => {
      const response = await requestSaveWalkingDistance({ recordedDate: "2026-12-20", body: validBody });
      assert.equal(response.status, 400);
      assert.equal(response.body.code, "INVALID_REQUEST");
    });

    it("ケース3：ちょうど7日前の日付のとき、保存できることを確認する", async () => {
      const response = await requestSaveWalkingDistance({ recordedDate: "2026-12-21", body: validBody });
      assert.equal(response.status, 200);
    });

    it("ケース4：歩行距離が 0.1km 単位でないとき、400 INVALID_WALKING_DISTANCE を返すことを確認する", async () => {
      const response = await requestSaveWalkingDistance({
        recordedDate: "2026-12-28",
        body: { distance_km: 4.25, source: "healthkit" },
      });
      assert.equal(response.status, 400);
      assert.equal(response.body.code, "INVALID_WALKING_DISTANCE");
    });

    it("ケース5：source が healthkit 以外のとき、400 INVALID_REQUEST を返すことを確認する", async () => {
      const response = await requestSaveWalkingDistance({
        recordedDate: "2026-12-28",
        body: { distance_km: 4.2, source: "manual" },
      });
      assert.equal(response.status, 400);
      assert.equal(response.body.code, "INVALID_REQUEST");
    });

    it("ケース6：歩行距離が上限の 200.0km のとき、保存できることを確認する", async () => {
      const response = await requestSaveWalkingDistance({
        recordedDate: "2026-12-28",
        body: { distance_km: 200, source: "healthkit" },
      });
      assert.equal(response.status, 200);
    });

    it("ケース7：歩行距離が 200.1km のとき、400 INVALID_WALKING_DISTANCE を返すことを確認する", async () => {
      const response = await requestSaveWalkingDistance({
        recordedDate: "2026-12-28",
        body: { distance_km: 200.1, source: "healthkit" },
      });
      assert.equal(response.status, 400);
      assert.equal(response.body.code, "INVALID_WALKING_DISTANCE");
    });
  });

  describe("削除中の書き込み拒否", () => {
    it("ケース1：アカウント削除中に歩行距離を保存したとき、409 ACCOUNT_DELETION_IN_PROGRESS を返すことを確認する", async () => {
      const response = await requestSaveWalkingDistance({
        recordedDate: "2026-12-28",
        body: validBody,
        deletionSeed: {
          listJobs: [{
            deletionId: "del_fixed",
            userId: "usr_me",
            deletionReceipt: "rcpt_7f3c9a1e5b8d2f4a6c0e9b1d3f5a7c9",
            status: "pending",
            deletionStarted: true,
            listRequestKeys: ["req_7f3c9a1e5b8d2f4a6c0e9b1d3f5a7c9e"],
            appleRefreshToken: null,
            appleRevoked: false,
            startedAt: "2026-12-28T00:00:00.000Z",
            completedAt: null,
            lastUploadExpiresAt: null,
            dataDeleted: false,
          }],
        },
      });
      assert.equal(response.status, 409);
      assert.equal(response.body.code, "ACCOUNT_DELETION_IN_PROGRESS");
    });
  });

  describe("記録リセットとアカウント削除", () => {
    it("ケース1：記録リセットしたとき、自分の歩行距離を消すことを確認する", async () => {
      const response = await requestResetMyData({
        userId: "usr_me",
        walkingSeed: {
          mapWalkingDistancesByUserId: {
            usr_me: [{ recordedDate: "2026-12-28", distanceKm: 4.2, source: "healthkit", updatedAt: "2026-12-28T00:00:00.000Z" }],
            usr_partner: [{ recordedDate: "2026-12-28", distanceKm: 3.1, source: "healthkit", updatedAt: "2026-12-28T00:00:00.000Z" }],
          },
        },
      });
      assert.equal(response.status, 200);
      assert.deepEqual(await response.walkingDistanceRepository.listWalkingDistances({ userId: "usr_me" }), []);
      assert.equal((await response.walkingDistanceRepository.listWalkingDistances({ userId: "usr_partner" })).length, 1);
    });

    it("ケース2：アカウント削除を始めたとき、本人の歩行距離を消すことを確認する", async () => {
      const response = await requestDeleteAccount({
        userId: "usr_me",
        requestKey: VALID_REQUEST_KEY,
        walkingSeed: {
          mapWalkingDistancesByUserId: {
            usr_me: [{ recordedDate: "2026-12-28", distanceKm: 4.2, source: "healthkit", updatedAt: "2026-12-28T00:00:00.000Z" }],
            usr_partner: [{ recordedDate: "2026-12-28", distanceKm: 3.1, source: "healthkit", updatedAt: "2026-12-28T00:00:00.000Z" }],
          },
        },
      });
      assert.equal(response.status, 202);
      assert.deepEqual(await response.walkingDistanceRepository.listWalkingDistances({ userId: "usr_me" }), []);
      assert.equal((await response.walkingDistanceRepository.listWalkingDistances({ userId: "usr_partner" })).length, 1);
    });
  });
});
