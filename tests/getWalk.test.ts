import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { createWalkSeed, requestGetWalk } from "./helpers/walk";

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

    const inputData5 = {
      userId: "usr_me",
      walkId: "walk_new",
      seed: createWalkSeed({
        mapSpotsByScopeId: {
          pair_01: [
            {
              spotId: "spot_target",
              pairId: "pair_01",
              createdByUserId: "usr_me",
              name: "対象散歩のスポット",
              lat: 35.68,
              lng: 139.76,
              memo: null,
              walkId: "walk_new",
              createdAt: "2026-12-27T07:00:00+09:00",
              listPhotoS3Keys: [],
            },
            {
              spotId: "spot_other_walk",
              pairId: "pair_01",
              createdByUserId: "usr_me",
              name: "別散歩のスポット",
              lat: 35.681,
              lng: 139.761,
              memo: null,
              walkId: "walk_old",
              createdAt: "2026-12-20T08:10:00+09:00",
              listPhotoS3Keys: [],
            },
          ],
          pair_other: [
            {
              spotId: "spot_other_pair",
              pairId: "pair_other",
              createdByUserId: "usr_other",
              name: "他ペアのスポット",
              lat: 35.682,
              lng: 139.762,
              memo: null,
              walkId: "walk_new",
              createdAt: "2026-12-27T07:00:00+09:00",
              listPhotoS3Keys: [],
            },
          ],
        },
      }),
    };
    const expectedOutput5 = { status: 200, spotIds: ["spot_target"] };
    it("ケース5：同じ walk_id を持つ他ペアのスポットや同ペアの別散歩スポットが混入しないことを確認する", async () => {
      const response = await requestGetWalk(inputData5);
      assert.equal(response.status, expectedOutput5.status);
      assert.deepEqual(response.body.spots.map((s: { spot_id: string }) => s.spot_id), expectedOutput5.spotIds);
    });
  });
});
