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

    const inputData2 = { userId: "" }; // 空文字のユーザーID
    const expectedOutput2 = { status: 401, code: "UNAUTHORIZED" };
    it("ケース2：ユーザーIDが空文字のとき、401 UNAUTHORIZED を返すことを確認する", async () => {
      const response = await requestListTravelChallenges(inputData2);
      assert.equal(response.status, expectedOutput2.status);
      assert.equal(response.body.code, expectedOutput2.code);
    });

    const inputData3 = { userId: "pair_01" }; // プロフィール未登録で、ユーザーIDがペアIDと同じ値。仕様確認中：OpenAPIのlistTravelChallengesに404応答が未記載
    const expectedOutput3 = { status: 404, code: "PROFILE_NOT_FOUND" };
    it("ケース3：プロフィールが未登録のとき、404 PROFILE_NOT_FOUND を返しペアの状態を返さないことを確認する", async () => {
      const response = await requestListTravelChallenges(inputData3);
      assert.equal(response.status, expectedOutput3.status);
      assert.equal(response.body.code, expectedOutput3.code);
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

    const inputData4 = { userId: "usr_me" };
    // 仕様確認中：現在地はチェックポイント間の直線補間による暫定値
    const expectedOutput4 = {
      status: 200,
      listCourses: [
        { courseId: "kanto", meRate: 0.035, mePosition: { lat: 35.5549, lng: 139.6984 }, partnerRate: 0.06, partnerPosition: { lat: 35.467, lng: 139.6507 } },
        { courseId: "japan", meRate: 0.002, mePosition: { lat: 35.5549, lng: 139.6984 }, partnerRate: 0.004, partnerPosition: { lat: 35.467, lng: 139.6507 } },
        { courseId: "world", meRate: 0, mePosition: { lat: 35.6812, lng: 139.7671 }, partnerRate: 0, partnerPosition: { lat: 35.6812, lng: 139.7671 } },
      ],
    };
    it("ケース4：既定の記録のとき、全3コースで本人とパートナーの進捗率と現在地を返すことを確認する", async () => {
      const response = await requestListTravelChallenges(inputData4);
      assert.equal(response.status, expectedOutput4.status);
      for (const [index, expected] of expectedOutput4.listCourses.entries()) {
        const course = response.body.courses[index];
        assert.equal(course.course_id, expected.courseId);
        assert.equal(course.me.progress_rate, expected.meRate);
        assert.deepEqual(course.me.current_position, expected.mePosition);
        assert.equal(course.partner.progress_rate, expected.partnerRate);
        assert.deepEqual(course.partner.current_position, expected.partnerPosition);
      }
    });

    const inputData5 = {
      userId: "usr_me",
      seed: createTravelSeed({
        mapTravelStatesByScopeId: {
          pair_01: [
            { scopeId: "pair_01", courseId: "kanto", status: "in_progress", displayed: true, startedAt: "2026-11-01T20:15:00+09:00", mapDistanceKmByUserId: { usr_me: 300, usr_partner: 0 } }, // 日光通過後・ゴール前
            { scopeId: "pair_01", courseId: "japan", status: "in_progress", displayed: false, startedAt: "2026-11-01T20:15:00+09:00", mapDistanceKmByUserId: { usr_me: 350, usr_partner: 0 } }, // 名古屋ちょうど
            { scopeId: "pair_01", courseId: "world", status: "in_progress", displayed: false, startedAt: "2026-11-01T20:15:00+09:00", mapDistanceKmByUserId: { usr_me: 30000, usr_partner: 0 } }, // ニューヨーク通過後・ゴール前
          ],
        },
      }),
    };
    // 仕様確認中：現在地はチェックポイント間の直線補間による暫定値
    const expectedOutput5 = {
      status: 200,
      listCourses: [
        { courseId: "kanto", meRate: 0.577, mePosition: { lat: 36.6747, lng: 139.7012 }, nextName: "東京（ゴール）", remainingKm: 220 },
        { courseId: "japan", meRate: 0.045, mePosition: { lat: 35.1709, lng: 136.8815 }, nextName: "大阪", remainingKm: 165 },
        { courseId: "world", meRate: 0.749, mePosition: { lat: 38.5331, lng: 18.5989 }, nextName: "東京（ゴール）", remainingKm: 10075 },
      ],
    };
    it("ケース5：関東と世界で最終チェックポイントを過ぎゴール前、日本で名古屋に到達したとき、次のチェックポイントと現在地を正しく返すことを確認する", async () => {
      const response = await requestListTravelChallenges(inputData5);
      assert.equal(response.status, expectedOutput5.status);
      for (const [index, expected] of expectedOutput5.listCourses.entries()) {
        const course = response.body.courses[index];
        assert.equal(course.course_id, expected.courseId);
        assert.equal(course.me.progress_rate, expected.meRate);
        assert.deepEqual(course.me.current_position, expected.mePosition);
        assert.equal(course.next_checkpoint.name, expected.nextName);
        assert.equal(course.next_checkpoint.remaining_km, expected.remainingKm);
      }
    });

    const inputData6 = {
      userId: "usr_me",
      seed: createTravelSeed({
        mapTravelStatesByScopeId: {
          pair_01: [
            { scopeId: "pair_01", courseId: "kanto", status: "completed", displayed: true, startedAt: "2026-11-01T20:15:00+09:00", mapDistanceKmByUserId: { usr_me: 520, usr_partner: 600 } }, // ゴールちょうど・超過
            { scopeId: "pair_01", courseId: "japan", status: "in_progress", displayed: false, startedAt: "2026-11-01T20:15:00+09:00", mapDistanceKmByUserId: { usr_me: 7799.9, usr_partner: 0 } }, // ゴールの 0.1km 手前
            { scopeId: "pair_01", courseId: "world", status: "completed", displayed: false, startedAt: "2026-11-01T20:15:00+09:00", mapDistanceKmByUserId: { usr_me: 40075, usr_partner: 0 } }, // ゴールちょうど
          ],
        },
      }),
    };
    const expectedOutput6 = {
      status: 200,
      goalPosition: { lat: 35.6812, lng: 139.7671 },
      kantoMeRate: 1,
      japanMeRate: 1, // 7799.9 / 7800 を丸めて 1
      japanNext: { name: "東京（ゴール）", remaining_km: 0.1 },
      japanPosition: { lat: 35.6813, lng: 139.7671 },
    };
    it("ケース6：ゴール到達・超過のとき next_checkpoint が null になり、ゴール 0.1km 手前ではゴールが次に残ることを確認する", async () => {
      const response = await requestListTravelChallenges(inputData6);
      assert.equal(response.status, expectedOutput6.status);
      const [kanto, japan, world] = response.body.courses;
      assert.equal(kanto.next_checkpoint, null);
      assert.equal(kanto.me.progress_rate, expectedOutput6.kantoMeRate);
      assert.deepEqual(kanto.me.current_position, expectedOutput6.goalPosition);
      assert.deepEqual(kanto.partner.current_position, expectedOutput6.goalPosition);
      assert.equal(japan.me.progress_rate, expectedOutput6.japanMeRate);
      assert.deepEqual(japan.me.current_position, expectedOutput6.japanPosition);
      assert.deepEqual(japan.next_checkpoint, expectedOutput6.japanNext);
      assert.equal(world.next_checkpoint, null);
      assert.deepEqual(world.me.current_position, expectedOutput6.goalPosition);
    });

    const inputData7 = {
      userId: "usr_pair2",
      seed: createTravelSeed({
        listUsers: [
          { userId: "usr_me", name: "まさと", gender: "male", colorCode: "#3A668C", heightCm: 170, targetWeightKg: 60, pairId: "pair_01" },
          { userId: "usr_partner", name: "はるか", gender: "female", colorCode: "#C25934", heightCm: 158, targetWeightKg: 50, pairId: "pair_01" },
          { userId: "usr_pair2", name: "あおい", gender: "female", colorCode: "#3D6E5E", heightCm: 160, targetWeightKg: 52, pairId: "pair_02" },
          { userId: "usr_pair2_partner", name: "そら", gender: "male", colorCode: "#3A668C", heightCm: 172, targetWeightKg: 65, pairId: "pair_02" },
        ],
        mapTravelStatesByScopeId: {
          pair_01: [
            { scopeId: "pair_01", courseId: "kanto", status: "in_progress", displayed: true, startedAt: "2026-11-01T20:15:00+09:00", mapDistanceKmByUserId: { usr_me: 18.4, usr_partner: 31.2 } },
          ],
          pair_02: [
            { scopeId: "pair_02", courseId: "kanto", status: "in_progress", displayed: true, startedAt: "2026-12-01T20:15:00+09:00", mapDistanceKmByUserId: { usr_pair2: 40, usr_pair2_partner: 45 } },
          ],
        },
      }),
    };
    const expectedOutput7 = { status: 200, meUserId: "usr_pair2", meKm: 40, partnerUserId: "usr_pair2_partner", partnerKm: 45, diffKm: 5, nextName: "鎌倉" };
    it("ケース7：2組目のペアのメンバーが取得したとき、1組目の進捗・パートナーID・累計距離が混ざらないことを確認する", async () => {
      const response = await requestListTravelChallenges(inputData7);
      assert.equal(response.status, expectedOutput7.status);
      const kanto = response.body.courses[0];
      assert.equal(kanto.me.user_id, expectedOutput7.meUserId);
      assert.equal(kanto.me.total_distance_km, expectedOutput7.meKm);
      assert.equal(kanto.partner.user_id, expectedOutput7.partnerUserId);
      assert.equal(kanto.partner.total_distance_km, expectedOutput7.partnerKm);
      assert.equal(kanto.distance_diff_km, expectedOutput7.diffKm);
      assert.equal(kanto.next_checkpoint.name, expectedOutput7.nextName);
    });
  });
});
