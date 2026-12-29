import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { requestCreatePresignedUpload } from "./helpers/media";

describe("メディアアップロード用URL発行", () => {
  describe("認証", () => {
    const inputData1 = { userId: undefined, body: { media_type: "photo", content_type: "image/jpeg" } };
    const expectedOutput1 = { status: 401, code: "UNAUTHORIZED" };
    it("ケース1：認証情報がないとき、401 UNAUTHORIZED を返すことを確認する", async () => {
      const response = await requestCreatePresignedUpload(inputData1);
      assert.equal(response.status, expectedOutput1.status);
      assert.equal(response.body.code, expectedOutput1.code);
    });
  });

  describe("写真・動画のURL発行と範囲分離", () => {
    const inputData1 = { body: { media_type: "photo", content_type: "image/jpeg", spot_id: "spot_new" } };
    const expectedOutput1 = {
      status: 201,
      method: "PUT",
      s3_key: "spots/pair_01/spot_new/photo_file01.jpg",
      expires_in_sec: 900,
    };
    it("ケース1：写真の image/jpeg とスポットIDを指定したとき、201 で自ペア配下の署名付きURLを返すことを確認する", async () => {
      const response = await requestCreatePresignedUpload(inputData1);
      assert.equal(response.status, expectedOutput1.status);
      assert.equal(response.body.method, expectedOutput1.method);
      assert.equal(response.body.s3_key, expectedOutput1.s3_key);
      assert.equal(response.body.expires_in_sec, expectedOutput1.expires_in_sec);
      assert.equal(response.body.headers["Content-Type"], "image/jpeg");
    });

    const inputData2 = { body: { media_type: "video", content_type: "video/mp4" } }; // spot_id 省略
    const expectedOutput2 = { status: 201, s3_key: "spots/pair_01/temp/video_file01.mp4" };
    it("ケース2：動画の video/mp4 で spot_id を省略したとき、temp 配下の S3 キーで発行することを確認する", async () => {
      const response = await requestCreatePresignedUpload(inputData2);
      assert.equal(response.status, expectedOutput2.status);
      assert.equal(response.body.s3_key, expectedOutput2.s3_key);
    });

    const inputData3 = { userId: "usr_other", body: { media_type: "photo", content_type: "image/heic" } }; // 別ペアユーザー
    const expectedOutput3 = { status: 201, s3_key: "spots/pair_02/temp/photo_file01.heic" };
    it("ケース3：別ペアのユーザーが発行したとき、自分のペア配下の S3 キーになることを確認する", async () => {
      const response = await requestCreatePresignedUpload(inputData3);
      assert.equal(response.status, expectedOutput3.status);
      assert.equal(response.body.s3_key, expectedOutput3.s3_key);
    });
  });

  describe("未対応形式と不正なスポットID", () => {
    const inputData1 = { body: { media_type: "photo", content_type: "image/gif" } };
    const expectedOutput1 = { status: 400, code: "UNSUPPORTED_CONTENT_TYPE" };
    it("ケース1：未対応の Content-Type（image/gif）を指定したとき、400 UNSUPPORTED_CONTENT_TYPE を返すことを確認する", async () => {
      const response = await requestCreatePresignedUpload(inputData1);
      assert.equal(response.status, expectedOutput1.status);
      assert.equal(response.body.code, expectedOutput1.code);
    });

    const inputData2 = { body: { media_type: "photo", content_type: "video/mp4" } }; // 種別と形式の不一致
    const expectedOutput2 = { status: 400, code: "UNSUPPORTED_CONTENT_TYPE" };
    it("ケース2：media_type が photo なのに video/mp4 を指定したとき、400 UNSUPPORTED_CONTENT_TYPE を返すことを確認する", async () => {
      const response = await requestCreatePresignedUpload(inputData2);
      assert.equal(response.status, expectedOutput2.status);
      assert.equal(response.body.code, expectedOutput2.code);
    });

    const inputData3 = { body: { media_type: "photo", content_type: "image/png", spot_id: "../pair_02" } }; // パストラバーサル
    const expectedOutput3 = { status: 400, code: "INVALID_REQUEST" };
    it("ケース3：spot_id に .. や / を含むとき、400 INVALID_REQUEST を返すことを確認する", async () => {
      const response = await requestCreatePresignedUpload(inputData3);
      assert.equal(response.status, expectedOutput3.status);
      assert.equal(response.body.code, expectedOutput3.code);
    });
  });
});
