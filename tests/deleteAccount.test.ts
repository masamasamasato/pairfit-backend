import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { OTHER_REQUEST_KEY, VALID_REQUEST_KEY, requestDeleteAccount } from "./helpers/account";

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
});
