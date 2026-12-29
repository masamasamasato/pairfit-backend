import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { requestCreateSpot } from "./helpers/spot";

const VALID_SPOT_BODY = {
  name: "皇居のベンチ",
  lat: 35.6852,
  lng: 139.7528,
  memo: "休憩にぴったり",
  walk_id: "walk_1",
  photo_s3_keys: ["spots/pair_01/spot_created_01/photo_01.jpg"],
};

describe("スポット登録", () => {
  describe("認証", () => {
    const inputData1 = { userId: undefined, body: VALID_SPOT_BODY };
    const expectedOutput1 = { status: 401, code: "UNAUTHORIZED" };
    it("ケース1：認証情報がないとき、401 UNAUTHORIZED を返すことを確認する", async () => {
      const response = await requestCreateSpot(inputData1);
      assert.equal(response.status, expectedOutput1.status);
      assert.equal(response.body.code, expectedOutput1.code);
    });
  });

  describe("登録と境界値", () => {
    const inputData1 = { body: VALID_SPOT_BODY };
    const expectedOutput1 = { status: 201, spot_id: "spot_created_01", created_by_user_id: "usr_me" };
    it("ケース1：有効なスポットを登録したとき、201 とメディアURL付きのスポットを返すことを確認する", async () => {
      const response = await requestCreateSpot(inputData1);
      assert.equal(response.status, expectedOutput1.status);
      assert.equal(response.body.spot_id, expectedOutput1.spot_id);
      assert.equal(response.body.created_by_user_id, expectedOutput1.created_by_user_id);
      assert.equal(response.body.media[0].url, "https://cdn.example.com/spots/pair_01/spot_created_01/photo_01.jpg");
    });

    const inputData2 = { body: { name: "あ".repeat(40), lat: -90, lng: 180 } }; // 名称40文字・緯度経度境界
    const expectedOutput2 = { status: 201 };
    it("ケース2：名称が40文字で緯度 -90・経度 180 の境界値のとき、登録に成功することを確認する", async () => {
      const response = await requestCreateSpot(inputData2);
      assert.equal(response.status, expectedOutput2.status);
    });
  });

  describe("不正値と他ペアS3キーの拒否", () => {
    const inputData1 = { body: { ...VALID_SPOT_BODY, name: "あ".repeat(41) } }; // 41文字
    const expectedOutput1 = { status: 400, code: "INVALID_REQUEST" };
    it("ケース1：名称が41文字のとき、400 INVALID_REQUEST を返すことを確認する", async () => {
      const response = await requestCreateSpot(inputData1);
      assert.equal(response.status, expectedOutput1.status);
      assert.equal(response.body.code, expectedOutput1.code);
    });

    const inputData2 = { body: { ...VALID_SPOT_BODY, lat: 90.1 } }; // 緯度範囲外
    const expectedOutput2 = { status: 400, code: "INVALID_REQUEST" };
    it("ケース2：緯度が 90.1 のとき、400 INVALID_REQUEST を返すことを確認する", async () => {
      const response = await requestCreateSpot(inputData2);
      assert.equal(response.status, expectedOutput2.status);
      assert.equal(response.body.code, expectedOutput2.code);
    });

    const inputData3 = { body: { ...VALID_SPOT_BODY, photo_s3_keys: ["spots/pair_02/spot_other/photo.jpg"] } }; // 他ペアのS3キー
    const expectedOutput3 = { status: 400, code: "INVALID_REQUEST" };
    it("ケース3：他ペアの S3 キーを指定したとき、400 INVALID_REQUEST で拒否することを確認する", async () => {
      const response = await requestCreateSpot(inputData3);
      assert.equal(response.status, expectedOutput3.status);
      assert.equal(response.body.code, expectedOutput3.code);
    });

    const inputData4 = { body: { ...VALID_SPOT_BODY, photo_s3_keys: ["spots/pair_01/../pair_02/photo.jpg"] } }; // パストラバーサル
    const expectedOutput4 = { status: 400, code: "INVALID_REQUEST" };
    it("ケース4：S3 キーに .. を含むとき、400 INVALID_REQUEST で拒否することを確認する", async () => {
      const response = await requestCreateSpot(inputData4);
      assert.equal(response.status, expectedOutput4.status);
      assert.equal(response.body.code, expectedOutput4.code);
    });

    const inputData5 = { body: { ...VALID_SPOT_BODY, photo_s3_keys: ["spots/pair_01/%2e%2e/pair_02/photo.jpg"] } }; // エンコードされたパス遡行
    const expectedOutput5 = { status: 400, code: "INVALID_REQUEST" };
    it("ケース5：S3 キーに %2e%2e を含むとき、400 INVALID_REQUEST で拒否することを確認する", async () => {
      const response = await requestCreateSpot(inputData5);
      assert.equal(response.status, expectedOutput5.status);
      assert.equal(response.body.code, expectedOutput5.code);
    });

    const inputData6 = { body: { ...VALID_SPOT_BODY, name: "🌸".repeat(21) } }; // サロゲートペア21文字（UTF-16長42）
    const expectedOutput6 = { status: 201 };
    it("ケース6：絵文字21文字のスポット名を指定したとき、コードポイント数40文字以内として登録できることを確認する", async () => {
      const response = await requestCreateSpot(inputData6);
      assert.equal(response.status, expectedOutput6.status);
    });

    const inputData7 = { body: { ...VALID_SPOT_BODY, name: "あ".repeat(40) + " " } }; // 40文字＋空白で41文字
    const expectedOutput7 = { status: 400, code: "INVALID_REQUEST" };
    it("ケース7：40文字の名称に空白を足して41文字になったとき、400 INVALID_REQUEST を返すことを確認する", async () => {
      const response = await requestCreateSpot(inputData7);
      assert.equal(response.status, expectedOutput7.status);
      assert.equal(response.body.code, expectedOutput7.code);
    });
  });
});
