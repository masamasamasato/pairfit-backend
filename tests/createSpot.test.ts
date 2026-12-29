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
    const expectedOutput1 = {
      status: 201,
      spot: {
        spot_id: "spot_created_01",
        name: "皇居のベンチ",
        lat: 35.6852,
        lng: 139.7528,
        memo: "休憩にぴったり",
        walk_id: "walk_1",
        created_by_user_id: "usr_me",
        created_at: "2026-12-28T09:00:00.000Z",
        media: [
          { s3_key: "spots/pair_01/spot_created_01/photo_01.jpg", media_type: "photo", url: "https://cdn.example.com/spots/pair_01/spot_created_01/photo_01.jpg" },
        ],
      },
      listPairSpotIds: ["spot_created_01", "spot_new", "spot_old"],
      listOtherSpotIds: ["spot_other"],
    };
    it("ケース1：有効なスポットを登録したとき、201 とメディアURL付きのスポットを返し自分のペアにだけ保存されることを確認する", async () => {
      const response = await requestCreateSpot(inputData1);
      assert.equal(response.status, expectedOutput1.status);
      assert.deepEqual(response.body, expectedOutput1.spot);
      const listPairSpots = await response.repository.listSpotsByScope({ scopeId: "pair_01" });
      assert.deepEqual(listPairSpots.map((spot) => spot.spotId).sort(), expectedOutput1.listPairSpotIds);
      const saved = listPairSpots.find((spot) => spot.spotId === "spot_created_01");
      assert.equal(saved?.name, expectedOutput1.spot.name);
      assert.deepEqual(saved?.listPhotoS3Keys, ["spots/pair_01/spot_created_01/photo_01.jpg"]);
      const listOtherSpots = await response.repository.listSpotsByScope({ scopeId: "pair_02" });
      assert.deepEqual(listOtherSpots.map((spot) => spot.spotId), expectedOutput1.listOtherSpotIds);
    });

    const inputData2 = { body: { name: "あ".repeat(40), lat: -90, lng: 180 } }; // 名称40文字・緯度経度境界
    const expectedOutput2 = { status: 201 };
    it("ケース2：名称が40文字で緯度 -90・経度 180 の境界値のとき、登録に成功することを確認する", async () => {
      const response = await requestCreateSpot(inputData2);
      assert.equal(response.status, expectedOutput2.status);
    });

    const inputData3 = { body: { name: "  皇居のベンチ  ", lat: 90, lng: -180 } }; // 緯度上限・経度下限、名称の前後に空白
    const expectedOutput3 = { status: 201, name: "皇居のベンチ" };
    it("ケース3：緯度 90・経度 -180 の境界値のとき、登録に成功し名称の前後の空白が除かれることを確認する", async () => {
      const response = await requestCreateSpot(inputData3);
      assert.equal(response.status, expectedOutput3.status);
      assert.equal(response.body.name, expectedOutput3.name);
    });

    // 仕様確認中：メモの上限 500 文字は OpenAPI に記載がない暫定値
    const inputData4 = { body: { ...VALID_SPOT_BODY, memo: "あ".repeat(500) } };
    const expectedOutput4 = { status: 201 };
    it("ケース4：メモが500文字のとき、登録に成功することを確認する", async () => {
      const response = await requestCreateSpot(inputData4);
      assert.equal(response.status, expectedOutput4.status);
    });

    const inputData5 = {
      userId: "usr_solo_1",
      body: { name: "ソロのベンチ", lat: 35.68, lng: 139.76 },
      seed: {
        listUsers: [
          { userId: "usr_solo_1", name: "まさと", gender: "male" as const, colorCode: "#3A668C" as const, heightCm: 170, targetWeightKg: 60, pairId: null },
          { userId: "usr_solo_2", name: "たかし", gender: "male" as const, colorCode: "#3A668C" as const, heightCm: 175, targetWeightKg: 68, pairId: null },
        ],
        mapSpotsByScopeId: {},
      },
    };
    const expectedOutput5 = { status: 201, listMySpotIds: ["spot_created_01"], listOtherSpotIds: [] };
    it("ケース5：未連携のユーザーが登録したとき、本人のスコープにだけ保存され別ユーザーには保存されないことを確認する", async () => {
      const response = await requestCreateSpot(inputData5);
      assert.equal(response.status, expectedOutput5.status);
      const listMySpots = await response.repository.listSpotsByScope({ scopeId: "usr_solo_1" });
      assert.deepEqual(listMySpots.map((spot) => spot.spotId), expectedOutput5.listMySpotIds);
      const listOtherSpots = await response.repository.listSpotsByScope({ scopeId: "usr_solo_2" });
      assert.deepEqual(listOtherSpots.map((spot) => spot.spotId), expectedOutput5.listOtherSpotIds);
    });

    const inputData6 = { userId: "usr_unregistered", body: { name: "未登録のベンチ", lat: 35.68, lng: 139.76 } }; // ユーザー未登録
    const expectedOutput6 = { status: 201, listMySpotIds: ["spot_created_01"] };
    it("ケース6：未登録のユーザーが登録したとき、本人IDのスコープに保存されることを確認する", async () => {
      const response = await requestCreateSpot(inputData6);
      assert.equal(response.status, expectedOutput6.status);
      const listMySpots = await response.repository.listSpotsByScope({ scopeId: "usr_unregistered" });
      assert.deepEqual(listMySpots.map((spot) => spot.spotId), expectedOutput6.listMySpotIds);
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

    const inputData8 = { body: { ...VALID_SPOT_BODY, lat: -90.1 } }; // 緯度下限未満
    const expectedOutput8 = { status: 400, code: "INVALID_REQUEST" };
    it("ケース8：緯度が -90.1 のとき、400 INVALID_REQUEST を返すことを確認する", async () => {
      const response = await requestCreateSpot(inputData8);
      assert.equal(response.status, expectedOutput8.status);
      assert.equal(response.body.code, expectedOutput8.code);
    });

    const inputData9 = { body: { ...VALID_SPOT_BODY, lng: 180.1 } }; // 経度上限超過
    const expectedOutput9 = { status: 400, code: "INVALID_REQUEST" };
    it("ケース9：経度が 180.1 のとき、400 INVALID_REQUEST を返すことを確認する", async () => {
      const response = await requestCreateSpot(inputData9);
      assert.equal(response.status, expectedOutput9.status);
      assert.equal(response.body.code, expectedOutput9.code);
    });

    const inputData10 = { body: { ...VALID_SPOT_BODY, lng: -180.1 } }; // 経度下限未満
    const expectedOutput10 = { status: 400, code: "INVALID_REQUEST" };
    it("ケース10：経度が -180.1 のとき、400 INVALID_REQUEST を返すことを確認する", async () => {
      const response = await requestCreateSpot(inputData10);
      assert.equal(response.status, expectedOutput10.status);
      assert.equal(response.body.code, expectedOutput10.code);
    });

    const inputData11 = { body: { lat: 35.6852, lng: 139.7528 } }; // 名称なし
    const expectedOutput11 = { status: 400, code: "INVALID_REQUEST" };
    it("ケース11：名称がないとき、400 INVALID_REQUEST を返すことを確認する", async () => {
      const response = await requestCreateSpot(inputData11);
      assert.equal(response.status, expectedOutput11.status);
      assert.equal(response.body.code, expectedOutput11.code);
    });

    const inputData12 = { body: { ...VALID_SPOT_BODY, name: "   " } }; // 空白のみ
    const expectedOutput12 = { status: 400, code: "INVALID_REQUEST" };
    it("ケース12：名称が空白のみのとき、400 INVALID_REQUEST を返すことを確認する", async () => {
      const response = await requestCreateSpot(inputData12);
      assert.equal(response.status, expectedOutput12.status);
      assert.equal(response.body.code, expectedOutput12.code);
    });

    const inputData13 = { body: { ...VALID_SPOT_BODY, name: 123 } }; // 名称が数値
    const expectedOutput13 = { status: 400, code: "INVALID_REQUEST" };
    it("ケース13：名称が文字列でないとき、400 INVALID_REQUEST を返すことを確認する", async () => {
      const response = await requestCreateSpot(inputData13);
      assert.equal(response.status, expectedOutput13.status);
      assert.equal(response.body.code, expectedOutput13.code);
    });

    const inputData14 = { body: { ...VALID_SPOT_BODY, lat: "35.6852" } }; // 緯度が文字列
    const expectedOutput14 = { status: 400, code: "INVALID_REQUEST" };
    it("ケース14：緯度が数値でないとき、400 INVALID_REQUEST を返すことを確認する", async () => {
      const response = await requestCreateSpot(inputData14);
      assert.equal(response.status, expectedOutput14.status);
      assert.equal(response.body.code, expectedOutput14.code);
    });

    const inputData15 = { body: { ...VALID_SPOT_BODY, lng: null } }; // 経度が null
    const expectedOutput15 = { status: 400, code: "INVALID_REQUEST" };
    it("ケース15：経度が数値でないとき、400 INVALID_REQUEST を返すことを確認する", async () => {
      const response = await requestCreateSpot(inputData15);
      assert.equal(response.status, expectedOutput15.status);
      assert.equal(response.body.code, expectedOutput15.code);
    });

    const inputData16 = {}; // 本文なし
    const expectedOutput16 = { status: 400, code: "INVALID_REQUEST" };
    it("ケース16：本文がないとき、400 INVALID_REQUEST を返すことを確認する", async () => {
      const response = await requestCreateSpot(inputData16);
      assert.equal(response.status, expectedOutput16.status);
      assert.equal(response.body.code, expectedOutput16.code);
    });

    const inputData17 = { rawBody: "not-json" }; // 不正な JSON
    const expectedOutput17 = { status: 400, code: "INVALID_REQUEST" };
    it("ケース17：本文が不正な JSON のとき、400 INVALID_REQUEST を返すことを確認する", async () => {
      const response = await requestCreateSpot(inputData17);
      assert.equal(response.status, expectedOutput17.status);
      assert.equal(response.body.code, expectedOutput17.code);
    });

    const inputData18 = { body: { ...VALID_SPOT_BODY, walk_id: 123 } }; // walk_id が数値
    const expectedOutput18 = { status: 400, code: "INVALID_REQUEST" };
    it("ケース18：walk_id が文字列でないとき、400 INVALID_REQUEST を返すことを確認する", async () => {
      const response = await requestCreateSpot(inputData18);
      assert.equal(response.status, expectedOutput18.status);
      assert.equal(response.body.code, expectedOutput18.code);
    });

    const inputData19 = { body: { ...VALID_SPOT_BODY, photo_s3_keys: "spots/pair_01/a.jpg" } }; // 配列でない
    const expectedOutput19 = { status: 400, code: "INVALID_REQUEST" };
    it("ケース19：photo_s3_keys が配列でないとき、400 INVALID_REQUEST を返すことを確認する", async () => {
      const response = await requestCreateSpot(inputData19);
      assert.equal(response.status, expectedOutput19.status);
      assert.equal(response.body.code, expectedOutput19.code);
    });

    // 仕様確認中：メモの上限 500 文字は OpenAPI に記載がない暫定値
    const inputData20 = { body: { ...VALID_SPOT_BODY, memo: "あ".repeat(501) } };
    const expectedOutput20 = { status: 400, code: "INVALID_REQUEST" };
    it("ケース20：メモが501文字のとき、400 INVALID_REQUEST を返すことを確認する", async () => {
      const response = await requestCreateSpot(inputData20);
      assert.equal(response.status, expectedOutput20.status);
      assert.equal(response.body.code, expectedOutput20.code);
    });

    const inputData21 = { userId: "usr_solo_1", body: { ...VALID_SPOT_BODY, photo_s3_keys: ["spots/usr_solo_2/spot_x/photo.jpg"] }, seed: {
        listUsers: [
          { userId: "usr_solo_1", name: "まさと", gender: "male" as const, colorCode: "#3A668C" as const, heightCm: 170, targetWeightKg: 60, pairId: null },
          { userId: "usr_solo_2", name: "たかし", gender: "male" as const, colorCode: "#3A668C" as const, heightCm: 175, targetWeightKg: 68, pairId: null },
        ],
        mapSpotsByScopeId: {},
      } }; // 未連携で別ユーザーのキー
    const expectedOutput21 = { status: 400, code: "INVALID_REQUEST" };
    it("ケース21：未連携のユーザーが別ユーザーの S3 キーを指定したとき、400 INVALID_REQUEST で拒否することを確認する", async () => {
      const response = await requestCreateSpot(inputData21);
      assert.equal(response.status, expectedOutput21.status);
      assert.equal(response.body.code, expectedOutput21.code);
    });

    const inputData22 = { body: { ...VALID_SPOT_BODY, photo_s3_keys: ["spots/usr_me/spot_x/photo.jpg"] } }; // 連携済みで本人IDのキー
    const expectedOutput22 = { status: 400, code: "INVALID_REQUEST" };
    it("ケース22：連携済みのユーザーが本人ID配下の S3 キーを指定したとき、400 INVALID_REQUEST で拒否することを確認する", async () => {
      const response = await requestCreateSpot(inputData22);
      assert.equal(response.status, expectedOutput22.status);
      assert.equal(response.body.code, expectedOutput22.code);
    });

    const inputData23 = { body: { ...VALID_SPOT_BODY, photo_s3_keys: ["spots/pair_010/spot_x/photo.jpg"] } }; // 似たペアID
    const expectedOutput23 = { status: 400, code: "INVALID_REQUEST" };
    it("ケース23：自分のペアIDで始まる別のペアID（pair_010）の S3 キーを指定したとき、400 INVALID_REQUEST で拒否することを確認する", async () => {
      const response = await requestCreateSpot(inputData23);
      assert.equal(response.status, expectedOutput23.status);
      assert.equal(response.body.code, expectedOutput23.code);
    });

    const inputData24 = { userId: "usr_solo_1", body: { ...VALID_SPOT_BODY, photo_s3_keys: ["spots/usr_solo_1/spot_x/photo.jpg"] }, seed: {
        listUsers: [
          { userId: "usr_solo_1", name: "まさと", gender: "male" as const, colorCode: "#3A668C" as const, heightCm: 170, targetWeightKg: 60, pairId: null },
          { userId: "usr_solo_2", name: "たかし", gender: "male" as const, colorCode: "#3A668C" as const, heightCm: 175, targetWeightKg: 68, pairId: null },
        ],
        mapSpotsByScopeId: {},
      } }; // 未連携で本人IDのキー
    const expectedOutput24 = { status: 201 };
    it("ケース24：未連携のユーザーが本人ID配下の S3 キーを指定したとき、201 で登録できることを確認する", async () => {
      const response = await requestCreateSpot(inputData24);
      assert.equal(response.status, expectedOutput24.status);
    });
  });

  describe("任意項目の省略・null・空配列", () => {
    const inputData1 = { body: { name: "皇居のベンチ", lat: 35.6852, lng: 139.7528 } };
    const expectedOutput1 = {
      status: 201,
      spot: {
        spot_id: "spot_created_01",
        name: "皇居のベンチ",
        lat: 35.6852,
        lng: 139.7528,
        memo: null,
        walk_id: null,
        created_by_user_id: "usr_me",
        created_at: "2026-12-28T09:00:00.000Z",
        media: [],
      },
    };
    it("ケース1：任意項目を省略したとき、memo と walk_id は null、media は空配列であることを確認する", async () => {
      const response = await requestCreateSpot(inputData1);
      assert.equal(response.status, expectedOutput1.status);
      assert.deepEqual(response.body, expectedOutput1.spot);
    });

    const inputData2 = { body: { name: "皇居のベンチ", lat: 35.6852, lng: 139.7528, memo: null, walk_id: null, photo_s3_keys: [] } };
    const expectedOutput2 = {
      status: 201,
      spot: {
        spot_id: "spot_created_01",
        name: "皇居のベンチ",
        lat: 35.6852,
        lng: 139.7528,
        memo: null,
        walk_id: null,
        created_by_user_id: "usr_me",
        created_at: "2026-12-28T09:00:00.000Z",
        media: [],
      },
    };
    it("ケース2：memo と walk_id に null、photo_s3_keys に空配列を指定したとき、省略時と同じ内容で登録できることを確認する", async () => {
      const response = await requestCreateSpot(inputData2);
      assert.equal(response.status, expectedOutput2.status);
      assert.deepEqual(response.body, expectedOutput2.spot);
    });
  });

  describe("任意項目の不正な入力", () => {
    const inputData1 = { body: { ...VALID_SPOT_BODY, memo: 123 } };
    const expectedOutput1 = { status: 400, code: "INVALID_REQUEST" };
    it("ケース1：メモが文字列でないとき、400 INVALID_REQUEST を返すことを確認する", async () => {
      const response = await requestCreateSpot(inputData1);
      assert.equal(response.status, expectedOutput1.status);
      assert.equal(response.body.code, expectedOutput1.code);
    });

    const inputData2 = { body: { ...VALID_SPOT_BODY, walk_id: "   " } };
    const expectedOutput2 = { status: 400, code: "INVALID_REQUEST" };
    it("ケース2：walk_id が空白のみのとき、400 INVALID_REQUEST を返すことを確認する", async () => {
      const response = await requestCreateSpot(inputData2);
      assert.equal(response.status, expectedOutput2.status);
      assert.equal(response.body.code, expectedOutput2.code);
    });

    const inputData3 = { body: { ...VALID_SPOT_BODY, photo_s3_keys: [123] } };
    const expectedOutput3 = { status: 400, code: "INVALID_REQUEST" };
    it("ケース3：photo_s3_keys に文字列でない要素があるとき、400 INVALID_REQUEST を返すことを確認する", async () => {
      const response = await requestCreateSpot(inputData3);
      assert.equal(response.status, expectedOutput3.status);
      assert.equal(response.body.code, expectedOutput3.code);
    });

    const inputData4 = { body: { ...VALID_SPOT_BODY, walk_id: "" } };
    const expectedOutput4 = { status: 400, code: "INVALID_REQUEST" };
    it("ケース4：walk_id が空文字のとき、400 INVALID_REQUEST を返すことを確認する", async () => {
      const response = await requestCreateSpot(inputData4);
      assert.equal(response.status, expectedOutput4.status);
      assert.equal(response.body.code, expectedOutput4.code);
    });
  });

  describe("写真キーの単独ドット", () => {
    const inputData1 = { body: { ...VALID_SPOT_BODY, photo_s3_keys: ["spots/pair_01/./photo.jpg"] } };
    const expectedOutput1 = { status: 400, code: "INVALID_REQUEST" };
    it("ケース1：写真キーに単独の . 区間を含むとき、400 INVALID_REQUEST を返すことを確認する", async () => {
      const response = await requestCreateSpot(inputData1);
      assert.equal(response.status, expectedOutput1.status);
      assert.equal(response.body.code, expectedOutput1.code);
    });
  });

  describe("散歩IDの正規化", () => {
    const inputData1 = { body: { ...VALID_SPOT_BODY, walk_id: "  walk_1  " } }; // 前後に空白
    const expectedOutput1 = { status: 201, walkId: "walk_1" };
    it("ケース1：walk_id の前後に空白があるとき、空白を除いた値を返し保存することを確認する", async () => {
      const response = await requestCreateSpot(inputData1);
      assert.equal(response.status, expectedOutput1.status);
      assert.equal(response.body.walk_id, expectedOutput1.walkId);
      const saved = await (await response.repository.listSpotsByScope({ scopeId: "pair_01" })).find((spot) => spot.spotId === "spot_created_01");
      assert.equal(saved?.walkId, expectedOutput1.walkId);
    });
  });
});
