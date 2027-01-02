import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { createMeSeed, requestResetMyData } from "./helpers/me";

describe("記録リセット", () => {
  describe("認証", () => {
    const inputData1 = { userId: undefined };
    const expectedOutput1 = { status: 401, code: "UNAUTHORIZED" };
    it("ケース1：認証情報がないとき、401 UNAUTHORIZED を返すことを確認する", async () => {
      const response = await requestResetMyData(inputData1);
      assert.equal(response.status, expectedOutput1.status);
      assert.equal(response.body.code, expectedOutput1.code);
    });
  });

  describe("記録の削除とプロフィール・ペアの保持", () => {
    const inputData1 = { userId: "usr_me" };
    const expectedOutput1 = {
      status: 200,
      reset: true,
      deleted_weight_logs: 2,
      deleted_walk_sessions: 2,
      travel_challenges_reset: true,
      listTravelKm: [{ usr_partner: 3.0 }],
    };
    it("ケース1：記録が存在するユーザーがリセットしたとき、体重・散歩の削除件数を返しプロフィールとペアが残ることを確認する", async () => {
      const response = await requestResetMyData(inputData1);
      assert.equal(response.status, expectedOutput1.status);
      assert.equal(response.body.reset, expectedOutput1.reset);
      assert.equal(response.body.deleted_weight_logs, expectedOutput1.deleted_weight_logs);
      assert.equal(response.body.deleted_walk_sessions, expectedOutput1.deleted_walk_sessions);
      assert.equal(response.body.travel_challenges_reset, expectedOutput1.travel_challenges_reset);
      assert.equal(typeof response.body.reset_at, "string");
      const userAfter = await response.repository.findUser({ userId: "usr_me" });
      assert.equal(userAfter?.name, "まさと");
      assert.equal(userAfter?.pairId, "pair_01");
      const listMyTravel = await response.repository.listTravelStatesByScope({ scopeId: "pair_01" });
      assert.deepEqual(listMyTravel.map((state) => state.mapDistanceKmByUserId), expectedOutput1.listTravelKm);
      const listLogsAfter = await response.repository.listWeightLogs({ userId: "usr_me" });
      assert.equal(listLogsAfter.length, 0);
    });

    const inputData2 = {
      userId: "usr_empty",
      seed: createMeSeed({ listUsers: [], listPairs: [], mapWeightLogsByUserId: {}, mapWalkSessionsByUserId: {}, mapTravelStatesByScopeId: {} }),
    };
    const expectedOutput2 = {
      status: 200,
      reset: true,
      deleted_weight_logs: 0,
      deleted_walk_sessions: 0,
      travel_challenges_reset: false,
    };
    it("ケース2：記録が0件のユーザーがリセットしたとき、削除件数0で成功することを確認する", async () => {
      const response = await requestResetMyData(inputData2);
      assert.equal(response.status, expectedOutput2.status);
      assert.equal(response.body.deleted_weight_logs, expectedOutput2.deleted_weight_logs);
      assert.equal(response.body.deleted_walk_sessions, expectedOutput2.deleted_walk_sessions);
      assert.equal(response.body.travel_challenges_reset, expectedOutput2.travel_challenges_reset);
    });
  });

  describe("他のユーザーの記録の保持", () => {
    const seed = createMeSeed({
      listUsers: [
        ...createMeSeed().listUsers!,
        { userId: "usr_partner", name: "はるか", gender: "female", heightCm: 158, targetWeightKg: 50, pairId: "pair_01" },
        { userId: "usr_other", name: "たかし", gender: "male", heightCm: 175, targetWeightKg: 68, pairId: null },
      ],
      mapWeightLogsByUserId: {
        usr_me: [{ recordedDate: "2026-12-28", weightKg: 65 }],
        usr_partner: [{ recordedDate: "2026-12-28", weightKg: 52 }],
        usr_other: [{ recordedDate: "2026-12-28", weightKg: 70 }],
      },
      mapWalkSessionsByUserId: {
        usr_me: [{ walkId: "walk_me", startedAt: "2026-12-28T09:00:00+09:00", distanceM: 1800 }],
        usr_partner: [{ walkId: "walk_partner", startedAt: "2026-12-28T09:00:00+09:00", distanceM: 2200 }],
        usr_other: [{ walkId: "walk_other", startedAt: "2026-12-28T09:00:00+09:00", distanceM: 3000 }],
      },
      mapTravelStatesByScopeId: {
        pair_01: [{
          scopeId: "pair_01", courseId: "kanto", status: "in_progress", displayed: true,
          startedAt: "2026-11-01T20:15:00+09:00",
          mapDistanceKmByUserId: { usr_me: 4.0, usr_partner: 3.0 },
        }],
        usr_me: [{
          scopeId: "usr_me", courseId: "japan", status: "in_progress", displayed: true,
          startedAt: "2026-11-01T20:15:00+09:00",
          mapDistanceKmByUserId: { usr_me: 2.0 },
        }],
        usr_other: [{
          scopeId: "usr_other", courseId: "kanto", status: "in_progress", displayed: true,
          startedAt: "2026-11-01T20:15:00+09:00",
          mapDistanceKmByUserId: { usr_other: 5.0 },
        }],
      },
    });

    const inputData1 = { userId: "usr_me", seed };
    const expectedOutput1 = {
      status: 200,
      deleted_weight_logs: 1,
      deleted_walk_sessions: 1,
      travel_challenges_reset: true,
      listWeights: [
        [{ recordedDate: "2026-12-28", weightKg: 52 }],
        [{ recordedDate: "2026-12-28", weightKg: 70 }],
      ],
      listWalks: [
        [{ walkId: "walk_partner", startedAt: "2026-12-28T09:00:00+09:00", distanceM: 2200 }],
        [{ walkId: "walk_other", startedAt: "2026-12-28T09:00:00+09:00", distanceM: 3000 }],
      ],
      listPairTravelKm: [{ usr_partner: 3.0 }],
      listMyPersonalTravel: [],
      listOtherTravelKm: [{ usr_other: 5.0 }],
    };
    it("ケース1：ペア連携中のユーザーがリセットしたとき、本人の記録と旅チャレンジの進捗だけが消え、パートナーと別ユーザーの記録が残ることを確認する", async () => {
      const response = await requestResetMyData(inputData1);
      assert.equal(response.status, expectedOutput1.status);
      assert.equal(response.body.deleted_weight_logs, expectedOutput1.deleted_weight_logs);
      assert.equal(response.body.deleted_walk_sessions, expectedOutput1.deleted_walk_sessions);
      assert.equal(response.body.travel_challenges_reset, expectedOutput1.travel_challenges_reset);
      const repository = response.repository;
      assert.deepEqual([
        await repository.listWeightLogs({ userId: "usr_partner" }),
        await repository.listWeightLogs({ userId: "usr_other" }),
      ], expectedOutput1.listWeights);
      assert.deepEqual(await repository.listWalkSessions({ userId: "usr_me" }), []);
      assert.deepEqual([
        await repository.listWalkSessions({ userId: "usr_partner" }),
        await repository.listWalkSessions({ userId: "usr_other" }),
      ], expectedOutput1.listWalks);
      const listPairStates = await repository.listTravelStatesByScope({ scopeId: "pair_01" });
      assert.deepEqual(listPairStates.map((state) => state.mapDistanceKmByUserId), expectedOutput1.listPairTravelKm);
      assert.deepEqual(await repository.listTravelStatesByScope({ scopeId: "usr_me" }), expectedOutput1.listMyPersonalTravel);
      const listOtherStates = await repository.listTravelStatesByScope({ scopeId: "usr_other" });
      assert.deepEqual(listOtherStates.map((state) => state.mapDistanceKmByUserId), expectedOutput1.listOtherTravelKm);
    });

    const inputData2 = { userId: "usr_other", seed };
    const expectedOutput2 = {
      status: 200,
      deleted_weight_logs: 1,
      deleted_walk_sessions: 1,
      travel_challenges_reset: true,
      listOtherTravel: [],
      listPairTravelKm: [{ usr_me: 4.0, usr_partner: 3.0 }],
    };
    it("ケース2：未連携のユーザーがリセットしたとき、本人の旅チャレンジが削除され他のペアの進捗が残ることを確認する", async () => {
      const response = await requestResetMyData(inputData2);
      assert.equal(response.status, expectedOutput2.status);
      assert.equal(response.body.deleted_weight_logs, expectedOutput2.deleted_weight_logs);
      assert.equal(response.body.deleted_walk_sessions, expectedOutput2.deleted_walk_sessions);
      assert.equal(response.body.travel_challenges_reset, expectedOutput2.travel_challenges_reset);
      assert.deepEqual(await response.repository.listTravelStatesByScope({ scopeId: "usr_other" }), expectedOutput2.listOtherTravel);
      const listPairStates = await response.repository.listTravelStatesByScope({ scopeId: "pair_01" });
      assert.deepEqual(listPairStates.map((state) => state.mapDistanceKmByUserId), expectedOutput2.listPairTravelKm);
    });
  });

  describe("共有コースの保持", () => {
    const inputData1 = {
      userId: "usr_me",
      seed: createMeSeed({
        mapTravelStatesByScopeId: {
          pair_01: [{
            scopeId: "pair_01",
            courseId: "kanto",
            status: "in_progress",
            displayed: true,
            startedAt: "2026-11-01T20:15:00+09:00",
            mapDistanceKmByUserId: { usr_me: 4.0 },
          }],
        },
      }),
    };
    const expectedOutput1 = {
      status: 200,
      travel_challenges_reset: true,
      listTravelStates: [{
        scopeId: "pair_01",
        courseId: "kanto",
        status: "in_progress",
        displayed: true,
        startedAt: "2026-11-01T20:15:00+09:00",
        mapDistanceKmByUserId: {},
      }],
    };
    it("ケース1：本人だけが進んでいる共有コースでリセットしたとき、本人の進捗が消え共有コースの選択状態が残ることを確認する", async () => {
      const response = await requestResetMyData(inputData1);
      assert.equal(response.status, expectedOutput1.status);
      assert.equal(response.body.travel_challenges_reset, expectedOutput1.travel_challenges_reset);
      assert.deepEqual(await response.repository.listTravelStatesByScope({ scopeId: "pair_01" }), expectedOutput1.listTravelStates);
    });
  });

  describe("完了済みコースと過去のペアの進捗", () => {
    const inputData1 = {
      userId: "usr_other",
      seed: createMeSeed({
        mapTravelStatesByScopeId: {
          pair_former: [
            {
              scopeId: "pair_former",
              courseId: "kanto",
              status: "completed",
              displayed: true,
              startedAt: "2026-11-01T20:15:00+09:00",
              mapDistanceKmByUserId: { usr_other: 520, usr_former: 0 },
            },
            {
              scopeId: "pair_former",
              courseId: "japan",
              status: "completed",
              displayed: false,
              startedAt: "2026-11-01T20:15:00+09:00",
              mapDistanceKmByUserId: { usr_other: 7800, usr_former: 7800 },
            },
          ],
        },
      }),
    };
    const expectedOutput1 = {
      status: 200,
      travel_challenges_reset: true,
      listTravelStates: [
        {
          scopeId: "pair_former",
          courseId: "kanto",
          status: "in_progress",
          displayed: true,
          startedAt: "2026-11-01T20:15:00+09:00",
          mapDistanceKmByUserId: { usr_former: 0 },
        },
        {
          scopeId: "pair_former",
          courseId: "japan",
          status: "completed",
          displayed: false,
          startedAt: "2026-11-01T20:15:00+09:00",
          mapDistanceKmByUserId: { usr_former: 7800 },
        },
      ],
    };
    it("ケース1：ペア解除後にリセットしたとき、解除前のペアに残る本人の進捗を削除し、残りの進捗に応じた完了状態になることを確認する", async () => {
      const response = await requestResetMyData(inputData1);
      assert.equal(response.status, expectedOutput1.status);
      assert.equal(response.body.travel_challenges_reset, expectedOutput1.travel_challenges_reset);
      assert.deepEqual(
        await response.repository.listTravelStatesByScope({ scopeId: "pair_former" }),
        expectedOutput1.listTravelStates,
      );
    });
  });

  describe("先週の勝敗", () => {
    it("ケース1：勝敗の確定後にリセットしたとき、保存済みの先週結果が残ることを確認する", async () => {
      const response = await requestResetMyData({
        userId: "usr_me",
        weeklySeed: {
          listResults: [{
            userId: "usr_me",
            partnerUserId: "usr_partner",
            weekStartDate: "2026-12-21",
            weekEndDate: "2026-12-27",
            meDistanceKm: 5,
            partnerDistanceKm: 3,
            weeklyResult: "me",
            listDistanceSeries: [],
            confirmedAt: "2026-12-28T03:00:00.000Z",
          }],
        },
      });
      assert.equal(response.status, 200);
      assert.equal((await response.weeklyResultRepository.findResult({ userId: "usr_me", weekStartDate: "2026-12-21" }))?.weeklyResult, "me");
    });

    it("ケース2：月曜 12:00 以降で誰もホームを開いていなくても、リセットは成功することを確認する", async () => {
      const response = await requestResetMyData({
        userId: "usr_me",
        now: new Date("2026-12-28T03:00:00.000Z"),
        walkingSeed: {
          mapWalkingDistancesByUserId: {
            usr_me: [{ recordedDate: "2026-12-22", distanceKm: 5, source: "healthkit", updatedAt: "2026-12-22T00:00:00.000Z" }],
          },
        },
      });
      assert.equal(response.status, 200);
      assert.deepEqual(await response.walkingDistanceRepository.listWalkingDistances({ userId: "usr_me" }), []);
      assert.equal((await response.weeklyResultRepository.findResult({ userId: "usr_me", weekStartDate: "2026-12-21" }))?.meDistanceKm, 5);
    });

    it("ケース3：月曜 12:00 以降でホームを開く前にリセットしたとき、リセット前の距離で勝敗を保存することを確認する", async () => {
      const response = await requestResetMyData({
        userId: "usr_me",
        now: new Date("2026-12-28T03:00:00.000Z"),
        weeklySeed: {
          listMemberships: [{
            userAId: "usr_me",
            userBId: "usr_partner",
            pairedAt: "2026-12-01T00:00:00.000Z",
            unpairedAt: null,
          }],
        },
        walkingSeed: {
          mapWalkingDistancesByUserId: {
            usr_me: [{ recordedDate: "2026-12-22", distanceKm: 5, source: "healthkit", updatedAt: "2026-12-22T00:00:00.000Z" }],
            usr_partner: [{ recordedDate: "2026-12-22", distanceKm: 3, source: "healthkit", updatedAt: "2026-12-22T00:00:00.000Z" }],
          },
        },
      });
      assert.equal(response.status, 200);
      assert.deepEqual(await response.walkingDistanceRepository.listWalkingDistances({ userId: "usr_me" }), []);
      const saved = await response.weeklyResultRepository.findResult({ userId: "usr_me", weekStartDate: "2026-12-21" });
      assert.equal(saved?.weeklyResult, "me");
      assert.equal(saved?.meDistanceKm, 5);
    });
  });
});
