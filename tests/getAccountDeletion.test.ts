import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { requestGetAccountDeletion, validTestJwt } from "./helpers/account";

const pendingJob = {
  deletionId: "del_fixed",
  userId: "usr_me",
  deletionReceipt: "rcpt_7f3c9a1e5b8d2f4a6c0e9b1d3f5a7c9",
  status: "pending" as const,
  deletionStarted: true,
  listRequestKeys: ["req_7f3c9a1e5b8d2f4a6c0e9b1d3f5a7c9e"],
  appleRefreshToken: null,
  appleRevoked: false,
  startedAt: "2026-12-28T00:00:00.000Z",
  completedAt: null,
  lastUploadExpiresAt: null,
  dataDeleted: true,
};

describe("アカウント削除の状態取得", () => {
  describe("認証", () => {
    const inputData1 = { userId: undefined };
    const expectedOutput1 = { status: 401, code: "UNAUTHORIZED" };
    it("ケース1：JWT も receipt もないとき、401 UNAUTHORIZED を返すことを確認する", async () => {
      const response = await requestGetAccountDeletion(inputData1);
      assert.equal(response.status, expectedOutput1.status);
      assert.equal(response.body.code, expectedOutput1.code);
    });

    const inputData2 = { userId: "usr_me", deletionReceipt: "short" };
    it("ケース2：形式が不正な receipt のとき、401 UNAUTHORIZED を返すことを確認する", async () => {
      const response = await requestGetAccountDeletion(inputData2);
      assert.equal(response.status, 401);
      assert.equal(response.body.code, "UNAUTHORIZED");
    });

    const inputData3 = { userId: "usr_me", deletionReceipt: "rcpt_missingmissingmissingmissingmiss" };
    it("ケース3：存在しない receipt のとき、401 UNAUTHORIZED を返すことを確認する", async () => {
      const response = await requestGetAccountDeletion(inputData3);
      assert.equal(response.status, 401);
      assert.equal(response.body.code, "UNAUTHORIZED");
    });
  });

  describe("状態", () => {
    const inputData1 = { userId: "usr_me" };
    const expectedOutput1 = { status: 404, code: "ACCOUNT_DELETION_NOT_FOUND" };
    it("ケース1：JWT で照会してジョブがないとき、404 ACCOUNT_DELETION_NOT_FOUND を返すことを確認する", async () => {
      const response = await requestGetAccountDeletion(inputData1);
      assert.equal(response.status, expectedOutput1.status);
      assert.equal(response.body.code, expectedOutput1.code);
    });

    const inputData2 = { userId: "usr_me", seed: { listJobs: [pendingJob] } };
    it("ケース2：削除中のジョブを JWT で照会したとき、receipt を含めず状態を返すことを確認する", async () => {
      const response = await requestGetAccountDeletion(inputData2);
      assert.equal(response.status, 200);
      assert.equal(response.cacheControl, "no-store");
      assert.equal(response.body.deletion_id, "del_fixed");
      assert.equal(response.body.status, "pending");
      assert.equal(response.body.deletion_started, true);
      assert.equal(response.body.deletion_receipt, undefined);
    });

    const inputData3 = {
      userId: undefined,
      deletionReceipt: pendingJob.deletionReceipt,
      seed: { listJobs: [pendingJob] },
    };
    it("ケース3：receipt で照会したとき、JWT がなくても状態を返すことを確認する", async () => {
      const response = await requestGetAccountDeletion(inputData3);
      assert.equal(response.status, 200);
      assert.equal(response.body.status, "pending");
    });

    const inputData4 = {
      userId: "usr_me",
      now: new Date("2026-12-28T00:30:00.000Z"),
      seed: { listJobs: [pendingJob] },
    };
    it("ケース4：削除開始から 1800 秒たったとき、completed を返すことを確認する", async () => {
      const response = await requestGetAccountDeletion(inputData4);
      assert.equal(response.status, 200);
      assert.equal(response.body.status, "completed");
    });

    const inputData5 = {
      userId: "usr_me",
      seed: {
        listDeletedAccounts: [{ userId: "usr_me", completedAt: "2026-12-28T00:30:00.000Z" }],
      },
    };
    it("ケース5：削除完了後に JWT で照会したとき、401 ACCOUNT_DELETED を返すことを確認する", async () => {
      const response = await requestGetAccountDeletion(inputData5);
      assert.equal(response.status, 401);
      assert.equal(response.body.code, "ACCOUNT_DELETED");
    });

    const inputData6 = {
      userId: undefined,
      deletionReceipt: pendingJob.deletionReceipt,
      now: new Date("2027-01-05T00:30:01.000Z"),
      seed: {
        listJobs: [{
          ...pendingJob,
          status: "completed" as const,
          completedAt: "2026-12-28T00:30:00.000Z",
        }],
      },
    };
    it("ケース6：完了から 7 日を過ぎた receipt のとき、401 ACCOUNT_DELETED を返すことを確認する", async () => {
      const response = await requestGetAccountDeletion(inputData6);
      assert.equal(response.status, 401);
      assert.equal(response.body.code, "ACCOUNT_DELETED");
    });

    const inputData7 = {
      authorization: `Bearer ${validTestJwt()}`,
      seed: { listJobs: [pendingJob] },
    };
    it("ケース7：API Gateway の認証がなくても、正しい JWT なら削除状態を返すことを確認する", async () => {
      const response = await requestGetAccountDeletion(inputData7);
      assert.equal(response.status, 200);
      assert.equal(response.body.deletion_id, "del_fixed");
    });

    const inputData8 = {
      userId: "usr_me",
      now: new Date("2026-12-28T00:30:00.000Z"),
      seed: {
        listJobs: [{
          ...pendingJob,
          status: "failed" as const,
          dataDeleted: false,
        }],
      },
    };
    it("ケース8：データ削除が済んでいない failed ジョブを 30 分後に照会したとき、completed にしないことを確認する", async () => {
      const response = await requestGetAccountDeletion(inputData8);
      assert.equal(response.status, 200);
      assert.equal(response.body.status, "failed");
    });

    const inputData9 = {
      authorization: `Bearer ${validTestJwt("usr_me", { exp: Math.floor(new Date("2026-12-28T09:00:00+09:00").getTime() / 1000) - 1 })}`,
      seed: { listDeletedAccounts: [{ userId: "usr_me", completedAt: "2026-12-28T00:30:00.000Z" }] },
    };
    it("ケース9：削除済みアカウントを期限切れでも署名が正しい JWT で照会したとき、401 ACCOUNT_DELETED を返すことを確認する", async () => {
      const response = await requestGetAccountDeletion(inputData9);
      assert.equal(response.status, 401);
      assert.equal(response.body.code, "ACCOUNT_DELETED");
    });

    const inputData10 = {
      authorization: `Bearer ${validTestJwt("usr_me", { exp: Math.floor(new Date("2026-12-28T09:00:00+09:00").getTime() / 1000) - 1 })}`,
      seed: { listJobs: [pendingJob] },
    };
    it("ケース10：未削除の利用者を期限切れ JWT で照会したとき、401 UNAUTHORIZED を返すことを確認する", async () => {
      const response = await requestGetAccountDeletion(inputData10);
      assert.equal(response.status, 401);
      assert.equal(response.body.code, "UNAUTHORIZED");
    });
  });
});
