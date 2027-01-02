import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { requestUpdateSpot } from "./helpers/spot";

describe("スポット更新", () => {
  describe("認証", () => {
    const inputData1 = { userId: undefined, spotId: "spot_new", body: { name: "変更後" } };
    const expectedOutput1 = { status: 401, code: "UNAUTHORIZED" };
    it("ケース1：認証情報がないとき、401 UNAUTHORIZED を返すことを確認する", async () => {
      const response = await requestUpdateSpot(inputData1);
      assert.equal(response.status, expectedOutput1.status);
      assert.equal(response.body.code, expectedOutput1.code);
    });
  });

  describe("部分更新とメディア置換", () => {
    const inputData1 = { spotId: "spot_new", body: { name: "新しいベンチ" } };
    const expectedOutput1 = { status: 200, name: "新しいベンチ", memo: "夕焼け", mediaCount: 2 };
    it("ケース1：名称だけを送ったとき、メモとメディアを保ったまま名称を更新することを確認する", async () => {
      const response = await requestUpdateSpot(inputData1);
      assert.equal(response.status, expectedOutput1.status);
      assert.equal(response.body.name, expectedOutput1.name);
      assert.equal(response.body.memo, expectedOutput1.memo);
      assert.equal(response.body.media.length, expectedOutput1.mediaCount);
      const saved = await response.repository.findSpotByScope({ scopeId: "pair_01", spotId: "spot_new" });
      assert.equal(saved?.name, expectedOutput1.name);
      assert.equal(saved?.memo, expectedOutput1.memo);
      assert.equal(saved?.listPhotoS3Keys.length, expectedOutput1.mediaCount);
    });

    const inputData2 = { spotId: "spot_new", body: { photo_s3_keys: ["spots/pair_01/spot_new/photo_02.jpg"], memo: null } };
    const expectedOutput2 = { status: 200, memo: null, mediaCount: 1 };
    it("ケース2：photo_s3_keys と memo: null を送ったとき、メディア配列を置き換えてメモを空にすることを確認する", async () => {
      const response = await requestUpdateSpot(inputData2);
      assert.equal(response.status, expectedOutput2.status);
      assert.equal(response.body.memo, expectedOutput2.memo);
      assert.equal(response.body.media.length, expectedOutput2.mediaCount);
      assert.equal(response.body.media[0].s3_key, "spots/pair_01/spot_new/photo_02.jpg");
    });

    const inputData3 = {
      userId: "usr_partner",
      spotId: "spot_handover",
      body: { photo_s3_keys: ["spots/pair_01/spot_me/photo_partner.jpg"], name: "引き継ぎ後" },
      seed: {
        listUsers: [{ userId: "usr_partner", heightCm: 158, targetWeightKg: 50, pairId: null }],
        mapSpotsByScopeId: {
          usr_partner: [{
            spotId: "spot_handover",
            pairId: "usr_partner",
            createdByUserId: "usr_partner",
            name: "引き継ぎスポット",
            lat: 35.68,
            lng: 139.76,
            memo: null,
            walkId: null,
            createdAt: "2026-12-27T06:58:00+09:00",
            listPhotoS3Keys: ["spots/pair_01/spot_me/photo_partner.jpg"],
          }],
        },
      },
    };
    it("ケース3：ペア解除後でも、引き継いだスポットに登録済みの写真キーで更新できることを確認する", async () => {
      const response = await requestUpdateSpot(inputData3);
      assert.equal(response.status, 200);
      assert.equal(response.body.name, "引き継ぎ後");
      assert.equal(response.body.media[0].s3_key, "spots/pair_01/spot_me/photo_partner.jpg");
    });
  });

  describe("認可と不正値", () => {
    const inputData1 = { spotId: "spot_other", body: { name: "乗っ取り" } }; // 別ペアのスポット
    const expectedOutput1 = { status: 404, code: "SPOT_NOT_FOUND" };
    it("ケース1：別ペアのスポットIDを指定したとき、更新できず 404 SPOT_NOT_FOUND を返すことを確認する", async () => {
      const response = await requestUpdateSpot(inputData1);
      assert.equal(response.status, expectedOutput1.status);
      assert.equal(response.body.code, expectedOutput1.code);
    });

    const inputData2 = { spotId: "spot_new", body: { photo_s3_keys: ["spots/pair_02/spot_other/photo.jpg"] } }; // 他ペアS3キー
    const expectedOutput2 = { status: 400, code: "INVALID_REQUEST" };
    it("ケース2：他ペアの S3 キーを指定したとき、400 INVALID_REQUEST を返すことを確認する", async () => {
      const response = await requestUpdateSpot(inputData2);
      assert.equal(response.status, expectedOutput2.status);
      assert.equal(response.body.code, expectedOutput2.code);
    });

    const inputData3 = { spotId: "spot_new", body: { name: "あ".repeat(41) } }; // 41文字
    const expectedOutput3 = { status: 400, code: "INVALID_REQUEST" };
    it("ケース3：名称が41文字のとき、400 INVALID_REQUEST を返すことを確認する", async () => {
      const response = await requestUpdateSpot(inputData3);
      assert.equal(response.status, expectedOutput3.status);
      assert.equal(response.body.code, expectedOutput3.code);
    });

    const inputData4 = { spotId: "spot_new", body: { photo_s3_keys: ["spots/pair_01/%2e%2e/pair_02/spot_other/photo.jpg"] } }; // エンコード遡行
    const expectedOutput4 = { status: 400, code: "INVALID_REQUEST" };
    it("ケース4：S3 キーに %2e%2e を含むとき、400 INVALID_REQUEST を返すことを確認する", async () => {
      const response = await requestUpdateSpot(inputData4);
      assert.equal(response.status, expectedOutput4.status);
      assert.equal(response.body.code, expectedOutput4.code);
    });

    const inputData5 = { spotId: "spot_new", body: { name: "🌸".repeat(21) } }; // 絵文字21文字（コードポイント40以内）
    const expectedOutput5 = { status: 200 };
    it("ケース5：絵文字21文字のスポット名で更新したとき、200 で成功することを確認する", async () => {
      const response = await requestUpdateSpot(inputData5);
      assert.equal(response.status, expectedOutput5.status);
    });

    const inputData6 = { spotId: "spot_new", body: { photo_s3_keys: [] } }; // メディアの全削除
    const expectedOutput6 = { status: 200, listMedia: [], name: "川沿いのベンチ", memo: "夕焼け" };
    it("ケース6：photo_s3_keys に空配列を送ったとき、メディアが全削除され名称とメモは変わらないことを確認する", async () => {
      const response = await requestUpdateSpot(inputData6);
      assert.equal(response.status, expectedOutput6.status);
      assert.deepEqual(response.body.media, expectedOutput6.listMedia);
      assert.equal(response.body.name, expectedOutput6.name);
      assert.equal(response.body.memo, expectedOutput6.memo);
    });

    const inputData7 = { spotId: "spot_new", body: { name: "あ".repeat(40) + " " } }; // 40文字＋空白で41文字
    const expectedOutput7 = { status: 400, code: "INVALID_REQUEST" };
    it("ケース7：40文字の名称に空白を足して41文字になったとき、400 INVALID_REQUEST を返すことを確認する", async () => {
      const response = await requestUpdateSpot(inputData7);
      assert.equal(response.status, expectedOutput7.status);
      assert.equal(response.body.code, expectedOutput7.code);
    });

    const inputData8 = { spotId: "spot_new", body: { name: "あ".repeat(39) } }; // 39文字
    const expectedOutput8 = { status: 200, name: "あ".repeat(39) };
    it("ケース8：名称が39文字のとき、200 を返し名称が更新されることを確認する", async () => {
      const response = await requestUpdateSpot(inputData8);
      assert.equal(response.status, expectedOutput8.status);
      assert.equal(response.body.name, expectedOutput8.name);
    });

    const inputData9 = { spotId: "spot_new", body: { name: "あ".repeat(40) } }; // 40文字
    const expectedOutput9 = { status: 200, name: "あ".repeat(40) };
    it("ケース9：名称が40文字のとき、200 を返し名称が更新されることを確認する", async () => {
      const response = await requestUpdateSpot(inputData9);
      assert.equal(response.status, expectedOutput9.status);
      assert.equal(response.body.name, expectedOutput9.name);
    });

    const inputData10 = { spotId: "spot_new", body: { memo: "変更後のメモ" } };
    const expectedOutput10 = { status: 200, memo: "変更後のメモ", name: "川沿いのベンチ" };
    it("ケース10：文字列のメモを送ったとき、200 を返しレスポンスと保存値のメモが更新されることを確認する", async () => {
      const response = await requestUpdateSpot(inputData10);
      assert.equal(response.status, expectedOutput10.status);
      assert.equal(response.body.memo, expectedOutput10.memo);
      assert.equal(response.body.name, expectedOutput10.name);
      const saved = await response.repository.findSpotByScope({ scopeId: "pair_01", spotId: "spot_new" });
      assert.equal(saved?.memo, expectedOutput10.memo);
    });

    const inputData11 = { userId: "usr_solo_1", spotId: "spot_solo_1", body: { name: "ソロ1の変更後" }, seed: {
        listUsers: [
          { userId: "usr_solo_1", name: "まさと", gender: "male" as const, colorCode: "#3A668C" as const, heightCm: 170, targetWeightKg: 60, pairId: null },
          { userId: "usr_solo_2", name: "たかし", gender: "male" as const, colorCode: "#3A668C" as const, heightCm: 175, targetWeightKg: 68, pairId: null },
        ],
        mapSpotsByScopeId: {
          usr_solo_1: [{ spotId: "spot_solo_1", pairId: "usr_solo_1", createdByUserId: "usr_solo_1", name: "ソロ1のスポット", lat: 35.68, lng: 139.76, memo: null, walkId: null, createdAt: "2026-12-27T06:58:00+09:00", listPhotoS3Keys: [] }],
          usr_solo_2: [{ spotId: "spot_solo_2", pairId: "usr_solo_2", createdByUserId: "usr_solo_2", name: "ソロ2のスポット", lat: 35.69, lng: 139.77, memo: null, walkId: null, createdAt: "2026-12-27T06:58:00+09:00", listPhotoS3Keys: [] }],
        },
      } };
    const expectedOutput11 = { status: 200, name: "ソロ1の変更後" };
    it("ケース11：未連携のユーザーが本人のスポットを更新したとき、200 を返し本人のスコープの保存値が更新されることを確認する", async () => {
      const response = await requestUpdateSpot(inputData11);
      assert.equal(response.status, expectedOutput11.status);
      assert.equal(response.body.name, expectedOutput11.name);
      const saved = await response.repository.findSpotByScope({ scopeId: "usr_solo_1", spotId: "spot_solo_1" });
      assert.equal(saved?.name, expectedOutput11.name);
    });

    const inputData12 = { userId: "usr_solo_1", spotId: "spot_solo_2", body: { name: "乗っ取り" }, seed: {
        listUsers: [
          { userId: "usr_solo_1", name: "まさと", gender: "male" as const, colorCode: "#3A668C" as const, heightCm: 170, targetWeightKg: 60, pairId: null },
          { userId: "usr_solo_2", name: "たかし", gender: "male" as const, colorCode: "#3A668C" as const, heightCm: 175, targetWeightKg: 68, pairId: null },
        ],
        mapSpotsByScopeId: {
          usr_solo_1: [{ spotId: "spot_solo_1", pairId: "usr_solo_1", createdByUserId: "usr_solo_1", name: "ソロ1のスポット", lat: 35.68, lng: 139.76, memo: null, walkId: null, createdAt: "2026-12-27T06:58:00+09:00", listPhotoS3Keys: [] }],
          usr_solo_2: [{ spotId: "spot_solo_2", pairId: "usr_solo_2", createdByUserId: "usr_solo_2", name: "ソロ2のスポット", lat: 35.69, lng: 139.77, memo: null, walkId: null, createdAt: "2026-12-27T06:58:00+09:00", listPhotoS3Keys: [] }],
        },
      } };
    const expectedOutput12 = { status: 404, code: "SPOT_NOT_FOUND", otherName: "ソロ2のスポット" };
    it("ケース12：未連携のユーザーが別の未連携ユーザーのスポットを更新しようとしたとき、404 SPOT_NOT_FOUND を返し保存値が変わらないことを確認する", async () => {
      const response = await requestUpdateSpot(inputData12);
      assert.equal(response.status, expectedOutput12.status);
      assert.equal(response.body.code, expectedOutput12.code);
      const saved = await response.repository.findSpotByScope({ scopeId: "usr_solo_2", spotId: "spot_solo_2" });
      assert.equal(saved?.name, expectedOutput12.otherName);
    });
  
    const inputData13 = { spotId: "spot_new", body: { name: null } };
    const expectedOutput13 = { status: 400, code: "INVALID_REQUEST" };
    it("ケース13：名称が null のとき、400 INVALID_REQUEST を返すことを確認する", async () => {
      const response = await requestUpdateSpot(inputData13);
      assert.equal(response.status, expectedOutput13.status);
      assert.equal(response.body.code, expectedOutput13.code);
    });

    const inputData14 = { spotId: "spot_new", body: { name: "   " } }; // 空白のみ
    const expectedOutput14 = { status: 400, code: "INVALID_REQUEST" };
    it("ケース14：名称が空白のみのとき、400 INVALID_REQUEST を返すことを確認する", async () => {
      const response = await requestUpdateSpot(inputData14);
      assert.equal(response.status, expectedOutput14.status);
      assert.equal(response.body.code, expectedOutput14.code);
    });

    const inputData15 = { spotId: "spot_new" }; // 本文なし
    const expectedOutput15 = { status: 400, code: "INVALID_REQUEST" };
    it("ケース15：本文がないとき、400 INVALID_REQUEST を返すことを確認する", async () => {
      const response = await requestUpdateSpot(inputData15);
      assert.equal(response.status, expectedOutput15.status);
      assert.equal(response.body.code, expectedOutput15.code);
    });

    const inputData16 = { spotId: "spot_new", rawBody: "{invalid" }; // 不正な JSON
    const expectedOutput16 = { status: 400, code: "INVALID_REQUEST" };
    it("ケース16：本文が不正な JSON のとき、400 INVALID_REQUEST を返すことを確認する", async () => {
      const response = await requestUpdateSpot(inputData16);
      assert.equal(response.status, expectedOutput16.status);
      assert.equal(response.body.code, expectedOutput16.code);
    });

    const inputData17 = { spotId: "spot_new", rawBody: "[]" }; // 配列の本文
    const expectedOutput17 = { status: 400, code: "INVALID_REQUEST" };
    it("ケース17：本文が配列のとき、400 INVALID_REQUEST を返すことを確認する", async () => {
      const response = await requestUpdateSpot(inputData17);
      assert.equal(response.status, expectedOutput17.status);
      assert.equal(response.body.code, expectedOutput17.code);
    });

    const inputData18 = { body: { name: "変更後" } }; // spot_id 未指定
    const expectedOutput18 = { status: 400, code: "INVALID_REQUEST" };
    it("ケース18：スポットIDが指定されていないとき、400 INVALID_REQUEST を返すことを確認する", async () => {
      const response = await requestUpdateSpot(inputData18);
      assert.equal(response.status, expectedOutput18.status);
      assert.equal(response.body.code, expectedOutput18.code);
    });

    const inputData19 = { spotId: "  ", body: { name: "変更後" } }; // 空白のみ
    const expectedOutput19 = { status: 400, code: "INVALID_REQUEST" };
    it("ケース19：スポットIDが空白のみのとき、400 INVALID_REQUEST を返すことを確認する", async () => {
      const response = await requestUpdateSpot(inputData19);
      assert.equal(response.status, expectedOutput19.status);
      assert.equal(response.body.code, expectedOutput19.code);
    });
  });

  describe("写真キーの型不正", () => {
    const inputData1 = { spotId: "spot_new", body: { name: "変更後", photo_s3_keys: "spots/pair_01/spot_new/photo_02.jpg" } };
    const expectedOutput1 = {
      status: 400,
      code: "INVALID_REQUEST",
      saved: {
        spotId: "spot_new",
        pairId: "pair_01",
        createdByUserId: "usr_me",
        name: "川沿いのベンチ",
        lat: 35.6798,
        lng: 139.7655,
        memo: "夕焼け",
        walkId: "walk_2",
        createdAt: "2026-12-27T06:58:00+09:00",
        listPhotoS3Keys: ["spots/pair_01/spot_new/photo_01.jpg", "spots/pair_01/spot_new/clip_01.mp4"],
      },
    };
    it("ケース1：photo_s3_keys が文字列のとき、400 INVALID_REQUEST を返し保存値が変わらないことを確認する", async () => {
      const response = await requestUpdateSpot(inputData1);
      assert.equal(response.status, expectedOutput1.status);
      assert.equal(response.body.code, expectedOutput1.code);
      const saved = await response.repository.findSpotByScope({ scopeId: "pair_01", spotId: "spot_new" });
      assert.deepEqual(saved, expectedOutput1.saved);
    });

    const inputData2 = { spotId: "spot_new", body: { name: "変更後", photo_s3_keys: null } };
    const expectedOutput2 = {
      status: 400,
      code: "INVALID_REQUEST",
      saved: {
        spotId: "spot_new",
        pairId: "pair_01",
        createdByUserId: "usr_me",
        name: "川沿いのベンチ",
        lat: 35.6798,
        lng: 139.7655,
        memo: "夕焼け",
        walkId: "walk_2",
        createdAt: "2026-12-27T06:58:00+09:00",
        listPhotoS3Keys: ["spots/pair_01/spot_new/photo_01.jpg", "spots/pair_01/spot_new/clip_01.mp4"],
      },
    };
    it("ケース2：photo_s3_keys が nullのとき、400 INVALID_REQUEST を返し保存値が変わらないことを確認する", async () => {
      const response = await requestUpdateSpot(inputData2);
      assert.equal(response.status, expectedOutput2.status);
      assert.equal(response.body.code, expectedOutput2.code);
      const saved = await response.repository.findSpotByScope({ scopeId: "pair_01", spotId: "spot_new" });
      assert.deepEqual(saved, expectedOutput2.saved);
    });
  });
});
