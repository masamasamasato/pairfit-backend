import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { createTravelSeed, requestSelectTravelChallenge } from "./helpers/travelChallenge";

describe("旅チャレンジ選択", () => {
  describe("認証", () => {
    const inputData1 = { userId: undefined, courseId: "world" };
    const expectedOutput1 = { status: 401, code: "UNAUTHORIZED" };
    it("ケース1：認証情報がないとき、401 UNAUTHORIZED を返すことを確認する", async () => {
      const response = await requestSelectTravelChallenge(inputData1);
      assert.equal(response.status, expectedOutput1.status);
      assert.equal(response.body.code, expectedOutput1.code);
    });

    const inputData2 = { userId: "pair_01", courseId: "japan" }; // プロフィール未登録で、ユーザーIDがペアIDと同じ値
    const expectedOutput2 = { status: 404, code: "PROFILE_NOT_FOUND" };
    it("ケース2：プロフィールが未登録のとき、404 PROFILE_NOT_FOUND を返しペアの状態を変えないことを確認する", async () => {
      const response = await requestSelectTravelChallenge(inputData2);
      assert.equal(response.status, expectedOutput2.status);
      assert.equal(response.body.code, expectedOutput2.code);
    });
  });

  describe("コース切替と同時挑戦の維持", () => {
    const inputData1 = { courseId: "world" }; // 未挑戦コースを選択
    const expectedOutput1 = { status: 200, course_id: "world", status_text: "in_progress", displayed: true };
    it("ケース1：未挑戦コースを選択したとき、挑戦中かつ表示中になり他コースの挑戦中ステータスを維持することを確認する", async () => {
      const response = await requestSelectTravelChallenge(inputData1);
      assert.equal(response.status, expectedOutput1.status);
      assert.equal(response.body.course_id, expectedOutput1.course_id);
      assert.equal(response.body.status, expectedOutput1.status_text);
      assert.equal(response.body.displayed, expectedOutput1.displayed);
      assert.equal(response.body.started_at, "2026-12-28T09:00:00.000Z");
      const listStates = await response.repository.listTravelStatesByScope({ scopeId: "pair_01" });
      const kanto = listStates.find((state) => state.courseId === "kanto");
      assert.equal(kanto?.status, "in_progress");
      assert.equal(kanto?.displayed, false);
    });

    const inputData2 = { courseId: "japan" }; // すでに挑戦中のコースを選択
    const expectedOutput2 = { status: 200, course_id: "japan", started_at: "2026-11-01T20:15:00+09:00", displayed: true };
    it("ケース2：すでに挑戦中のコースを選択したとき、開始日時を維持したまま表示中に切り替わることを確認する", async () => {
      const response = await requestSelectTravelChallenge(inputData2);
      assert.equal(response.status, expectedOutput2.status);
      assert.equal(response.body.course_id, expectedOutput2.course_id);
      assert.equal(response.body.started_at, expectedOutput2.started_at);
      assert.equal(response.body.displayed, expectedOutput2.displayed);
    });

    const inputData3 = { courseId: "mars" }; // 存在しないコースID
    const expectedOutput3 = { status: 404, code: "COURSE_NOT_FOUND" };
    it("ケース3：存在しないコースIDを指定したとき、404 COURSE_NOT_FOUND を返すことを確認する", async () => {
      const response = await requestSelectTravelChallenge(inputData3);
      assert.equal(response.status, expectedOutput3.status);
      assert.equal(response.body.code, expectedOutput3.code);
    });

    const inputData4 = {
      courseId: "world",
      seed: createTravelSeed({
        mapTravelStatesByScopeId: {
          pair_01: [
            { scopeId: "pair_01", courseId: "kanto", status: "in_progress", displayed: true, startedAt: "2026-11-01T20:15:00+09:00", mapDistanceKmByUserId: { usr_me: 18.4, usr_partner: 31.2 } },
            { scopeId: "pair_01", courseId: "world", status: "not_started", displayed: false, startedAt: null, mapDistanceKmByUserId: {} }, // 保存済みの未挑戦
          ],
        },
      }),
    };
    const expectedOutput4 = { status: 200, statusText: "in_progress", displayed: true, startedAt: "2026-12-28T09:00:00.000Z" };
    it("ケース4：保存済みの not_started のコースを選択したとき、in_progress になり開始日時が記録されることを確認する", async () => {
      const response = await requestSelectTravelChallenge(inputData4);
      assert.equal(response.status, expectedOutput4.status);
      assert.equal(response.body.status, expectedOutput4.statusText);
      assert.equal(response.body.displayed, expectedOutput4.displayed);
      assert.equal(response.body.started_at, expectedOutput4.startedAt);
      const listStates = await response.repository.listTravelStatesByScope({ scopeId: "pair_01" });
      assert.equal(listStates.find((state) => state.courseId === "world")?.status, expectedOutput4.statusText);
    });

    const inputData5 = {
      courseId: "japan",
      seed: createTravelSeed({
        mapTravelStatesByScopeId: {
          pair_01: [
            { scopeId: "pair_01", courseId: "kanto", status: "in_progress", displayed: true, startedAt: "2026-11-01T20:15:00+09:00", mapDistanceKmByUserId: { usr_me: 18.4, usr_partner: 31.2 } },
            { scopeId: "pair_01", courseId: "japan", status: "completed", displayed: false, startedAt: "2026-10-01T20:15:00+09:00", mapDistanceKmByUserId: { usr_me: 7800, usr_partner: 7800 } }, // 完了済み
          ],
        },
      }),
    };
    const expectedOutput5 = {
      status: 200,
      statusText: "completed",
      displayed: true,
      startedAt: "2026-10-01T20:15:00+09:00",
      mapDistanceKmByUserId: { usr_me: 7800, usr_partner: 7800 },
    };
    it("ケース5：完了済みのコースを選択したとき、表示だけが切り替わり状態・開始日時・各ユーザーの累計距離が維持されることを確認する", async () => {
      const response = await requestSelectTravelChallenge(inputData5);
      assert.equal(response.status, expectedOutput5.status);
      assert.equal(response.body.status, expectedOutput5.statusText);
      assert.equal(response.body.displayed, expectedOutput5.displayed);
      assert.equal(response.body.started_at, expectedOutput5.startedAt);
      const listStates = await response.repository.listTravelStatesByScope({ scopeId: "pair_01" });
      const japan = listStates.find((state) => state.courseId === "japan");
      assert.equal(japan?.status, expectedOutput5.statusText);
      assert.equal(japan?.startedAt, expectedOutput5.startedAt);
      assert.deepEqual(japan?.mapDistanceKmByUserId, expectedOutput5.mapDistanceKmByUserId);
      assert.equal(listStates.find((state) => state.courseId === "kanto")?.displayed, false);
    });

    const inputData6 = {
      userId: "usr_pair2",
      courseId: "japan",
      seed: createTravelSeed({
        listUsers: [
          { userId: "usr_me", name: "まさと", gender: "male", colorCode: "#3A668C", heightCm: 170, targetWeightKg: 60, pairId: "pair_01" },
          { userId: "usr_partner", name: "はるか", gender: "female", colorCode: "#C25934", heightCm: 158, targetWeightKg: 50, pairId: "pair_01" },
          { userId: "usr_pair2", name: "あおい", gender: "female", colorCode: "#3D6E5E", heightCm: 160, targetWeightKg: 52, pairId: "pair_02" },
        ],
        mapTravelStatesByScopeId: {
          pair_01: [
            { scopeId: "pair_01", courseId: "kanto", status: "in_progress", displayed: true, startedAt: "2026-11-01T20:15:00+09:00", mapDistanceKmByUserId: { usr_me: 18.4, usr_partner: 31.2 } },
          ],
          pair_02: [
            { scopeId: "pair_02", courseId: "kanto", status: "in_progress", displayed: true, startedAt: "2026-12-01T20:15:00+09:00", mapDistanceKmByUserId: { usr_pair2: 40 } },
          ],
        },
      }),
    };
    const expectedOutput6 = { status: 200, course_id: "japan", displayed: true };
    it("ケース6：別ペアのメンバーがコースを選択したとき、自分のペアの状態だけが更新され他ペアの表示中コースが変わらないことを確認する", async () => {
      const response = await requestSelectTravelChallenge(inputData6);
      assert.equal(response.status, expectedOutput6.status);
      assert.equal(response.body.course_id, expectedOutput6.course_id);
      assert.equal(response.body.displayed, expectedOutput6.displayed);
      const listPair2 = await response.repository.listTravelStatesByScope({ scopeId: "pair_02" });
      assert.equal(listPair2.find((state) => state.courseId === "japan")?.displayed, true);
      assert.equal(listPair2.find((state) => state.courseId === "kanto")?.displayed, false);
      const listPair1 = await response.repository.listTravelStatesByScope({ scopeId: "pair_01" });
      assert.equal(listPair1.find((state) => state.courseId === "kanto")?.displayed, true);
      assert.equal(listPair1.some((state) => state.courseId === "japan"), false);
    });

    const inputData7 = { userId: "usr_solo", courseId: "world" }; // 未連携ユーザー
    const expectedOutput7 = { status: 200, course_id: "world", statusText: "in_progress", displayed: true };
    it("ケース7：未連携ユーザーがコースを選択したとき、本人スコープに保存されペアの状態が変わらないことを確認する", async () => {
      const response = await requestSelectTravelChallenge(inputData7);
      assert.equal(response.status, expectedOutput7.status);
      assert.equal(response.body.course_id, expectedOutput7.course_id);
      assert.equal(response.body.status, expectedOutput7.statusText);
      assert.equal(response.body.displayed, expectedOutput7.displayed);
      const listSolo = await response.repository.listTravelStatesByScope({ scopeId: "usr_solo" });
      assert.equal(listSolo.find((state) => state.courseId === "world")?.displayed, true);
      const listPair1 = await response.repository.listTravelStatesByScope({ scopeId: "pair_01" });
      assert.equal(listPair1.find((state) => state.courseId === "kanto")?.displayed, true);
      assert.equal(listPair1.some((state) => state.courseId === "world"), false);
    });
  });

  describe("選択後の累計", () => {
    it("ケース1：開始日当日の歩行距離を、選択したコースの累計に含めることを確認する", async () => {
      const response = await requestSelectTravelChallenge({
        courseId: "world",
        seed: createTravelSeed({
          mapTravelStatesByScopeId: {
            pair_01: [
              { scopeId: "pair_01", courseId: "kanto", status: "in_progress", displayed: true, startedAt: "2026-11-01T20:15:00+09:00", mapDistanceKmByUserId: {} },
              { scopeId: "pair_01", courseId: "world", status: "not_started", displayed: false, startedAt: null, mapDistanceKmByUserId: {} },
            ],
          },
        }),
        walkSeed: { mapWalkSessionsByUserId: { usr_me: [{ startedAt: "2026-12-28T09:00:00+09:00", distanceM: 1000 }] } },
        walkingSeed: {
          mapWalkingDistancesByUserId: {
            usr_me: [{ recordedDate: "2026-12-28", distanceKm: 4, source: "healthkit", updatedAt: "2026-12-28T00:00:00.000Z" }],
          },
        },
      });
      assert.equal(response.status, 200);
      assert.equal(response.body.me.total_distance_km, 4);
    });

    it("ケース2：開始より前の歩行距離は、選択したコースの累計に含めないことを確認する", async () => {
      const response = await requestSelectTravelChallenge({
        courseId: "japan",
        walkSeed: { mapWalkSessionsByUserId: {} },
        walkingSeed: {
          mapWalkingDistancesByUserId: {
            usr_me: [{ recordedDate: "2026-10-31", distanceKm: 8, source: "healthkit", updatedAt: "2026-10-31T00:00:00.000Z" }],
          },
        },
      });
      assert.equal(response.status, 200);
      assert.equal(response.body.me.total_distance_km, 0);
    });
  });
});
