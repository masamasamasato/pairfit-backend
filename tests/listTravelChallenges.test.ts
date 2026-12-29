import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { createTravelSeed, requestListTravelChallenges } from "./helpers/travelChallenge";

describe("旅チャレンジ一覧取得", () => {
  describe("認証", () => {
    const inputData1 = { userId: undefined };
    const expectedOutput1 = { status: 401, code: "UNAUTHORIZED" };
    it("ケース1：認証情報がないとき、401 UNAUTHORIZED を返すことを確認する", async () => {
      const response = await requestListTravelChallenges(inputData1);
      assert.equal(response.status, expectedOutput1.status);
      assert.equal(response.body.code, expectedOutput1.code);
    });
  });

  describe("全3コースの進捗とペア分離", () => {
    const inputData1 = { userId: "usr_me" };
    const expectedOutput1 = {
      status: 200,
      listCourseIds: ["kanto", "japan", "world"],
      kantoNextName: "横浜",
      kantoRemainingKm: 16.2, // 34.6 - 18.4
      kantoDiffKm: 12.8, // |18.4 - 31.2|
    };
    it("ケース1：ペア連携済みのとき、全3コースの進捗・差分・次チェックポイントを返すことを確認する", async () => {
      const response = await requestListTravelChallenges(inputData1);
      assert.equal(response.status, expectedOutput1.status);
      assert.deepEqual(
        response.body.courses.map((course: { course_id: string }) => course.course_id),
        expectedOutput1.listCourseIds,
      );
      const kanto = response.body.courses[0];
      assert.equal(kanto.status, "in_progress");
      assert.equal(kanto.displayed, true);
      assert.equal(kanto.distance_diff_km, expectedOutput1.kantoDiffKm);
      assert.equal(kanto.next_checkpoint.name, expectedOutput1.kantoNextName);
      assert.equal(kanto.next_checkpoint.remaining_km, expectedOutput1.kantoRemainingKm);
      assert.equal(response.body.courses[2].status, "not_started");
    });

    const inputData2 = { userId: "usr_solo" }; // 未連携ユーザー
    const expectedOutput2 = { status: 200, partner: null, distanceDiffKm: null };
    it("ケース2：未連携のとき、partner と distance_diff_km が null で他ペアの進捗が混ざらないことを確認する", async () => {
      const response = await requestListTravelChallenges(inputData2);
      assert.equal(response.status, expectedOutput2.status);
      assert.equal(response.body.courses[0].partner, expectedOutput2.partner);
      assert.equal(response.body.courses[0].distance_diff_km, expectedOutput2.distanceDiffKm);
      assert.equal(response.body.courses[0].status, "not_started");
    });

    const inputData3 = {
      userId: "usr_me",
      seed: createTravelSeed({
        mapTravelStatesByScopeId: {
          pair_01: [{
            scopeId: "pair_01",
            courseId: "kanto",
            status: "in_progress",
            displayed: true,
            startedAt: "2026-11-01T20:15:00+09:00",
            mapDistanceKmByUserId: { usr_me: 34.56, usr_partner: 31.2 }, // 横浜 34.6km の 40m 手前
          }],
        },
      }),
    };
    const expectedOutput3 = { status: 200, passedYokohama: false, nextName: "横浜" };
    it("ケース3：実測距離 34.56km（横浜 34.6km の 40m 手前）のとき、丸め前に未到達と判定することを確認する", async () => {
      const response = await requestListTravelChallenges(inputData3);
      assert.equal(response.status, expectedOutput3.status);
      const kanto = response.body.courses[0];
      const yokohama = kanto.checkpoints.find((c: { name: string }) => c.name === "横浜");
      assert.equal(yokohama.passed_by_me, expectedOutput3.passedYokohama);
      assert.equal(kanto.next_checkpoint.name, expectedOutput3.nextName);
    });
  });
});
