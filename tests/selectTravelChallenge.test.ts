import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { requestSelectTravelChallenge } from "./helpers/travelChallenge";

describe("旅チャレンジ選択", () => {
  describe("認証", () => {
    const inputData1 = { userId: undefined, courseId: "world" };
    const expectedOutput1 = { status: 401, code: "UNAUTHORIZED" };
    it("ケース1：認証情報がないとき、401 UNAUTHORIZED を返すことを確認する", async () => {
      const response = await requestSelectTravelChallenge(inputData1);
      assert.equal(response.status, expectedOutput1.status);
      assert.equal(response.body.code, expectedOutput1.code);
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
  });
});
