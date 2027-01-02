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
      upload_url: "https://upload.example.com/spots/pair_01/spot_new/photo_file01.jpg?X-Amz-Expires=900&Content-Type=image%2Fjpeg",
    };
    it("ケース1：写真の image/jpeg とスポットIDを指定したとき、201 で自ペア配下の署名付きURLを返すことを確認する", async () => {
      const response = await requestCreatePresignedUpload(inputData1);
      assert.equal(response.status, expectedOutput1.status);
      assert.equal(response.body.method, expectedOutput1.method);
      assert.equal(response.body.s3_key, expectedOutput1.s3_key);
      assert.equal(response.body.expires_in_sec, expectedOutput1.expires_in_sec);
      assert.equal(response.body.headers["Content-Type"], "image/jpeg");
      assert.equal(response.body.upload_url, expectedOutput1.upload_url);
      assert.equal(await response.deletionRepository.findPhotoKeyOwner({ s3Key: expectedOutput1.s3_key }), "usr_me");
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
    const inputData4 = { body: { media_type: "photo", content_type: "image/jpeg", spot_id: "spot_123e4567-e89b-12d3-a456-426614174000" } }; // スポット登録で生成される UUID 形式の ID
    const expectedOutput4 = { status: 201, s3_key: "spots/pair_01/spot_123e4567-e89b-12d3-a456-426614174000/photo_file01.jpg" };
    it("ケース4：ハイフン付きのスポットIDを指定したとき、201 でそのIDを含む S3 キーを返すことを確認する", async () => {
      const response = await requestCreatePresignedUpload(inputData4);
      assert.equal(response.status, expectedOutput4.status);
      assert.equal(response.body.s3_key, expectedOutput4.s3_key);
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

    const inputData4 = { body: { media_type: "photo" } }; // content_type 省略
    const expectedOutput4 = { status: 400, code: "INVALID_REQUEST" };
    it("ケース4：content_type がないとき、400 INVALID_REQUEST を返すことを確認する", async () => {
      const response = await requestCreatePresignedUpload(inputData4);
      assert.equal(response.status, expectedOutput4.status);
      assert.equal(response.body.code, expectedOutput4.code);
    });

    const inputData5 = { body: { media_type: "photo", content_type: 123 } }; // content_type が数値
    const expectedOutput5 = { status: 400, code: "INVALID_REQUEST" };
    it("ケース5：content_type が文字列でないとき、400 INVALID_REQUEST を返すことを確認する", async () => {
      const response = await requestCreatePresignedUpload(inputData5);
      assert.equal(response.status, expectedOutput5.status);
      assert.equal(response.body.code, expectedOutput5.code);
    });

    const inputData6 = { body: { media_type: "photo", content_type: "image/jpeg", spot_id: "" } }; // 空文字
    const expectedOutput6 = { status: 400, code: "INVALID_REQUEST" };
    it("ケース6：spot_id が空文字のとき、400 INVALID_REQUEST を返すことを確認する", async () => {
      const response = await requestCreatePresignedUpload(inputData6);
      assert.equal(response.status, expectedOutput6.status);
      assert.equal(response.body.code, expectedOutput6.code);
    });

    const inputData7 = { body: { media_type: "photo", content_type: "image/jpeg", spot_id: "a".repeat(65) } }; // 65文字
    const expectedOutput7 = { status: 400, code: "INVALID_REQUEST" };
    it("ケース7：spot_id が65文字のとき、400 INVALID_REQUEST を返すことを確認する", async () => {
      const response = await requestCreatePresignedUpload(inputData7);
      assert.equal(response.status, expectedOutput7.status);
      assert.equal(response.body.code, expectedOutput7.code);
    });

    const inputData8 = { body: { media_type: "photo", content_type: "image/jpeg", spot_id: 123 } }; // 数値
    const expectedOutput8 = { status: 400, code: "INVALID_REQUEST" };
    it("ケース8：spot_id が文字列でないとき、400 INVALID_REQUEST を返すことを確認する", async () => {
      const response = await requestCreatePresignedUpload(inputData8);
      assert.equal(response.status, expectedOutput8.status);
      assert.equal(response.body.code, expectedOutput8.code);
    });

    const inputData9 = { body: { media_type: "photo", content_type: "image/jpeg", spot_id: "a.b" } }; // 許可しない文字 .
    const expectedOutput9 = { status: 400, code: "INVALID_REQUEST" };
    it("ケース9：spot_id に . を含むとき、400 INVALID_REQUEST を返すことを確認する", async () => {
      const response = await requestCreatePresignedUpload(inputData9);
      assert.equal(response.status, expectedOutput9.status);
      assert.equal(response.body.code, expectedOutput9.code);
    });

    const inputData10 = { body: { media_type: "photo", content_type: "image/jpeg", spot_id: "a/b" } }; // 許可しない文字 /
    const expectedOutput10 = { status: 400, code: "INVALID_REQUEST" };
    it("ケース10：spot_id に / を含むとき、400 INVALID_REQUEST を返すことを確認する", async () => {
      const response = await requestCreatePresignedUpload(inputData10);
      assert.equal(response.status, expectedOutput10.status);
      assert.equal(response.body.code, expectedOutput10.code);
    });

    const inputData11 = { body: { media_type: "photo", content_type: "image/jpeg", spot_id: "a" } }; // 1文字
    const expectedOutput11 = { status: 201, s3_key: "spots/pair_01/a/photo_file01.jpg" };
    it("ケース11：spot_id が1文字のとき、201 でそのスポット配下の S3 キーを返すことを確認する", async () => {
      const response = await requestCreatePresignedUpload(inputData11);
      assert.equal(response.status, expectedOutput11.status);
      assert.equal(response.body.s3_key, expectedOutput11.s3_key);
    });

    const inputData12 = { body: { media_type: "photo", content_type: "image/jpeg", spot_id: "a".repeat(63) } }; // 63文字
    const expectedOutput12 = { status: 201, s3_key: "spots/pair_01/aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa/photo_file01.jpg" };
    it("ケース12：spot_id が63文字のとき、201 でそのスポット配下の S3 キーを返すことを確認する", async () => {
      const response = await requestCreatePresignedUpload(inputData12);
      assert.equal(response.status, expectedOutput12.status);
      assert.equal(response.body.s3_key, expectedOutput12.s3_key);
    });

    const inputData13 = { body: { media_type: "photo", content_type: "image/jpeg", spot_id: "a".repeat(64) } }; // 64文字
    const expectedOutput13 = { status: 201, s3_key: "spots/pair_01/aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa/photo_file01.jpg" };
    it("ケース13：spot_id が64文字のとき、201 でそのスポット配下の S3 キーを返すことを確認する", async () => {
      const response = await requestCreatePresignedUpload(inputData13);
      assert.equal(response.status, expectedOutput13.status);
      assert.equal(response.body.s3_key, expectedOutput13.s3_key);
    });

    const inputData14 = { body: { media_type: "photo", content_type: "image/jpeg", spot_id: null } }; // null
    const expectedOutput14 = { status: 201, s3_key: "spots/pair_01/temp/photo_file01.jpg" };
    it("ケース14：spot_id が null のとき、201 で temp 配下の S3 キーを返すことを確認する", async () => {
      const response = await requestCreatePresignedUpload(inputData14);
      assert.equal(response.status, expectedOutput14.status);
      assert.equal(response.body.s3_key, expectedOutput14.s3_key);
    });

    const inputData15 = { rawBody: "{invalid" };
    const expectedOutput15 = { status: 400, code: "INVALID_REQUEST" };
    it("ケース15：本文が不正な JSON のとき、400 INVALID_REQUEST を返すことを確認する", async () => {
      const response = await requestCreatePresignedUpload(inputData15);
      assert.equal(response.status, expectedOutput15.status);
      assert.equal(response.body.code, expectedOutput15.code);
    });

    const inputData16 = { body: { content_type: "image/jpeg" } };
    const expectedOutput16 = { status: 400, code: "INVALID_REQUEST" };
    it("ケース16：media_type がないとき、400 INVALID_REQUEST を返すことを確認する", async () => {
      const response = await requestCreatePresignedUpload(inputData16);
      assert.equal(response.status, expectedOutput16.status);
      assert.equal(response.body.code, expectedOutput16.code);
    });

    const inputData17 = { body: { media_type: "audio", content_type: "image/jpeg" } };
    const expectedOutput17 = { status: 400, code: "INVALID_REQUEST" };
    it("ケース17：media_type が photo・video 以外のとき、400 INVALID_REQUEST を返すことを確認する", async () => {
      const response = await requestCreatePresignedUpload(inputData17);
      assert.equal(response.status, expectedOutput17.status);
      assert.equal(response.body.code, expectedOutput17.code);
    });

    const inputData18 = { body: { media_type: "video", content_type: "image/jpeg" } };
    const expectedOutput18 = { status: 400, code: "UNSUPPORTED_CONTENT_TYPE" };
    it("ケース18：media_type が video なのに image/jpeg を指定したとき、400 UNSUPPORTED_CONTENT_TYPE を返すことを確認する", async () => {
      const response = await requestCreatePresignedUpload(inputData18);
      assert.equal(response.status, expectedOutput18.status);
      assert.equal(response.body.code, expectedOutput18.code);
    });

    const inputData19 = { body: { media_type: "photo", content_type: "image/png", spot_id: "spot_new" } };
    const expectedOutput19 = { status: 201, s3_key: "spots/pair_01/spot_new/photo_file01.png", contentType: "image/png" };
    it("ケース19：写真の image/png を指定したとき、201 で .png の S3 キーと Content-Type image/png を返すことを確認する", async () => {
      const response = await requestCreatePresignedUpload(inputData19);
      assert.equal(response.status, expectedOutput19.status);
      assert.equal(response.body.s3_key, expectedOutput19.s3_key);
      assert.equal(response.body.headers["Content-Type"], expectedOutput19.contentType);
    });

    const inputData20 = { body: { media_type: "video", content_type: "video/quicktime", spot_id: "spot_new" } };
    const expectedOutput20 = { status: 201, s3_key: "spots/pair_01/spot_new/video_file01.mov", contentType: "video/quicktime" };
    it("ケース20：動画の video/quicktime を指定したとき、201 で .mov の S3 キーと Content-Type video/quicktime を返すことを確認する", async () => {
      const response = await requestCreatePresignedUpload(inputData20);
      assert.equal(response.status, expectedOutput20.status);
      assert.equal(response.body.s3_key, expectedOutput20.s3_key);
      assert.equal(response.body.headers["Content-Type"], expectedOutput20.contentType);
    });

    const inputData21 = { userId: "usr_partner", body: { media_type: "photo", content_type: "image/jpeg" } }; // 同じペアのパートナー
    const expectedOutput21 = { status: 201, s3_key: "spots/pair_01/temp/photo_file01.jpg" };
    it("ケース21：同じペアのパートナーが発行したとき、共有するペア配下の S3 キーになることを確認する", async () => {
      const response = await requestCreatePresignedUpload(inputData21);
      assert.equal(response.status, expectedOutput21.status);
      assert.equal(response.body.s3_key, expectedOutput21.s3_key);
    });

    const inputData22 = {
      userId: "usr_solo_1",
      body: { media_type: "photo", content_type: "image/jpeg" },
      seed: {
        listUsers: [{ userId: "usr_solo_1", name: "まさと", gender: "male" as const, colorCode: "#3A668C" as const, heightCm: 170, targetWeightKg: 60, pairId: null }],
        mapSpotsByScopeId: {},
      },
    };
    const expectedOutput22 = { status: 201, s3_key: "spots/usr_solo_1/temp/photo_file01.jpg" };
    it("ケース22：未連携のユーザーが発行したとき、本人ID配下の S3 キーになることを確認する", async () => {
      const response = await requestCreatePresignedUpload(inputData22);
      assert.equal(response.status, expectedOutput22.status);
      assert.equal(response.body.s3_key, expectedOutput22.s3_key);
    });

    const inputData23 = {}; // 本文なし
    const expectedOutput23 = { status: 400, code: "INVALID_REQUEST" };
    it("ケース23：本文がないとき、400 INVALID_REQUEST を返すことを確認する", async () => {
      const response = await requestCreatePresignedUpload(inputData23);
      assert.equal(response.status, expectedOutput23.status);
      assert.equal(response.body.code, expectedOutput23.code);
    });

    const inputData24 = { body: { media_type: 123, content_type: "image/jpeg" } }; // media_type が数値
    const expectedOutput24 = { status: 400, code: "INVALID_REQUEST" };
    it("ケース24：media_type が文字列でないとき、400 INVALID_REQUEST を返すことを確認する", async () => {
      const response = await requestCreatePresignedUpload(inputData24);
      assert.equal(response.status, expectedOutput24.status);
      assert.equal(response.body.code, expectedOutput24.code);
    });
  });
});
