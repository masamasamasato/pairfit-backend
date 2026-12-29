import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { requestGetWalk } from "./helpers/walk";

describe("散歩詳細取得", () => {
  describe("認証", () => {
    const inputData1 = { userId: undefined, walkId: "walk_new" };
    const expectedOutput1 = { status: 401, code: "UNAUTHORIZED" };
    it("ケース1：認証情報がないとき、401 UNAUTHORIZED を返すことを確認する", async () => {
      const response = await requestGetWalk(inputData1);
      assert.equal(response.status, expectedOutput1.status);
      assert.equal(response.body.code, expectedOutput1.code);
    });
  });

  describe("散歩詳細の取得と認可", () => {
    const inputData1 = { walkId: "walk_new" }; // 3450m / 2520s = 730 sec/km
    const expectedOutput1 = { status: 200, walk_id: "walk_new", average_pace_sec_per_km: 730, spot_count: 1 };
    it("ケース1：本人の散歩IDを指定したとき、平均ペースと紐づくスポット詳細を返すことを確認する", async () => {
      const response = await requestGetWalk(inputData1);
      assert.equal(response.status, expectedOutput1.status);
      assert.equal(response.body.walk_id, expectedOutput1.walk_id);
      assert.equal(response.body.average_pace_sec_per_km, expectedOutput1.average_pace_sec_per_km);
      assert.equal(response.body.spot_count, expectedOutput1.spot_count);
      assert.equal(response.body.spots[0].media.length, 2);
      assert.equal(response.body.spots[0].media[0].media_type, "video");
      assert.equal(response.body.spots[0].media[1].media_type, "photo");
    });

    const inputData2 = { walkId: "walk_missing" };
    const expectedOutput2 = { status: 404, code: "WALK_NOT_FOUND" };
    it("ケース2：存在しない散歩IDを指定したとき、404 WALK_NOT_FOUND を返すことを確認する", async () => {
      const response = await requestGetWalk(inputData2);
      assert.equal(response.status, expectedOutput2.status);
      assert.equal(response.body.code, expectedOutput2.code);
    });

    const inputData3 = { userId: "usr_other", walkId: "walk_new" }; // 他ユーザーの散歩ID
    const expectedOutput3 = { status: 404, code: "WALK_NOT_FOUND" };
    it("ケース3：他ユーザーの散歩IDを指定したとき、閲覧できず 404 WALK_NOT_FOUND を返すことを確認する", async () => {
      const response = await requestGetWalk(inputData3);
      assert.equal(response.status, expectedOutput3.status);
      assert.equal(response.body.code, expectedOutput3.code);
    });

    const inputData4 = { walkId: "   " };
    const expectedOutput4 = { status: 400, code: "INVALID_REQUEST" };
    it("ケース4：散歩IDが空のとき、400 INVALID_REQUEST を返すことを確認する", async () => {
      const response = await requestGetWalk(inputData4);
      assert.equal(response.status, expectedOutput4.status);
      assert.equal(response.body.code, expectedOutput4.code);
    });
  });
});
