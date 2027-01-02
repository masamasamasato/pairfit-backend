import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { handler } from "../src/handlers/homeSummary";
import { type GetHomeSummaryControllerInput, type HomeSummaryResponse } from "../src/controllers/models";
import { createFixture, request, walk, walking, weight, home, type HomeInput } from "./helpers/home";
import { InMemoryPairRepository } from "../src/repositories/inMemoryPairRepository";
import { InMemoryWalkRepository } from "../src/repositories/inMemoryWalkRepository";
import { InMemoryWalkingDistanceRepository } from "../src/repositories/inMemoryWalkingDistanceRepository";
import { InMemoryWeeklyResultRepository } from "../src/repositories/inMemoryWeeklyResultRepository";
import { calculateBodyStage } from "../src/services/home/logic/bodyStageLogic";

/** 開始日から終了日までの各日を返す */
function listDatesBetween(start: string, end: string): string[] {
  const millisecondsPerDay = 86_400_000;
  const days = (Date.parse(end) - Date.parse(start)) / millisecondsPerDay + 1;
  return Array.from({ length: days }, (_, index) => new Date(Date.parse(start) + index * millisecondsPerDay).toISOString().slice(0, 10));
}

describe("ホーム集計取得", () => {
  describe("認証と利用者ごとのデータ", () => {
    const unauthorizedResponse = {
      code: "UNAUTHORIZED",
      message: "認証情報がありません。再度ログインしてください。",
    };

    const inputData1 = { event: {} };
    it("ケース1：リクエスト情報がないとき、401 を返し利用者のデータを取得しないことを確認する", async () => {
      const response = await request(inputData1);
      assert.equal(response.status, 401);
      assert.equal(response.contentType, "application/json");
      assert.deepEqual(response.body, unauthorizedResponse);
      assert.deepEqual(response.listReadUserIds, []);
    });

    const inputData2 = { event: { requestContext: {} } };
    it("ケース2：認証情報がないとき、401 を返し利用者のデータを取得しないことを確認する", async () => {
      const response = await request(inputData2);
      assert.equal(response.status, 401);
      assert.equal(response.contentType, "application/json");
      assert.deepEqual(response.body, unauthorizedResponse);
      assert.deepEqual(response.listReadUserIds, []);
    });

    const inputData3 = { event: { requestContext: { authorizer: {} } } };
    it("ケース3：JWT がないとき、401 を返し利用者のデータを取得しないことを確認する", async () => {
      const response = await request(inputData3);
      assert.equal(response.status, 401);
      assert.equal(response.contentType, "application/json");
      assert.deepEqual(response.body, unauthorizedResponse);
      assert.deepEqual(response.listReadUserIds, []);
    });

    const inputData4 = { event: { requestContext: { authorizer: { jwt: {} } } } };
    it("ケース4：JWT の内容がないとき、401 を返し利用者のデータを取得しないことを確認する", async () => {
      const response = await request(inputData4);
      assert.equal(response.status, 401);
      assert.equal(response.contentType, "application/json");
      assert.deepEqual(response.body, unauthorizedResponse);
      assert.deepEqual(response.listReadUserIds, []);
    });

    const inputData5 = { event: { requestContext: { authorizer: { jwt: { claims: {} } } } } };
    it("ケース5：ユーザー ID がないとき、401 を返し利用者のデータを取得しないことを確認する", async () => {
      const response = await request(inputData5);
      assert.equal(response.status, 401);
      assert.equal(response.contentType, "application/json");
      assert.deepEqual(response.body, unauthorizedResponse);
      assert.deepEqual(response.listReadUserIds, []);
    });

    const inputData6 = { event: { requestContext: { authorizer: { jwt: { claims: { sub: "" } } } } } };
    it("ケース6：ユーザー ID が空文字のとき、401 を返し利用者のデータを取得しないことを確認する", async () => {
      const response = await request(inputData6);
      assert.equal(response.status, 401);
      assert.equal(response.contentType, "application/json");
      assert.deepEqual(response.body, unauthorizedResponse);
      assert.deepEqual(response.listReadUserIds, []);
    });

    const inputData7 = { event: { requestContext: { authorizer: { jwt: { claims: { sub: null } } } } } };
    it("ケース7：ユーザー ID が null のとき、401 を返し利用者のデータを取得しないことを確認する", async () => {
      const response = await request(inputData7);
      assert.equal(response.status, 401);
      assert.equal(response.contentType, "application/json");
      assert.deepEqual(response.body, unauthorizedResponse);
      assert.deepEqual(response.listReadUserIds, []);
    });

    const inputData8 = { event: { requestContext: { authorizer: { jwt: { claims: { sub: 123 } } } } } };
    it("ケース8：ユーザー ID が数値のとき、401 を返し利用者のデータを取得しないことを確認する", async () => {
      const response = await request(inputData8);
      assert.equal(response.status, 401);
      assert.equal(response.contentType, "application/json");
      assert.deepEqual(response.body, unauthorizedResponse);
      assert.deepEqual(response.listReadUserIds, []);
    });

    const inputData9 = { event: { requestContext: { authorizer: { jwt: { claims: { sub: ["usr_me"] } } } } } };
    it("ケース9：ユーザー ID が配列のとき、401 を返し利用者のデータを取得しないことを確認する", async () => {
      const response = await request(inputData9);
      assert.equal(response.status, 401);
      assert.equal(response.contentType, "application/json");
      assert.deepEqual(response.body, unauthorizedResponse);
      assert.deepEqual(response.listReadUserIds, []);
    });

    const inputData10 = { event: { requestContext: {}, headers: { authorization: "" }, queryStringParameters: { user_id: "usr_me" } } };
    it("ケース10：未認証でユーザー ID をクエリに指定したとき、401 を返し利用者のデータを取得しないことを確認する", async () => {
      const response = await request(inputData10);
      assert.equal(response.status, 401);
      assert.equal(response.contentType, "application/json");
      assert.deepEqual(response.body, unauthorizedResponse);
      assert.deepEqual(response.listReadUserIds, []);
    });

    const inputData11 = { event: { requestContext: {}, queryStringParameters: { period: "year" } } };
    it("ケース11：未認証で期間も不正なとき、401 を返し利用者のデータを取得しないことを確認する", async () => {
      const response = await request(inputData11);
      assert.equal(response.status, 401);
      assert.equal(response.contentType, "application/json");
      assert.deepEqual(response.body, unauthorizedResponse);
      assert.deepEqual(response.listReadUserIds, []);
    });

    const otherPerson = {
      ...createFixture().me,
      user: { ...createFixture().me.user, userId: "usr_other", pairId: "pair_02" },
      listWalkSessions: [walk("2026-12-30", 99000)],
      listWeightLogs: [weight("2026-11-01", 20)],
    };

    const inputData12 = { user: "usr_me", listOtherPeople: [otherPerson] };
    const expectedOutput12 = { meUserId: "usr_me", partnerUserId: "usr_partner", listReadUserIds: ["usr_me", "usr_partner", "pair_01"] };
    it("ケース12：usr_me の利用者としてログインしたとき、本人とパートナーのデータを返すことを確認する", async () => {
      const response = await request(inputData12);
      assert.equal(response.status, 200);
      assert.equal(response.body.me.user_id, expectedOutput12.meUserId);
      assert.equal(response.body.partner?.user_id, expectedOutput12.partnerUserId);
      assert.deepEqual(new Set(response.listReadUserIds), new Set(expectedOutput12.listReadUserIds));
    });

    const inputData13 = { user: "usr_partner", listOtherPeople: [otherPerson] };
    const expectedOutput13 = { meUserId: "usr_partner", partnerUserId: "usr_me", listReadUserIds: ["usr_partner", "usr_me", "pair_01"] };
    it("ケース13：usr_partner の利用者としてログインしたとき、本人とパートナーのデータを返すことを確認する", async () => {
      const response = await request(inputData13);
      assert.equal(response.status, 200);
      assert.equal(response.body.me.user_id, expectedOutput13.meUserId);
      assert.equal(response.body.partner?.user_id, expectedOutput13.partnerUserId);
      assert.deepEqual(new Set(response.listReadUserIds), new Set(expectedOutput13.listReadUserIds));
    });

    const inputData14 = {
      event: {
        requestContext: { authorizer: { jwt: { claims: { sub: "usr_me" } } } },
        queryStringParameters: { user_id: "usr_partner", sub: "usr_partner" },
      },
    };
    it("ケース14：クエリで別のユーザー ID を指定したとき、JWT のユーザーのデータを返すことを確認する", async () => {
      const response = await request(inputData14);
      assert.equal(response.status, 200);
      assert.equal(response.body.me.user_id, "usr_me");
    });

    const profileNotFoundResponse = {
      code: "PROFILE_NOT_FOUND",
      message: "プロフィールがまだ登録されていません。",
    };

    // 仕様確認中：OpenAPI のホーム集計に 404 の定義がない
    const inputData15 = { registered: false, user: "usr_me" };
    it("ケース15：プロフィールを削除されたユーザーがログインしたとき、404 PROFILE_NOT_FOUND を返すことを確認する", async () => {
      const response = await request(inputData15);
      assert.equal(response.status, 404);
      assert.deepEqual(response.body, profileNotFoundResponse);
    });

    const inputData16 = { registered: true, user: "usr_unknown" };
    it("ケース16：未登録のユーザーがログインしたとき、404 PROFILE_NOT_FOUND を返すことを確認する", async () => {
      const response = await request(inputData16);
      assert.equal(response.status, 404);
      assert.deepEqual(response.body, profileNotFoundResponse);
    });

    const inputData17 = { requestContext: {} } as unknown as GetHomeSummaryControllerInput;
    it("ケース17：Lambda の入口で認証情報がないとき、401 を返すことを確認する", async () => {
      const response = await handler(inputData17);
      assert.equal(response.statusCode, 401);
      assert.deepEqual(JSON.parse(response.body), unauthorizedResponse);
    });

    // 仕様確認中：開発用のメモリ保存では、認証済みなら未登録のユーザーにもサンプルデータを返す
    const inputData18 = { requestContext: { authorizer: { jwt: { claims: { sub: "usr_unknown" } } } } } as unknown as GetHomeSummaryControllerInput;
    it("ケース18：開発用データの Lambda で任意のユーザー ID がログインしたとき、サンプルのホームを返すことを確認する", async () => {
      const response = await handler(inputData18);
      assert.equal(response.statusCode, 200);
      assert.equal(JSON.parse(response.body).me.user_id, "usr_unknown");
    });
  });

  describe("期間指定", () => {
    const inputData1 = {}; // 期間を省略
    const expectedOutput1 = { period: "week", period_start_date: "2026-12-28" };
    it("ケース1：期間を省略したとき、week を返すことを確認する", async () => {
      const body = await home(inputData1);
      assert.equal(body.period, expectedOutput1.period);
      assert.equal(body.period_start_date, expectedOutput1.period_start_date);
    });

    const inputData2 = { period: "week", today: "2026-12-28" };
    const expectedOutput2 = { period: "week", period_start_date: "2026-12-28", period_end_date: "2026-12-28", listDates: listDatesBetween("2026-12-28", "2026-12-28") };
    it("ケース2：今日が 2026-12-28 で記録がなく week を指定したとき、2026-12-28 から今日までの期間であることを確認する", async () => {
      const body = await home(inputData2);
      assert.equal(body.period, expectedOutput2.period);
      assert.equal(body.period_start_date, expectedOutput2.period_start_date);
      assert.equal(body.period_end_date, expectedOutput2.period_end_date);
      assert.deepEqual(body.weight_series.map((point) => point.date), expectedOutput2.listDates);
      assert.deepEqual(body.distance_series.map((point) => point.date), expectedOutput2.listDates);
    });

    const inputData3 = { period: "week", today: "2026-12-29" };
    const expectedOutput3 = { period: "week", period_start_date: "2026-12-28", period_end_date: "2026-12-29", listDates: listDatesBetween("2026-12-28", "2026-12-29") };
    it("ケース3：今日が 2026-12-29 で記録がなく week を指定したとき、2026-12-28 から今日までの期間であることを確認する", async () => {
      const body = await home(inputData3);
      assert.equal(body.period, expectedOutput3.period);
      assert.equal(body.period_start_date, expectedOutput3.period_start_date);
      assert.equal(body.period_end_date, expectedOutput3.period_end_date);
      assert.deepEqual(body.weight_series.map((point) => point.date), expectedOutput3.listDates);
      assert.deepEqual(body.distance_series.map((point) => point.date), expectedOutput3.listDates);
    });

    const inputData4 = { period: "week", today: "2027-01-03" };
    const expectedOutput4 = { period: "week", period_start_date: "2026-12-28", period_end_date: "2027-01-03", listDates: listDatesBetween("2026-12-28", "2027-01-03") };
    it("ケース4：今日が 2027-01-03 で記録がなく week を指定したとき、2026-12-28 から今日までの期間であることを確認する", async () => {
      const body = await home(inputData4);
      assert.equal(body.period, expectedOutput4.period);
      assert.equal(body.period_start_date, expectedOutput4.period_start_date);
      assert.equal(body.period_end_date, expectedOutput4.period_end_date);
      assert.deepEqual(body.weight_series.map((point) => point.date), expectedOutput4.listDates);
      assert.deepEqual(body.distance_series.map((point) => point.date), expectedOutput4.listDates);
    });

    const inputData5 = { period: "week", today: "2027-01-04" };
    const expectedOutput5 = { period: "week", period_start_date: "2027-01-04", period_end_date: "2027-01-04", listDates: listDatesBetween("2027-01-04", "2027-01-04") };
    it("ケース5：今日が 2027-01-04 で記録がなく week を指定したとき、2027-01-04 から今日までの期間であることを確認する", async () => {
      const body = await home(inputData5);
      assert.equal(body.period, expectedOutput5.period);
      assert.equal(body.period_start_date, expectedOutput5.period_start_date);
      assert.equal(body.period_end_date, expectedOutput5.period_end_date);
      assert.deepEqual(body.weight_series.map((point) => point.date), expectedOutput5.listDates);
      assert.deepEqual(body.distance_series.map((point) => point.date), expectedOutput5.listDates);
    });

    const inputData6 = { period: "week", today: "2027-01-01" };
    const expectedOutput6 = { period: "week", period_start_date: "2026-12-28", period_end_date: "2027-01-01", listDates: listDatesBetween("2026-12-28", "2027-01-01") };
    it("ケース6：今日が 2027-01-01 で記録がなく week を指定したとき、2026-12-28 から今日までの期間であることを確認する", async () => {
      const body = await home(inputData6);
      assert.equal(body.period, expectedOutput6.period);
      assert.equal(body.period_start_date, expectedOutput6.period_start_date);
      assert.equal(body.period_end_date, expectedOutput6.period_end_date);
      assert.deepEqual(body.weight_series.map((point) => point.date), expectedOutput6.listDates);
      assert.deepEqual(body.distance_series.map((point) => point.date), expectedOutput6.listDates);
    });

    const inputData7 = { period: "week", today: "2027-03-01" };
    const expectedOutput7 = { period: "week", period_start_date: "2027-03-01", period_end_date: "2027-03-01", listDates: listDatesBetween("2027-03-01", "2027-03-01") };
    it("ケース7：今日が 2027-03-01 で記録がなく week を指定したとき、2027-03-01 から今日までの期間であることを確認する", async () => {
      const body = await home(inputData7);
      assert.equal(body.period, expectedOutput7.period);
      assert.equal(body.period_start_date, expectedOutput7.period_start_date);
      assert.equal(body.period_end_date, expectedOutput7.period_end_date);
      assert.deepEqual(body.weight_series.map((point) => point.date), expectedOutput7.listDates);
      assert.deepEqual(body.distance_series.map((point) => point.date), expectedOutput7.listDates);
    });

    const inputData8 = { period: "month", today: "2027-01-01" };
    const expectedOutput8 = { period: "month", period_start_date: "2027-01-01", period_end_date: "2027-01-01", listDates: listDatesBetween("2027-01-01", "2027-01-01") };
    it("ケース8：今日が 2027-01-01 で記録がなく month を指定したとき、2027-01-01 から今日までの期間であることを確認する", async () => {
      const body = await home(inputData8);
      assert.equal(body.period, expectedOutput8.period);
      assert.equal(body.period_start_date, expectedOutput8.period_start_date);
      assert.equal(body.period_end_date, expectedOutput8.period_end_date);
      assert.deepEqual(body.weight_series.map((point) => point.date), expectedOutput8.listDates);
      assert.deepEqual(body.distance_series.map((point) => point.date), expectedOutput8.listDates);
    });

    const inputData9 = { period: "month", today: "2027-01-31" };
    const expectedOutput9 = { period: "month", period_start_date: "2027-01-01", period_end_date: "2027-01-31", listDates: listDatesBetween("2027-01-01", "2027-01-31") };
    it("ケース9：今日が 2027-01-31 で記録がなく month を指定したとき、2027-01-01 から今日までの期間であることを確認する", async () => {
      const body = await home(inputData9);
      assert.equal(body.period, expectedOutput9.period);
      assert.equal(body.period_start_date, expectedOutput9.period_start_date);
      assert.equal(body.period_end_date, expectedOutput9.period_end_date);
      assert.deepEqual(body.weight_series.map((point) => point.date), expectedOutput9.listDates);
      assert.deepEqual(body.distance_series.map((point) => point.date), expectedOutput9.listDates);
    });

    const inputData10 = { period: "month", today: "2027-02-01" };
    const expectedOutput10 = { period: "month", period_start_date: "2027-02-01", period_end_date: "2027-02-01", listDates: listDatesBetween("2027-02-01", "2027-02-01") };
    it("ケース10：今日が 2027-02-01 で記録がなく month を指定したとき、2027-02-01 から今日までの期間であることを確認する", async () => {
      const body = await home(inputData10);
      assert.equal(body.period, expectedOutput10.period);
      assert.equal(body.period_start_date, expectedOutput10.period_start_date);
      assert.equal(body.period_end_date, expectedOutput10.period_end_date);
      assert.deepEqual(body.weight_series.map((point) => point.date), expectedOutput10.listDates);
      assert.deepEqual(body.distance_series.map((point) => point.date), expectedOutput10.listDates);
    });

    const inputData11 = { period: "month", today: "2027-02-28" };
    const expectedOutput11 = { period: "month", period_start_date: "2027-02-01", period_end_date: "2027-02-28", listDates: listDatesBetween("2027-02-01", "2027-02-28") };
    it("ケース11：今日が 2027-02-28 で記録がなく month を指定したとき、2027-02-01 から今日までの期間であることを確認する", async () => {
      const body = await home(inputData11);
      assert.equal(body.period, expectedOutput11.period);
      assert.equal(body.period_start_date, expectedOutput11.period_start_date);
      assert.equal(body.period_end_date, expectedOutput11.period_end_date);
      assert.deepEqual(body.weight_series.map((point) => point.date), expectedOutput11.listDates);
      assert.deepEqual(body.distance_series.map((point) => point.date), expectedOutput11.listDates);
    });

    const inputData12 = { period: "month", today: "2028-02-29" };
    const expectedOutput12 = { period: "month", period_start_date: "2028-02-01", period_end_date: "2028-02-29", listDates: listDatesBetween("2028-02-01", "2028-02-29") };
    it("ケース12：今日が 2028-02-29 で記録がなく month を指定したとき、2028-02-01 から今日までの期間であることを確認する", async () => {
      const body = await home(inputData12);
      assert.equal(body.period, expectedOutput12.period);
      assert.equal(body.period_start_date, expectedOutput12.period_start_date);
      assert.equal(body.period_end_date, expectedOutput12.period_end_date);
      assert.deepEqual(body.weight_series.map((point) => point.date), expectedOutput12.listDates);
      assert.deepEqual(body.distance_series.map((point) => point.date), expectedOutput12.listDates);
    });

    const inputData13 = { period: "month", today: "2026-12-31" };
    const expectedOutput13 = { period: "month", period_start_date: "2026-12-01", period_end_date: "2026-12-31", listDates: listDatesBetween("2026-12-01", "2026-12-31") };
    it("ケース13：今日が 2026-12-31 で記録がなく month を指定したとき、2026-12-01 から今日までの期間であることを確認する", async () => {
      const body = await home(inputData13);
      assert.equal(body.period, expectedOutput13.period);
      assert.equal(body.period_start_date, expectedOutput13.period_start_date);
      assert.equal(body.period_end_date, expectedOutput13.period_end_date);
      assert.deepEqual(body.weight_series.map((point) => point.date), expectedOutput13.listDates);
      assert.deepEqual(body.distance_series.map((point) => point.date), expectedOutput13.listDates);
    });

    const inputData14 = { period: "start", today: "2026-12-30" };
    const expectedOutput14 = { period: "start", period_start_date: "2026-12-30", period_end_date: "2026-12-30", listDates: listDatesBetween("2026-12-30", "2026-12-30") };
    it("ケース14：今日が 2026-12-30 で記録がなく start を指定したとき、2026-12-30 から今日までの期間であることを確認する", async () => {
      const body = await home(inputData14);
      assert.equal(body.period, expectedOutput14.period);
      assert.equal(body.period_start_date, expectedOutput14.period_start_date);
      assert.equal(body.period_end_date, expectedOutput14.period_end_date);
      assert.deepEqual(body.weight_series.map((point) => point.date), expectedOutput14.listDates);
      assert.deepEqual(body.distance_series.map((point) => point.date), expectedOutput14.listDates);
    });

    const inputData15 = { period: "start", me: { listWeightLogs: [weight("2026-12-01", 24)] }, partner: { listWeightLogs: [weight("2026-12-10", 22)] } };
    const expectedOutput15 = { period_start_date: "2026-12-01", period_end_date: "2026-12-30" };
    it("ケース15：自分が先に記録したとき、start は 2026-12-01 から今日までの期間であることを確認する", async () => {
      const body = await home(inputData15);
      assert.equal(body.period_start_date, expectedOutput15.period_start_date);
      assert.equal(body.period_end_date, expectedOutput15.period_end_date);
    });

    const inputData16 = { period: "start", me: { listWeightLogs: [weight("2026-12-10", 24)] }, partner: { listWeightLogs: [weight("2026-12-01", 22)] } };
    const expectedOutput16 = { period_start_date: "2026-12-01", period_end_date: "2026-12-30" };
    it("ケース16：パートナーが先に記録したとき、start は 2026-12-01 から今日までの期間であることを確認する", async () => {
      const body = await home(inputData16);
      assert.equal(body.period_start_date, expectedOutput16.period_start_date);
      assert.equal(body.period_end_date, expectedOutput16.period_end_date);
    });

    const inputData17 = { period: "start", me: { listWeightLogs: [weight("2026-12-01", 24)] }, partner: { listWeightLogs: [weight("2026-12-01", 22)] } };
    const expectedOutput17 = { period_start_date: "2026-12-01", period_end_date: "2026-12-30" };
    it("ケース17：ふたりが同じ日に記録を始めたとき、start は 2026-12-01 から今日までの期間であることを確認する", async () => {
      const body = await home(inputData17);
      assert.equal(body.period_start_date, expectedOutput17.period_start_date);
      assert.equal(body.period_end_date, expectedOutput17.period_end_date);
    });

    const inputData18 = { period: "start", me: { listWeightLogs: [weight("2026-12-29", 24)] }, partner: { listWeightLogs: [] } };
    const expectedOutput18 = { period_start_date: "2026-12-29", period_end_date: "2026-12-30" };
    it("ケース18：自分だけが記録したとき、start は 2026-12-29 から今日までの期間であることを確認する", async () => {
      const body = await home(inputData18);
      assert.equal(body.period_start_date, expectedOutput18.period_start_date);
      assert.equal(body.period_end_date, expectedOutput18.period_end_date);
    });

    const inputData19 = { period: "start", me: { listWeightLogs: [] }, partner: { listWeightLogs: [weight("2026-12-29", 22)] } };
    const expectedOutput19 = { period_start_date: "2026-12-29", period_end_date: "2026-12-30" };
    it("ケース19：パートナーだけが記録したとき、start は 2026-12-29 から今日までの期間であることを確認する", async () => {
      const body = await home(inputData19);
      assert.equal(body.period_start_date, expectedOutput19.period_start_date);
      assert.equal(body.period_end_date, expectedOutput19.period_end_date);
    });

    const inputData20 = { period: "start", me: { listWeightLogs: [weight("2026-12-30", 24)] }, partner: { listWeightLogs: [] } };
    const expectedOutput20 = { period_start_date: "2026-12-30", period_end_date: "2026-12-30" };
    it("ケース20：今日初めて記録したとき、start は 2026-12-30 から今日までの期間であることを確認する", async () => {
      const body = await home(inputData20);
      assert.equal(body.period_start_date, expectedOutput20.period_start_date);
      assert.equal(body.period_end_date, expectedOutput20.period_end_date);
    });

    const inputData21 = { period: "start", me: { listWeightLogs: [weight("2026-12-31", 24)] }, partner: { listWeightLogs: [] } };
    const expectedOutput21 = { period_start_date: "2026-12-30", period_end_date: "2026-12-30" };
    it("ケース21：今日より後の記録しかないとき、start は 2026-12-30 から今日までの期間であることを確認する", async () => {
      const body = await home(inputData21);
      assert.equal(body.period_start_date, expectedOutput21.period_start_date);
      assert.equal(body.period_end_date, expectedOutput21.period_end_date);
    });

    const invalidPeriodResponse = {
      code: "INVALID_PERIOD",
      message: "period は week、month、start、last_week のいずれかを指定してください。",
    };

    const inputData22 = { period: "" };
    it("ケース22：期間が空文字のとき、400 INVALID_PERIOD を返すことを確認する", async () => {
      const response = await request(inputData22);
      assert.equal(response.status, 400);
      assert.equal(response.contentType, "application/json");
      assert.deepEqual(response.body, invalidPeriodResponse);
      assert.deepEqual(response.listReadUserIds, []);
    });

    const inputData23 = { period: " " };
    it("ケース23：期間が空白のとき、400 INVALID_PERIOD を返すことを確認する", async () => {
      const response = await request(inputData23);
      assert.equal(response.status, 400);
      assert.equal(response.contentType, "application/json");
      assert.deepEqual(response.body, invalidPeriodResponse);
      assert.deepEqual(response.listReadUserIds, []);
    });

    const inputData24 = { period: "year" };
    it("ケース24：期間が定義のない期間のとき、400 INVALID_PERIOD を返すことを確認する", async () => {
      const response = await request(inputData24);
      assert.equal(response.status, 400);
      assert.equal(response.contentType, "application/json");
      assert.deepEqual(response.body, invalidPeriodResponse);
      assert.deepEqual(response.listReadUserIds, []);
    });

    const inputData25 = { period: "WEEK" };
    it("ケース25：期間が大文字のとき、400 INVALID_PERIOD を返すことを確認する", async () => {
      const response = await request(inputData25);
      assert.equal(response.status, 400);
      assert.equal(response.contentType, "application/json");
      assert.deepEqual(response.body, invalidPeriodResponse);
      assert.deepEqual(response.listReadUserIds, []);
    });

    const inputData26 = { period: " week " };
    it("ケース26：期間が前後に空白のある値のとき、400 INVALID_PERIOD を返すことを確認する", async () => {
      const response = await request(inputData26);
      assert.equal(response.status, 400);
      assert.equal(response.contentType, "application/json");
      assert.deepEqual(response.body, invalidPeriodResponse);
      assert.deepEqual(response.listReadUserIds, []);
    });

    const inputData27 = { period: "week,month" };
    it("ケース27：期間が複数の期間をつなげた値のとき、400 INVALID_PERIOD を返すことを確認する", async () => {
      const response = await request(inputData27);
      assert.equal(response.status, 400);
      assert.equal(response.contentType, "application/json");
      assert.deepEqual(response.body, invalidPeriodResponse);
      assert.deepEqual(response.listReadUserIds, []);
    });

    const inputData28 = { period: 1 };
    it("ケース28：期間が数値のとき、400 INVALID_PERIOD を返すことを確認する", async () => {
      const response = await request(inputData28);
      assert.equal(response.status, 400);
      assert.equal(response.contentType, "application/json");
      assert.deepEqual(response.body, invalidPeriodResponse);
      assert.deepEqual(response.listReadUserIds, []);
    });

    const inputData29 = { period: true };
    it("ケース29：期間が真偽値のとき、400 INVALID_PERIOD を返すことを確認する", async () => {
      const response = await request(inputData29);
      assert.equal(response.status, 400);
      assert.equal(response.contentType, "application/json");
      assert.deepEqual(response.body, invalidPeriodResponse);
      assert.deepEqual(response.listReadUserIds, []);
    });

    const inputData30 = { period: ["week"] };
    it("ケース30：期間が配列のとき、400 INVALID_PERIOD を返すことを確認する", async () => {
      const response = await request(inputData30);
      assert.equal(response.status, 400);
      assert.equal(response.contentType, "application/json");
      assert.deepEqual(response.body, invalidPeriodResponse);
      assert.deepEqual(response.listReadUserIds, []);
    });

    const inputData31 = { period: "week", now: "2027-01-03T14:59:59.999Z" }; // 日本時間 2027-01-03 23:59:59.999
    const expectedOutput31 = { period_start_date: "2026-12-28", period_end_date: "2027-01-03" };
    it("ケース31：UTC で 2027-01-03T14:59:59.999Z に week を指定したとき、日本時間で 2026-12-28 から 2027-01-03 までの期間であることを確認する", async () => {
      const body = await home(inputData31);
      assert.equal(body.period_start_date, expectedOutput31.period_start_date);
      assert.equal(body.period_end_date, expectedOutput31.period_end_date);
    });

    const inputData32 = { period: "week", now: "2027-01-03T15:00:00.000Z" }; // 日本時間 2027-01-04 00:00:00.000
    const expectedOutput32 = { period_start_date: "2027-01-04", period_end_date: "2027-01-04" };
    it("ケース32：UTC で 2027-01-03T15:00:00.000Z に week を指定したとき、日本時間で 2027-01-04 から 2027-01-04 までの期間であることを確認する", async () => {
      const body = await home(inputData32);
      assert.equal(body.period_start_date, expectedOutput32.period_start_date);
      assert.equal(body.period_end_date, expectedOutput32.period_end_date);
    });

    const inputData33 = { period: "month", now: "2026-12-31T14:59:59.999Z" }; // 日本時間 2026-12-31 23:59:59.999
    const expectedOutput33 = { period_start_date: "2026-12-01", period_end_date: "2026-12-31" };
    it("ケース33：UTC で 2026-12-31T14:59:59.999Z に month を指定したとき、日本時間で 2026-12-01 から 2026-12-31 までの期間であることを確認する", async () => {
      const body = await home(inputData33);
      assert.equal(body.period_start_date, expectedOutput33.period_start_date);
      assert.equal(body.period_end_date, expectedOutput33.period_end_date);
    });

    const inputData34 = { period: "month", now: "2026-12-31T15:00:00.000Z" }; // 日本時間 2027-01-01 00:00:00.000
    const expectedOutput34 = { period_start_date: "2027-01-01", period_end_date: "2027-01-01" };
    it("ケース34：UTC で 2026-12-31T15:00:00.000Z に month を指定したとき、日本時間で 2027-01-01 から 2027-01-01 までの期間であることを確認する", async () => {
      const body = await home(inputData34);
      assert.equal(body.period_start_date, expectedOutput34.period_start_date);
      assert.equal(body.period_end_date, expectedOutput34.period_end_date);
    });

    const inputData35 = {
      period: "week",
      me: { listWeightLogs: [weight("2026-11-01", 24)], listWalkSessions: [walk("2026-12-27T23:59:59.999+09:00", 1000)] },
      partner: { listWalkSessions: [walk("2026-12-27T23:59:59.999+09:00", 1000)] },
    };
    const expectedOutput35 = 0; // 期間内の距離（km）
    it("ケース35：week で散歩が開始日の 1 ミリ秒前のとき、期間内の距離は 0km であることを確認する", async () => {
      const body = await home(inputData35);
      assert.equal(body.me.distance_km, expectedOutput35);
      assert.equal(body.partner?.distance_km, expectedOutput35);
      assert.equal(body.distance_series.at(-1)?.me_distance_km, expectedOutput35);
      assert.equal(body.distance_series.at(-1)?.partner_distance_km, expectedOutput35);
    });

    const inputData36 = {
      period: "week",
      me: { listWeightLogs: [weight("2026-11-01", 24)], listWalkSessions: [walk("2026-12-28T00:00:00+09:00", 1000)] },
      partner: { listWalkSessions: [walk("2026-12-28T00:00:00+09:00", 1000)] },
    };
    const expectedOutput36 = 1; // 期間内の距離（km）
    it("ケース36：week で散歩が開始日の 0 時ちょうどのとき、期間内の距離は 1km であることを確認する", async () => {
      const body = await home(inputData36);
      assert.equal(body.me.distance_km, expectedOutput36);
      assert.equal(body.partner?.distance_km, expectedOutput36);
      assert.equal(body.distance_series.at(-1)?.me_distance_km, expectedOutput36);
      assert.equal(body.distance_series.at(-1)?.partner_distance_km, expectedOutput36);
    });

    const inputData37 = {
      period: "week",
      me: { listWeightLogs: [weight("2026-11-01", 24)], listWalkSessions: [walk("2026-12-30T23:59:59.999+09:00", 1000)] },
      partner: { listWalkSessions: [walk("2026-12-30T23:59:59.999+09:00", 1000)] },
    };
    const expectedOutput37 = 1; // 期間内の距離（km）
    it("ケース37：week で散歩が終了日の最後の 1 ミリ秒のとき、期間内の距離は 1km であることを確認する", async () => {
      const body = await home(inputData37);
      assert.equal(body.me.distance_km, expectedOutput37);
      assert.equal(body.partner?.distance_km, expectedOutput37);
      assert.equal(body.distance_series.at(-1)?.me_distance_km, expectedOutput37);
      assert.equal(body.distance_series.at(-1)?.partner_distance_km, expectedOutput37);
    });

    const inputData38 = {
      period: "week",
      me: { listWeightLogs: [weight("2026-11-01", 24)], listWalkSessions: [walk("2026-12-31T00:00:00+09:00", 1000)] },
      partner: { listWalkSessions: [walk("2026-12-31T00:00:00+09:00", 1000)] },
    };
    const expectedOutput38 = 0; // 期間内の距離（km）
    it("ケース38：week で散歩が終了日の翌日 0 時ちょうどのとき、期間内の距離は 0km であることを確認する", async () => {
      const body = await home(inputData38);
      assert.equal(body.me.distance_km, expectedOutput38);
      assert.equal(body.partner?.distance_km, expectedOutput38);
      assert.equal(body.distance_series.at(-1)?.me_distance_km, expectedOutput38);
      assert.equal(body.distance_series.at(-1)?.partner_distance_km, expectedOutput38);
    });

    const inputData39 = {
      period: "month",
      me: { listWeightLogs: [weight("2026-11-01", 24)], listWalkSessions: [walk("2026-11-30T23:59:59.999+09:00", 1000)] },
      partner: { listWalkSessions: [walk("2026-11-30T23:59:59.999+09:00", 1000)] },
    };
    const expectedOutput39 = 0; // 期間内の距離（km）
    it("ケース39：month で散歩が開始日の 1 ミリ秒前のとき、期間内の距離は 0km であることを確認する", async () => {
      const body = await home(inputData39);
      assert.equal(body.me.distance_km, expectedOutput39);
      assert.equal(body.partner?.distance_km, expectedOutput39);
      assert.equal(body.distance_series.at(-1)?.me_distance_km, expectedOutput39);
      assert.equal(body.distance_series.at(-1)?.partner_distance_km, expectedOutput39);
    });

    const inputData40 = {
      period: "month",
      me: { listWeightLogs: [weight("2026-11-01", 24)], listWalkSessions: [walk("2026-12-01T00:00:00+09:00", 1000)] },
      partner: { listWalkSessions: [walk("2026-12-01T00:00:00+09:00", 1000)] },
    };
    const expectedOutput40 = 1; // 期間内の距離（km）
    it("ケース40：month で散歩が開始日の 0 時ちょうどのとき、期間内の距離は 1km であることを確認する", async () => {
      const body = await home(inputData40);
      assert.equal(body.me.distance_km, expectedOutput40);
      assert.equal(body.partner?.distance_km, expectedOutput40);
      assert.equal(body.distance_series.at(-1)?.me_distance_km, expectedOutput40);
      assert.equal(body.distance_series.at(-1)?.partner_distance_km, expectedOutput40);
    });

    const inputData41 = {
      period: "month",
      me: { listWeightLogs: [weight("2026-11-01", 24)], listWalkSessions: [walk("2026-12-30T23:59:59.999+09:00", 1000)] },
      partner: { listWalkSessions: [walk("2026-12-30T23:59:59.999+09:00", 1000)] },
    };
    const expectedOutput41 = 1; // 期間内の距離（km）
    it("ケース41：month で散歩が終了日の最後の 1 ミリ秒のとき、期間内の距離は 1km であることを確認する", async () => {
      const body = await home(inputData41);
      assert.equal(body.me.distance_km, expectedOutput41);
      assert.equal(body.partner?.distance_km, expectedOutput41);
      assert.equal(body.distance_series.at(-1)?.me_distance_km, expectedOutput41);
      assert.equal(body.distance_series.at(-1)?.partner_distance_km, expectedOutput41);
    });

    const inputData42 = {
      period: "month",
      me: { listWeightLogs: [weight("2026-11-01", 24)], listWalkSessions: [walk("2026-12-31T00:00:00+09:00", 1000)] },
      partner: { listWalkSessions: [walk("2026-12-31T00:00:00+09:00", 1000)] },
    };
    const expectedOutput42 = 0; // 期間内の距離（km）
    it("ケース42：month で散歩が終了日の翌日 0 時ちょうどのとき、期間内の距離は 0km であることを確認する", async () => {
      const body = await home(inputData42);
      assert.equal(body.me.distance_km, expectedOutput42);
      assert.equal(body.partner?.distance_km, expectedOutput42);
      assert.equal(body.distance_series.at(-1)?.me_distance_km, expectedOutput42);
      assert.equal(body.distance_series.at(-1)?.partner_distance_km, expectedOutput42);
    });

    const inputData43 = {
      period: "start",
      me: { listWeightLogs: [weight("2026-11-01", 24)], listWalkSessions: [walk("2026-10-31T23:59:59.999+09:00", 1000)] },
      partner: { listWalkSessions: [walk("2026-10-31T23:59:59.999+09:00", 1000)] },
    };
    const expectedOutput43 = 0; // 期間内の距離（km）
    it("ケース43：start で散歩が開始日の 1 ミリ秒前のとき、期間内の距離は 0km であることを確認する", async () => {
      const body = await home(inputData43);
      assert.equal(body.me.distance_km, expectedOutput43);
      assert.equal(body.partner?.distance_km, expectedOutput43);
      assert.equal(body.distance_series.at(-1)?.me_distance_km, expectedOutput43);
      assert.equal(body.distance_series.at(-1)?.partner_distance_km, expectedOutput43);
    });

    const inputData44 = {
      period: "start",
      me: { listWeightLogs: [weight("2026-11-01", 24)], listWalkSessions: [walk("2026-11-01T00:00:00+09:00", 1000)] },
      partner: { listWalkSessions: [walk("2026-11-01T00:00:00+09:00", 1000)] },
    };
    const expectedOutput44 = 1; // 期間内の距離（km）
    it("ケース44：start で散歩が開始日の 0 時ちょうどのとき、期間内の距離は 1km であることを確認する", async () => {
      const body = await home(inputData44);
      assert.equal(body.me.distance_km, expectedOutput44);
      assert.equal(body.partner?.distance_km, expectedOutput44);
      assert.equal(body.distance_series.at(-1)?.me_distance_km, expectedOutput44);
      assert.equal(body.distance_series.at(-1)?.partner_distance_km, expectedOutput44);
    });

    const inputData45 = {
      period: "start",
      me: { listWeightLogs: [weight("2026-11-01", 24)], listWalkSessions: [walk("2026-12-30T23:59:59.999+09:00", 1000)] },
      partner: { listWalkSessions: [walk("2026-12-30T23:59:59.999+09:00", 1000)] },
    };
    const expectedOutput45 = 1; // 期間内の距離（km）
    it("ケース45：start で散歩が終了日の最後の 1 ミリ秒のとき、期間内の距離は 1km であることを確認する", async () => {
      const body = await home(inputData45);
      assert.equal(body.me.distance_km, expectedOutput45);
      assert.equal(body.partner?.distance_km, expectedOutput45);
      assert.equal(body.distance_series.at(-1)?.me_distance_km, expectedOutput45);
      assert.equal(body.distance_series.at(-1)?.partner_distance_km, expectedOutput45);
    });

    const inputData46 = {
      period: "start",
      me: { listWeightLogs: [weight("2026-11-01", 24)], listWalkSessions: [walk("2026-12-31T00:00:00+09:00", 1000)] },
      partner: { listWalkSessions: [walk("2026-12-31T00:00:00+09:00", 1000)] },
    };
    const expectedOutput46 = 0; // 期間内の距離（km）
    it("ケース46：start で散歩が終了日の翌日 0 時ちょうどのとき、期間内の距離は 0km であることを確認する", async () => {
      const body = await home(inputData46);
      assert.equal(body.me.distance_km, expectedOutput46);
      assert.equal(body.partner?.distance_km, expectedOutput46);
      assert.equal(body.distance_series.at(-1)?.me_distance_km, expectedOutput46);
      assert.equal(body.distance_series.at(-1)?.partner_distance_km, expectedOutput46);
    });
  });

  // 暫定仕様：身長 100cm では体重の数値と BMI が一致する
  describe("体型ステージ", () => {
    const inputData1 = { currentWeightKg: 0.1, heightCm: 100, targetWeightKg: null }; // BMI 0.1
    const expectedOutput1 = 1;
    it("ケース1：BMI 0.1 のとき、体型ステージ 1 であることを確認する", () => {
      assert.equal(calculateBodyStage(inputData1), expectedOutput1);
    });

    const inputData2 = { currentWeightKg: 100, heightCm: 100, targetWeightKg: null }; // BMI 100
    const expectedOutput2 = 10;
    it("ケース2：BMI 100 のとき、体型ステージ 10 であることを確認する", () => {
      assert.equal(calculateBodyStage(inputData2), expectedOutput2);
    });

    const inputData3 = { currentWeightKg: 18.49, heightCm: 100, targetWeightKg: null }; // BMI 18.49
    const expectedOutput3 = 1;
    it("ケース3：BMI 18.49 のとき、体型ステージ 1 であることを確認する", () => {
      assert.equal(calculateBodyStage(inputData3), expectedOutput3);
    });

    const inputData4 = { currentWeightKg: 18.5, heightCm: 100, targetWeightKg: null }; // BMI 18.5
    const expectedOutput4 = 2;
    it("ケース4：BMI 18.5 のとき、体型ステージ 2 であることを確認する", () => {
      assert.equal(calculateBodyStage(inputData4), expectedOutput4);
    });

    const inputData5 = { currentWeightKg: 18.51, heightCm: 100, targetWeightKg: null }; // BMI 18.51
    const expectedOutput5 = 2;
    it("ケース5：BMI 18.51 のとき、体型ステージ 2 であることを確認する", () => {
      assert.equal(calculateBodyStage(inputData5), expectedOutput5);
    });

    const inputData6 = { currentWeightKg: 19.99, heightCm: 100, targetWeightKg: null }; // BMI 19.99
    const expectedOutput6 = 2;
    it("ケース6：BMI 19.99 のとき、体型ステージ 2 であることを確認する", () => {
      assert.equal(calculateBodyStage(inputData6), expectedOutput6);
    });

    const inputData7 = { currentWeightKg: 20, heightCm: 100, targetWeightKg: null }; // BMI 20
    const expectedOutput7 = 3;
    it("ケース7：BMI 20 のとき、体型ステージ 3 であることを確認する", () => {
      assert.equal(calculateBodyStage(inputData7), expectedOutput7);
    });

    const inputData8 = { currentWeightKg: 20.01, heightCm: 100, targetWeightKg: null }; // BMI 20.01
    const expectedOutput8 = 3;
    it("ケース8：BMI 20.01 のとき、体型ステージ 3 であることを確認する", () => {
      assert.equal(calculateBodyStage(inputData8), expectedOutput8);
    });

    const inputData9 = { currentWeightKg: 21.49, heightCm: 100, targetWeightKg: null }; // BMI 21.49
    const expectedOutput9 = 3;
    it("ケース9：BMI 21.49 のとき、体型ステージ 3 であることを確認する", () => {
      assert.equal(calculateBodyStage(inputData9), expectedOutput9);
    });

    const inputData10 = { currentWeightKg: 21.5, heightCm: 100, targetWeightKg: null }; // BMI 21.5
    const expectedOutput10 = 4;
    it("ケース10：BMI 21.5 のとき、体型ステージ 4 であることを確認する", () => {
      assert.equal(calculateBodyStage(inputData10), expectedOutput10);
    });

    const inputData11 = { currentWeightKg: 21.51, heightCm: 100, targetWeightKg: null }; // BMI 21.51
    const expectedOutput11 = 4;
    it("ケース11：BMI 21.51 のとき、体型ステージ 4 であることを確認する", () => {
      assert.equal(calculateBodyStage(inputData11), expectedOutput11);
    });

    const inputData12 = { currentWeightKg: 22.99, heightCm: 100, targetWeightKg: null }; // BMI 22.99
    const expectedOutput12 = 4;
    it("ケース12：BMI 22.99 のとき、体型ステージ 4 であることを確認する", () => {
      assert.equal(calculateBodyStage(inputData12), expectedOutput12);
    });

    const inputData13 = { currentWeightKg: 23, heightCm: 100, targetWeightKg: null }; // BMI 23
    const expectedOutput13 = 5;
    it("ケース13：BMI 23 のとき、体型ステージ 5 であることを確認する", () => {
      assert.equal(calculateBodyStage(inputData13), expectedOutput13);
    });

    const inputData14 = { currentWeightKg: 23.01, heightCm: 100, targetWeightKg: null }; // BMI 23.01
    const expectedOutput14 = 5;
    it("ケース14：BMI 23.01 のとき、体型ステージ 5 であることを確認する", () => {
      assert.equal(calculateBodyStage(inputData14), expectedOutput14);
    });

    const inputData15 = { currentWeightKg: 24.99, heightCm: 100, targetWeightKg: null }; // BMI 24.99
    const expectedOutput15 = 5;
    it("ケース15：BMI 24.99 のとき、体型ステージ 5 であることを確認する", () => {
      assert.equal(calculateBodyStage(inputData15), expectedOutput15);
    });

    const inputData16 = { currentWeightKg: 25, heightCm: 100, targetWeightKg: null }; // BMI 25
    const expectedOutput16 = 6;
    it("ケース16：BMI 25 のとき、体型ステージ 6 であることを確認する", () => {
      assert.equal(calculateBodyStage(inputData16), expectedOutput16);
    });

    const inputData17 = { currentWeightKg: 25.01, heightCm: 100, targetWeightKg: null }; // BMI 25.01
    const expectedOutput17 = 6;
    it("ケース17：BMI 25.01 のとき、体型ステージ 6 であることを確認する", () => {
      assert.equal(calculateBodyStage(inputData17), expectedOutput17);
    });

    const inputData18 = { currentWeightKg: 27.49, heightCm: 100, targetWeightKg: null }; // BMI 27.49
    const expectedOutput18 = 6;
    it("ケース18：BMI 27.49 のとき、体型ステージ 6 であることを確認する", () => {
      assert.equal(calculateBodyStage(inputData18), expectedOutput18);
    });

    const inputData19 = { currentWeightKg: 27.5, heightCm: 100, targetWeightKg: null }; // BMI 27.5
    const expectedOutput19 = 7;
    it("ケース19：BMI 27.5 のとき、体型ステージ 7 であることを確認する", () => {
      assert.equal(calculateBodyStage(inputData19), expectedOutput19);
    });

    const inputData20 = { currentWeightKg: 27.51, heightCm: 100, targetWeightKg: null }; // BMI 27.51
    const expectedOutput20 = 7;
    it("ケース20：BMI 27.51 のとき、体型ステージ 7 であることを確認する", () => {
      assert.equal(calculateBodyStage(inputData20), expectedOutput20);
    });

    const inputData21 = { currentWeightKg: 29.99, heightCm: 100, targetWeightKg: null }; // BMI 29.99
    const expectedOutput21 = 7;
    it("ケース21：BMI 29.99 のとき、体型ステージ 7 であることを確認する", () => {
      assert.equal(calculateBodyStage(inputData21), expectedOutput21);
    });

    const inputData22 = { currentWeightKg: 30, heightCm: 100, targetWeightKg: null }; // BMI 30
    const expectedOutput22 = 8;
    it("ケース22：BMI 30 のとき、体型ステージ 8 であることを確認する", () => {
      assert.equal(calculateBodyStage(inputData22), expectedOutput22);
    });

    const inputData23 = { currentWeightKg: 30.01, heightCm: 100, targetWeightKg: null }; // BMI 30.01
    const expectedOutput23 = 8;
    it("ケース23：BMI 30.01 のとき、体型ステージ 8 であることを確認する", () => {
      assert.equal(calculateBodyStage(inputData23), expectedOutput23);
    });

    const inputData24 = { currentWeightKg: 32.49, heightCm: 100, targetWeightKg: null }; // BMI 32.49
    const expectedOutput24 = 8;
    it("ケース24：BMI 32.49 のとき、体型ステージ 8 であることを確認する", () => {
      assert.equal(calculateBodyStage(inputData24), expectedOutput24);
    });

    const inputData25 = { currentWeightKg: 32.5, heightCm: 100, targetWeightKg: null }; // BMI 32.5
    const expectedOutput25 = 9;
    it("ケース25：BMI 32.5 のとき、体型ステージ 9 であることを確認する", () => {
      assert.equal(calculateBodyStage(inputData25), expectedOutput25);
    });

    const inputData26 = { currentWeightKg: 32.51, heightCm: 100, targetWeightKg: null }; // BMI 32.51
    const expectedOutput26 = 9;
    it("ケース26：BMI 32.51 のとき、体型ステージ 9 であることを確認する", () => {
      assert.equal(calculateBodyStage(inputData26), expectedOutput26);
    });

    const inputData27 = { currentWeightKg: 34.99, heightCm: 100, targetWeightKg: null }; // BMI 34.99
    const expectedOutput27 = 9;
    it("ケース27：BMI 34.99 のとき、体型ステージ 9 であることを確認する", () => {
      assert.equal(calculateBodyStage(inputData27), expectedOutput27);
    });

    const inputData28 = { currentWeightKg: 35, heightCm: 100, targetWeightKg: null }; // BMI 35
    const expectedOutput28 = 10;
    it("ケース28：BMI 35 のとき、体型ステージ 10 であることを確認する", () => {
      assert.equal(calculateBodyStage(inputData28), expectedOutput28);
    });

    const inputData29 = { currentWeightKg: 35.01, heightCm: 100, targetWeightKg: null }; // BMI 35.01
    const expectedOutput29 = 10;
    it("ケース29：BMI 35.01 のとき、体型ステージ 10 であることを確認する", () => {
      assert.equal(calculateBodyStage(inputData29), expectedOutput29);
    });

    const inputData30 = { currentWeightKg: null, heightCm: 170, targetWeightKg: null };
    const expectedOutput30 = 5;
    it("ケース30：体重・目標体重の記録がない のとき、体型ステージ 5 であることを確認する", () => {
      assert.equal(calculateBodyStage(inputData30), expectedOutput30);
    });

    const inputData31 = { currentWeightKg: 70, heightCm: null, targetWeightKg: null };
    const expectedOutput31 = 5;
    it("ケース31：身長が未登録 のとき、体型ステージ 5 であることを確認する", () => {
      assert.equal(calculateBodyStage(inputData31), expectedOutput31);
    });

    const inputData32 = { currentWeightKg: 70, heightCm: 0, targetWeightKg: null };
    const expectedOutput32 = 5;
    it("ケース32：身長が 0cm のとき、体型ステージ 5 であることを確認する", () => {
      assert.equal(calculateBodyStage(inputData32), expectedOutput32);
    });

    const inputData33 = { currentWeightKg: 70, heightCm: -1, targetWeightKg: null };
    const expectedOutput33 = 5;
    it("ケース33：身長が -1cm のとき、体型ステージ 5 であることを確認する", () => {
      assert.equal(calculateBodyStage(inputData33), expectedOutput33);
    });

    const inputData34 = { currentWeightKg: 0, heightCm: 170, targetWeightKg: 60 };
    const expectedOutput34 = 5;
    it("ケース34：体重が 0kg のとき、体型ステージ 5 であることを確認する", () => {
      assert.equal(calculateBodyStage(inputData34), expectedOutput34);
    });

    const inputData35 = { currentWeightKg: -1, heightCm: 170, targetWeightKg: 60 };
    const expectedOutput35 = 5;
    it("ケース35：体重が -1kg のとき、体型ステージ 5 であることを確認する", () => {
      assert.equal(calculateBodyStage(inputData35), expectedOutput35);
    });

    const inputData36 = { currentWeightKg: null, heightCm: 170, targetWeightKg: 0 };
    const expectedOutput36 = 5;
    it("ケース36：体重が未記録で目標体重が 0kg のとき、体型ステージ 5 であることを確認する", () => {
      assert.equal(calculateBodyStage(inputData36), expectedOutput36);
    });

    const inputData37 = {
      me: { user: { heightCm: 200, targetWeightKg: null }, listWeightLogs: [weight("2026-12-30", 100)] },
      partner: { user: { heightCm: 200, targetWeightKg: null }, listWeightLogs: [weight("2026-12-30", 100)] },
    }; // BMI 25
    const expectedOutput37 = 6;
    it("ケース37：身長 200cm・体重 100kg のとき、ホームには自分とパートナーそれぞれの体型ステージ 6 を返すことを確認する", async () => {
      const body = await home(inputData37);
      assert.equal(body.me.body_stage, expectedOutput37);
      assert.equal(body.partner?.body_stage, expectedOutput37);
    });

    const inputData38 = {
      me: { user: { heightCm: 200, targetWeightKg: null }, listWeightLogs: [weight("2026-12-30", 74)] },
      partner: { user: { heightCm: 200, targetWeightKg: null }, listWeightLogs: [weight("2026-12-30", 74)] },
    }; // BMI 18.5
    const expectedOutput38 = 2;
    it("ケース38：身長 200cm・体重 74kg のとき、ホームには自分とパートナーそれぞれの体型ステージ 2 を返すことを確認する", async () => {
      const body = await home(inputData38);
      assert.equal(body.me.body_stage, expectedOutput38);
      assert.equal(body.partner?.body_stage, expectedOutput38);
    });

    const inputData39 = {
      me: { user: { heightCm: 200, targetWeightKg: 60 }, listWeightLogs: [weight("2026-12-30", 80), weight("2026-12-29", 140)] },
      partner: { user: { heightCm: 200, targetWeightKg: 60 }, listWeightLogs: [weight("2026-12-30", 80), weight("2026-12-29", 140)] },
    }; // 最新の体重は 80kg、BMI 20
    const expectedOutput39 = 3;
    it("ケース39：複数日の記録があるとき、ホームには自分とパートナーそれぞれの体型ステージ 3 を返すことを確認する", async () => {
      const body = await home(inputData39);
      assert.equal(body.me.body_stage, expectedOutput39);
      assert.equal(body.partner?.body_stage, expectedOutput39);
    });

    const inputData40 = {
      me: { user: { heightCm: 200, targetWeightKg: 60 }, listWeightLogs: [weight("2026-11-01", 120)] },
      partner: { user: { heightCm: 200, targetWeightKg: 60 }, listWeightLogs: [weight("2026-11-01", 120)] },
    }; // BMI 30
    const expectedOutput40 = 8;
    it("ケース40：期間より前の体重記録しかないとき、ホームには自分とパートナーそれぞれの体型ステージ 8 を返すことを確認する", async () => {
      const body = await home(inputData40);
      assert.equal(body.me.body_stage, expectedOutput40);
      assert.equal(body.partner?.body_stage, expectedOutput40);
    });

    const inputData41 = {
      me: { user: { heightCm: 200, targetWeightKg: 84 }, listWeightLogs: [] },
      partner: { user: { heightCm: 200, targetWeightKg: 84 }, listWeightLogs: [] },
    }; // 目標体重で計算すると BMI 21
    const expectedOutput41 = 3;
    it("ケース41：体重記録がなく目標体重があるとき、ホームには自分とパートナーそれぞれの体型ステージ 3 を返すことを確認する", async () => {
      const body = await home(inputData41);
      assert.equal(body.me.body_stage, expectedOutput41);
      assert.equal(body.partner?.body_stage, expectedOutput41);
    });

    const inputData42 = {
      me: { user: { heightCm: 200, targetWeightKg: null }, listWeightLogs: [] },
      partner: { user: { heightCm: 200, targetWeightKg: null }, listWeightLogs: [] },
    };
    const expectedOutput42 = 5;
    it("ケース42：体重記録も目標体重もないとき、ホームには自分とパートナーそれぞれの体型ステージ 5 を返すことを確認する", async () => {
      const body = await home(inputData42);
      assert.equal(body.me.body_stage, expectedOutput42);
      assert.equal(body.partner?.body_stage, expectedOutput42);
    });
  });

  describe("体重変化", () => {
    const inputData1 = { me: { listWeightLogs: [] }, partner: { listWeightLogs: [] } };
    const expectedOutput1 = null;
    it("ケース1：体重記録が 0 件のとき、ふたりそれぞれの体重変化は null であることを確認する", async () => {
      const body = await home(inputData1);
      assert.equal(body.me.weight_change_kg, expectedOutput1);
      assert.equal(body.partner?.weight_change_kg, expectedOutput1);
    });

    const inputData2 = { me: { listWeightLogs: [weight("2026-12-27", 24)] }, partner: { listWeightLogs: [weight("2026-12-27", 34)] } };
    const expectedOutput2 = null;
    it("ケース2：開始日の前日にだけ記録があるとき、ふたりそれぞれの体重変化は null であることを確認する", async () => {
      const body = await home(inputData2);
      assert.equal(body.me.weight_change_kg, expectedOutput2);
      assert.equal(body.partner?.weight_change_kg, expectedOutput2);
    });

    const inputData3 = { me: { listWeightLogs: [weight("2026-12-31", 24)] }, partner: { listWeightLogs: [weight("2026-12-31", 34)] } };
    const expectedOutput3 = null;
    it("ケース3：終了日の翌日にだけ記録があるとき、ふたりそれぞれの体重変化は null であることを確認する", async () => {
      const body = await home(inputData3);
      assert.equal(body.me.weight_change_kg, expectedOutput3);
      assert.equal(body.partner?.weight_change_kg, expectedOutput3);
    });

    const inputData4 = {
      me: { listWeightLogs: [weight("2026-12-27", 24), weight("2026-12-28", 23.9)] },
      partner: { listWeightLogs: [weight("2026-12-27", 34), weight("2026-12-28", 33.9)] },
    };
    const expectedOutput4 = -0.1;
    it("ケース4：開始日の前日と開始日に記録があるとき、ふたりそれぞれの体重変化は -0.1kg であることを確認する", async () => {
      const body = await home(inputData4);
      assert.equal(body.me.weight_change_kg, expectedOutput4);
      assert.equal(body.partner?.weight_change_kg, expectedOutput4);
    });

    const inputData5 = {
      me: { listWeightLogs: [weight("2026-12-27", 24), weight("2026-12-30", 23.5)] },
      partner: { listWeightLogs: [weight("2026-12-27", 34), weight("2026-12-30", 33.5)] },
    };
    const expectedOutput5 = -0.5;
    it("ケース5：開始日の前日と終了日に記録があるとき、ふたりそれぞれの体重変化は -0.5kg であることを確認する", async () => {
      const body = await home(inputData5);
      assert.equal(body.me.weight_change_kg, expectedOutput5);
      assert.equal(body.partner?.weight_change_kg, expectedOutput5);
    });

    const inputData6 = { me: { listWeightLogs: [weight("2026-12-28", 24)] }, partner: { listWeightLogs: [weight("2026-12-28", 34)] } };
    const expectedOutput6 = 0;
    it("ケース6：開始日にだけ記録があるとき、ふたりそれぞれの体重変化は 0kg であることを確認する", async () => {
      const body = await home(inputData6);
      assert.equal(body.me.weight_change_kg, expectedOutput6);
      assert.equal(body.partner?.weight_change_kg, expectedOutput6);
    });

    const inputData7 = { me: { listWeightLogs: [weight("2026-12-29", 24)] }, partner: { listWeightLogs: [weight("2026-12-29", 34)] } };
    const expectedOutput7 = 0;
    it("ケース7：期間の途中に 1 件だけ記録があるとき、ふたりそれぞれの体重変化は 0kg であることを確認する", async () => {
      const body = await home(inputData7);
      assert.equal(body.me.weight_change_kg, expectedOutput7);
      assert.equal(body.partner?.weight_change_kg, expectedOutput7);
    });

    const inputData8 = { me: { listWeightLogs: [weight("2026-12-30", 24)] }, partner: { listWeightLogs: [weight("2026-12-30", 34)] } };
    const expectedOutput8 = 0;
    it("ケース8：終了日にだけ記録があるとき、ふたりそれぞれの体重変化は 0kg であることを確認する", async () => {
      const body = await home(inputData8);
      assert.equal(body.me.weight_change_kg, expectedOutput8);
      assert.equal(body.partner?.weight_change_kg, expectedOutput8);
    });

    const inputData9 = {
      me: { listWeightLogs: [weight("2026-12-28", 24), weight("2026-12-30", 23.7)] },
      partner: { listWeightLogs: [weight("2026-12-28", 34), weight("2026-12-30", 33.7)] },
    };
    const expectedOutput9 = -0.3;
    it("ケース9：期間前の記録がなく期間内に複数あるとき、ふたりそれぞれの体重変化は -0.3kg であることを確認する", async () => {
      const body = await home(inputData9);
      assert.equal(body.me.weight_change_kg, expectedOutput9);
      assert.equal(body.partner?.weight_change_kg, expectedOutput9);
    });

    const inputData10 = {
      me: { listWeightLogs: [weight("2026-12-01", 30), weight("2026-12-27", 24), weight("2026-12-30", 23)] },
      partner: { listWeightLogs: [weight("2026-12-01", 40), weight("2026-12-27", 34), weight("2026-12-30", 33)] },
    };
    const expectedOutput10 = -1;
    it("ケース10：期間前に複数の記録があるとき、ふたりそれぞれの体重変化は -1kg であることを確認する", async () => {
      const body = await home(inputData10);
      assert.equal(body.me.weight_change_kg, expectedOutput10);
      assert.equal(body.partner?.weight_change_kg, expectedOutput10);
    });

    const inputData11 = {
      me: { listWeightLogs: [weight("2026-12-27", 24), weight("2026-12-30", 24)] },
      partner: { listWeightLogs: [weight("2026-12-27", 34), weight("2026-12-30", 34)] },
    };
    const expectedOutput11 = 0;
    it("ケース11：体重が変わらないとき、ふたりそれぞれの体重変化は 0kg であることを確認する", async () => {
      const body = await home(inputData11);
      assert.equal(body.me.weight_change_kg, expectedOutput11);
      assert.equal(body.partner?.weight_change_kg, expectedOutput11);
    });

    const inputData12 = {
      me: { listWeightLogs: [weight("2026-12-27", 24), weight("2026-12-30", 24.1)] },
      partner: { listWeightLogs: [weight("2026-12-27", 34), weight("2026-12-30", 34.1)] },
    };
    const expectedOutput12 = 0.1;
    it("ケース12：体重が 0.1kg 増えたとき、ふたりそれぞれの体重変化は 0.1kg であることを確認する", async () => {
      const body = await home(inputData12);
      assert.equal(body.me.weight_change_kg, expectedOutput12);
      assert.equal(body.partner?.weight_change_kg, expectedOutput12);
    });

    const inputData13 = {
      me: { listWeightLogs: [weight("2026-12-27", 24), weight("2026-12-30", 23.9)] },
      partner: { listWeightLogs: [weight("2026-12-27", 34), weight("2026-12-30", 33.9)] },
    };
    const expectedOutput13 = -0.1;
    it("ケース13：体重が 0.1kg 減ったとき、ふたりそれぞれの体重変化は -0.1kg であることを確認する", async () => {
      const body = await home(inputData13);
      assert.equal(body.me.weight_change_kg, expectedOutput13);
      assert.equal(body.partner?.weight_change_kg, expectedOutput13);
    });

    const inputData14 = {
      me: { listWeightLogs: [weight("2026-12-27", 24), weight("2026-12-30", 23.5), weight("2026-12-31", 20)] },
      partner: { listWeightLogs: [weight("2026-12-27", 34), weight("2026-12-30", 33.5), weight("2026-12-31", 30)] },
    };
    const expectedOutput14 = -0.5;
    it("ケース14：終了日の翌日にも記録があるとき、ふたりそれぞれの体重変化は -0.5kg であることを確認する", async () => {
      const body = await home(inputData14);
      assert.equal(body.me.weight_change_kg, expectedOutput14);
      assert.equal(body.partner?.weight_change_kg, expectedOutput14);
    });

    const listPeriodWeights = [
      weight("2026-11-01", 26),
      weight("2026-11-30", 24.5),
      weight("2026-12-01", 24),
      weight("2026-12-27", 23.5),
      weight("2026-12-30", 23),
    ];

    const inputData15 = { period: "week", me: { listWeightLogs: listPeriodWeights } };
    const expectedOutput15 = -0.5;
    it("ケース15：week を指定したとき、体重変化は -0.5kg であることを確認する", async () => {
      const body = await home(inputData15);
      assert.equal(body.me.weight_change_kg, expectedOutput15);
    });

    const inputData16 = { period: "month", me: { listWeightLogs: listPeriodWeights } };
    const expectedOutput16 = -1.5;
    it("ケース16：month を指定したとき、体重変化は -1.5kg であることを確認する", async () => {
      const body = await home(inputData16);
      assert.equal(body.me.weight_change_kg, expectedOutput16);
    });

    const inputData17 = { period: "start", me: { listWeightLogs: listPeriodWeights } };
    const expectedOutput17 = -3;
    it("ケース17：start を指定したとき、体重変化は -3kg であることを確認する", async () => {
      const body = await home(inputData17);
      assert.equal(body.me.weight_change_kg, expectedOutput17);
    });
  });

  describe("散歩距離", () => {
    const inputData1 = { me: { listWalkSessions: [] }, partner: { listWalkSessions: [] } };
    const expectedOutput1 = 0;
    it("ケース1：散歩記録が 0 件のとき、期間内の距離は 0km であることを確認する", async () => {
      const body = await home(inputData1);
      assert.equal(body.me.distance_km, expectedOutput1);
      assert.equal(body.partner?.distance_km, expectedOutput1);
    });

    const inputData2 = { me: { listWalkSessions: [walk("2026-12-29", 0)] }, partner: { listWalkSessions: [walk("2026-12-29", 0)] } };
    const expectedOutput2 = 0;
    it("ケース2：散歩距離が 0m のとき、期間内の距離は 0km であることを確認する", async () => {
      const body = await home(inputData2);
      assert.equal(body.me.distance_km, expectedOutput2);
      assert.equal(body.partner?.distance_km, expectedOutput2);
    });

    const inputData3 = { me: { listWalkSessions: [walk("2026-12-29", 49)] }, partner: { listWalkSessions: [walk("2026-12-29", 49)] } };
    const expectedOutput3 = 0;
    it("ケース3：散歩距離が 49m のとき、期間内の距離は 0km であることを確認する", async () => {
      const body = await home(inputData3);
      assert.equal(body.me.distance_km, expectedOutput3);
      assert.equal(body.partner?.distance_km, expectedOutput3);
    });

    const inputData4 = { me: { listWalkSessions: [walk("2026-12-29", 50)] }, partner: { listWalkSessions: [walk("2026-12-29", 50)] } };
    const expectedOutput4 = 0.1;
    it("ケース4：散歩距離が 50m のとき、期間内の距離は 0.1km であることを確認する", async () => {
      const body = await home(inputData4);
      assert.equal(body.me.distance_km, expectedOutput4);
      assert.equal(body.partner?.distance_km, expectedOutput4);
    });

    const inputData5 = { me: { listWalkSessions: [walk("2026-12-29", 100)] }, partner: { listWalkSessions: [walk("2026-12-29", 100)] } };
    const expectedOutput5 = 0.1;
    it("ケース5：散歩距離が 100m のとき、期間内の距離は 0.1km であることを確認する", async () => {
      const body = await home(inputData5);
      assert.equal(body.me.distance_km, expectedOutput5);
      assert.equal(body.partner?.distance_km, expectedOutput5);
    });

    const inputData6 = {
      me: { listWalkSessions: [walk("2026-12-29", 400), walk("2026-12-29", 600)] },
      partner: { listWalkSessions: [walk("2026-12-29", 400), walk("2026-12-29", 600)] },
    };
    const expectedOutput6 = 1;
    it("ケース6：同じ日に複数回散歩したとき、期間内の距離は 1km であることを確認する", async () => {
      const body = await home(inputData6);
      assert.equal(body.me.distance_km, expectedOutput6);
      assert.equal(body.partner?.distance_km, expectedOutput6);
    });

    const inputData7 = {
      me: { listWalkSessions: [walk("2026-12-29", 40), walk("2026-12-29", 40), walk("2026-12-29", 40)] },
      partner: { listWalkSessions: [walk("2026-12-29", 40), walk("2026-12-29", 40), walk("2026-12-29", 40)] },
    };
    const expectedOutput7 = 0.1;
    it("ケース7：40m の散歩を 3 回したとき、期間内の距離は 0.1km であることを確認する", async () => {
      const body = await home(inputData7);
      assert.equal(body.me.distance_km, expectedOutput7);
      assert.equal(body.partner?.distance_km, expectedOutput7);
    });

    const inputData8 = {
      me: { listWalkSessions: [walk("2026-12-29", 1200)] },
      event: {
        requestContext: { authorizer: { jwt: { claims: { sub: "usr_me" } } } },
        queryStringParameters: { period: "week", distance_km: "10", manual_distance_km: "10" },
        body: JSON.stringify({ distance_km: 10 }),
      },
    }; // 実測は 1200m、手動で送る距離は 10km
    const expectedOutput8 = 1.2;
    it("ケース8：リクエストで手動の距離を送ったとき、その値は加算されず実測の散歩距離だけであることを確認する", async () => {
      const body = await home(inputData8);
      assert.equal(body.me.distance_km, expectedOutput8);
      assert.equal(body.travel_challenge?.me_total_distance_km, expectedOutput8);
    });
  });

  describe("リード判定", () => {
    const inputData1 = {
      me: { listWeightLogs: [weight("2026-12-27", 24), weight("2026-12-30", 23)] },
      partner: { listWeightLogs: [weight("2026-12-27", 30), weight("2026-12-30", 29.5)] },
    }; // 自分の体重変化 -1kg、パートナーの体重変化 -0.5kg
    const expectedOutput1 = { leader: "me", diff_kg: 0.5 };
    it("ケース1：自分の体重変化が-1kg、パートナーが-0.5kgのとき、自分が 0.5kg のリードであることを確認する", async () => {
      const body = await home(inputData1);
      assert.deepEqual(body.lead.weight, expectedOutput1);
    });

    const inputData2 = {
      me: { listWeightLogs: [weight("2026-12-27", 24), weight("2026-12-30", 23.5)] },
      partner: { listWeightLogs: [weight("2026-12-27", 30), weight("2026-12-30", 29)] },
    }; // 自分の体重変化 -0.5kg、パートナーの体重変化 -1kg
    const expectedOutput2 = { leader: "partner", diff_kg: 0.5 };
    it("ケース2：自分の体重変化が-0.5kg、パートナーが-1kgのとき、パートナーが 0.5kg のリードであることを確認する", async () => {
      const body = await home(inputData2);
      assert.deepEqual(body.lead.weight, expectedOutput2);
    });

    const inputData3 = {
      me: { listWeightLogs: [weight("2026-12-27", 24), weight("2026-12-30", 23.9)] },
      partner: { listWeightLogs: [weight("2026-12-27", 30), weight("2026-12-30", 30)] },
    }; // 自分の体重変化 -0.1kg、パートナーの体重変化 0kg
    const expectedOutput3 = { leader: "me", diff_kg: 0.1 };
    it("ケース3：自分の体重変化が-0.1kg、パートナーが0kgのとき、自分が 0.1kg のリードであることを確認する", async () => {
      const body = await home(inputData3);
      assert.deepEqual(body.lead.weight, expectedOutput3);
    });

    const inputData4 = {
      me: { listWeightLogs: [weight("2026-12-27", 24), weight("2026-12-30", 24)] },
      partner: { listWeightLogs: [weight("2026-12-27", 30), weight("2026-12-30", 29.9)] },
    }; // 自分の体重変化 0kg、パートナーの体重変化 -0.1kg
    const expectedOutput4 = { leader: "partner", diff_kg: 0.1 };
    it("ケース4：自分の体重変化が0kg、パートナーが-0.1kgのとき、パートナーが 0.1kg のリードであることを確認する", async () => {
      const body = await home(inputData4);
      assert.deepEqual(body.lead.weight, expectedOutput4);
    });

    const inputData5 = {
      me: { listWeightLogs: [weight("2026-12-27", 24), weight("2026-12-30", 24.2)] },
      partner: { listWeightLogs: [weight("2026-12-27", 30), weight("2026-12-30", 30.5)] },
    }; // 自分の体重変化 0.2kg、パートナーの体重変化 0.5kg
    const expectedOutput5 = { leader: "me", diff_kg: 0.3 };
    it("ケース5：自分の体重変化が0.2kg、パートナーが0.5kgのとき、自分が 0.3kg のリードであることを確認する", async () => {
      const body = await home(inputData5);
      assert.deepEqual(body.lead.weight, expectedOutput5);
    });

    const inputData6 = {
      me: { listWeightLogs: [weight("2026-12-27", 24), weight("2026-12-30", 24)] },
      partner: { listWeightLogs: [weight("2026-12-27", 30), weight("2026-12-30", 30)] },
    }; // 自分の体重変化 0kg、パートナーの体重変化 0kg
    const expectedOutput6 = { leader: "tie", diff_kg: 0 };
    it("ケース6：自分の体重変化が0kg、パートナーが0kgのとき、同点であることを確認する", async () => {
      const body = await home(inputData6);
      assert.deepEqual(body.lead.weight, expectedOutput6);
    });

    const inputData7 = {
      me: { listWeightLogs: [weight("2026-12-27", 24), weight("2026-12-30", 23.6)] },
      partner: { listWeightLogs: [weight("2026-12-27", 30), weight("2026-12-30", 29.6)] },
    }; // 自分の体重変化 -0.4kg、パートナーの体重変化 -0.4kg
    const expectedOutput7 = { leader: "tie", diff_kg: 0 };
    it("ケース7：自分の体重変化が-0.4kg、パートナーが-0.4kgのとき、同点であることを確認する", async () => {
      const body = await home(inputData7);
      assert.deepEqual(body.lead.weight, expectedOutput7);
    });

    const inputData8 = {
      me: { listWeightLogs: [weight("2026-12-27", 24), weight("2026-12-30", 24.4)] },
      partner: { listWeightLogs: [weight("2026-12-27", 30), weight("2026-12-30", 30.4)] },
    }; // 自分の体重変化 0.4kg、パートナーの体重変化 0.4kg
    const expectedOutput8 = { leader: "tie", diff_kg: 0 };
    it("ケース8：自分の体重変化が0.4kg、パートナーが0.4kgのとき、同点であることを確認する", async () => {
      const body = await home(inputData8);
      assert.deepEqual(body.lead.weight, expectedOutput8);
    });

    const inputData9 = { me: { listWeightLogs: [] }, partner: { listWeightLogs: [weight("2026-12-27", 30), weight("2026-12-30", 29.6)] } }; // 自分の体重変化 記録なし、パートナーの体重変化 -0.4kg
    const expectedOutput9 = undefined;
    it("ケース9：自分の体重変化が記録なし、パートナーが-0.4kgのとき、リード差を返さないことを確認する", async () => {
      const body = await home(inputData9);
      assert.deepEqual(body.lead.weight, expectedOutput9);
    });

    const inputData10 = { me: { listWeightLogs: [weight("2026-12-27", 24), weight("2026-12-30", 23.6)] }, partner: { listWeightLogs: [] } }; // 自分の体重変化 -0.4kg、パートナーの体重変化 記録なし
    const expectedOutput10 = undefined;
    it("ケース10：自分の体重変化が-0.4kg、パートナーが記録なしのとき、リード差を返さないことを確認する", async () => {
      const body = await home(inputData10);
      assert.deepEqual(body.lead.weight, expectedOutput10);
    });

    const inputData11 = { me: { listWeightLogs: [] }, partner: { listWeightLogs: [] } }; // 自分の体重変化 記録なし、パートナーの体重変化 記録なし
    const expectedOutput11 = undefined;
    it("ケース11：自分の体重変化が記録なし、パートナーが記録なしのとき、リード差を返さないことを確認する", async () => {
      const body = await home(inputData11);
      assert.deepEqual(body.lead.weight, expectedOutput11);
    });

    const inputData12 = { me: { listWalkSessions: [] }, partner: { listWalkSessions: [] } };
    const expectedOutput12 = { leader: "tie", diff_km: 0 };
    it("ケース12：自分の散歩距離が記録なし、パートナーが記録なしのとき、同点であることを確認する", async () => {
      const body = await home(inputData12);
      assert.deepEqual(body.lead.distance, expectedOutput12);
    });

    const inputData13 = { me: { listWalkSessions: [walk("2026-12-30", 0)] }, partner: { listWalkSessions: [walk("2026-12-30", 0)] } };
    const expectedOutput13 = { leader: "tie", diff_km: 0 };
    it("ケース13：自分の散歩距離が0m、パートナーが0mのとき、同点であることを確認する", async () => {
      const body = await home(inputData13);
      assert.deepEqual(body.lead.distance, expectedOutput13);
    });

    const inputData14 = { me: { listWalkSessions: [walk("2026-12-30", 100)] }, partner: { listWalkSessions: [walk("2026-12-30", 0)] } };
    const expectedOutput14 = { leader: "me", diff_km: 0.1 };
    it("ケース14：自分の散歩距離が100m、パートナーが0mのとき、自分が 0.1km のリードであることを確認する", async () => {
      const body = await home(inputData14);
      assert.deepEqual(body.lead.distance, expectedOutput14);
    });

    const inputData15 = { me: { listWalkSessions: [walk("2026-12-30", 0)] }, partner: { listWalkSessions: [walk("2026-12-30", 100)] } };
    const expectedOutput15 = { leader: "partner", diff_km: 0.1 };
    it("ケース15：自分の散歩距離が0m、パートナーが100mのとき、パートナーが 0.1km のリードであることを確認する", async () => {
      const body = await home(inputData15);
      assert.deepEqual(body.lead.distance, expectedOutput15);
    });

    const inputData16 = { me: { listWalkSessions: [walk("2026-12-30", 3000)] }, partner: { listWalkSessions: [] } };
    const expectedOutput16 = { leader: "me", diff_km: 3 };
    it("ケース16：自分の散歩距離が3000m、パートナーが記録なしのとき、自分が 3km のリードであることを確認する", async () => {
      const body = await home(inputData16);
      assert.deepEqual(body.lead.distance, expectedOutput16);
    });

    const inputData17 = { me: { listWalkSessions: [] }, partner: { listWalkSessions: [walk("2026-12-30", 3000)] } };
    const expectedOutput17 = { leader: "partner", diff_km: 3 };
    it("ケース17：自分の散歩距離が記録なし、パートナーが3000mのとき、パートナーが 3km のリードであることを確認する", async () => {
      const body = await home(inputData17);
      assert.deepEqual(body.lead.distance, expectedOutput17);
    });

    const inputData18 = { me: { listWalkSessions: [walk("2026-12-30", 2500)] }, partner: { listWalkSessions: [walk("2026-12-30", 2500)] } };
    const expectedOutput18 = { leader: "tie", diff_km: 0 };
    it("ケース18：自分の散歩距離が2500m、パートナーが2500mのとき、同点であることを確認する", async () => {
      const body = await home(inputData18);
      assert.deepEqual(body.lead.distance, expectedOutput18);
    });

    const inputData19 = { me: { listWalkSessions: [walk("2026-12-30", 1040)] }, partner: { listWalkSessions: [walk("2026-12-30", 960)] } }; // ふたりとも距離を丸めると 1.0km
    const expectedOutput19 = { leader: "tie", diff_km: 0 };
    it("ケース19：自分の散歩距離が1040m、パートナーが960mのとき、同点であることを確認する", async () => {
      const body = await home(inputData19);
      assert.deepEqual(body.lead.distance, expectedOutput19);
    });
  });

  describe("ホームの推移グラフ", () => {
    const listPartnerWeights = [weight("2026-12-28", 30), weight("2026-12-30", 29.5)];

    const inputData1 = { me: { listWeightLogs: [] }, partner: { listWeightLogs: listPartnerWeights } };
    const expectedOutput1 = [
      { date: "2026-12-28", me_change_kg: null, partner_change_kg: 0 },
      { date: "2026-12-29", me_change_kg: null, partner_change_kg: 0 },
      { date: "2026-12-30", me_change_kg: null, partner_change_kg: -0.5 },
    ];
    it("ケース1：体重記録が 0 件のとき、体重グラフは開始時点からの差分であることを確認する", async () => {
      const body = await home(inputData1);
      assert.deepEqual(body.weight_series, expectedOutput1);
    });

    const inputData2 = { me: { listWeightLogs: [weight("2026-12-27", 24)] }, partner: { listWeightLogs: listPartnerWeights } };
    const expectedOutput2 = [
      { date: "2026-12-28", me_change_kg: 0, partner_change_kg: 0 },
      { date: "2026-12-29", me_change_kg: 0, partner_change_kg: 0 },
      { date: "2026-12-30", me_change_kg: 0, partner_change_kg: -0.5 },
    ];
    it("ケース2：開始日より前にだけ記録があるとき、体重グラフは開始時点からの差分であることを確認する", async () => {
      const body = await home(inputData2);
      assert.deepEqual(body.weight_series, expectedOutput2);
    });

    const inputData3 = { me: { listWeightLogs: [weight("2026-12-28", 24)] }, partner: { listWeightLogs: listPartnerWeights } };
    const expectedOutput3 = [
      { date: "2026-12-28", me_change_kg: 0, partner_change_kg: 0 },
      { date: "2026-12-29", me_change_kg: 0, partner_change_kg: 0 },
      { date: "2026-12-30", me_change_kg: 0, partner_change_kg: -0.5 },
    ];
    it("ケース3：開始日に初めて記録したとき、体重グラフは開始時点からの差分であることを確認する", async () => {
      const body = await home(inputData3);
      assert.deepEqual(body.weight_series, expectedOutput3);
    });

    const inputData4 = { me: { listWeightLogs: [weight("2026-12-29", 24), weight("2026-12-30", 23.8)] }, partner: { listWeightLogs: listPartnerWeights } };
    const expectedOutput4 = [
      { date: "2026-12-28", me_change_kg: null, partner_change_kg: 0 },
      { date: "2026-12-29", me_change_kg: 0, partner_change_kg: 0 },
      { date: "2026-12-30", me_change_kg: -0.2, partner_change_kg: -0.5 },
    ];
    it("ケース4：期間の途中に初めて記録したとき、体重グラフは開始時点からの差分であることを確認する", async () => {
      const body = await home(inputData4);
      assert.deepEqual(body.weight_series, expectedOutput4);
    });

    const inputData5 = { me: { listWeightLogs: [weight("2026-12-30", 24)] }, partner: { listWeightLogs: listPartnerWeights } };
    const expectedOutput5 = [
      { date: "2026-12-28", me_change_kg: null, partner_change_kg: 0 },
      { date: "2026-12-29", me_change_kg: null, partner_change_kg: 0 },
      { date: "2026-12-30", me_change_kg: 0, partner_change_kg: -0.5 },
    ];
    it("ケース5：終了日に初めて記録したとき、体重グラフは開始時点からの差分であることを確認する", async () => {
      const body = await home(inputData5);
      assert.deepEqual(body.weight_series, expectedOutput5);
    });

    const inputData6 = { me: { listWeightLogs: [weight("2026-12-27", 24), weight("2026-12-29", 23.7)] }, partner: { listWeightLogs: listPartnerWeights } };
    const expectedOutput6 = [
      { date: "2026-12-28", me_change_kg: 0, partner_change_kg: 0 },
      { date: "2026-12-29", me_change_kg: -0.3, partner_change_kg: 0 },
      { date: "2026-12-30", me_change_kg: -0.3, partner_change_kg: -0.5 },
    ];
    it("ケース6：期間前の記録があり途中の日は記録がないとき、体重グラフは開始時点からの差分であることを確認する", async () => {
      const body = await home(inputData6);
      assert.deepEqual(body.weight_series, expectedOutput6);
    });

    const inputData7 = {
      me: { listWeightLogs: [weight("2026-12-27", 24), weight("2026-12-28", 24.1), weight("2026-12-30", 24.3)] },
      partner: { listWeightLogs: listPartnerWeights },
    };
    const expectedOutput7 = [
      { date: "2026-12-28", me_change_kg: 0.1, partner_change_kg: 0 },
      { date: "2026-12-29", me_change_kg: 0.1, partner_change_kg: 0 },
      { date: "2026-12-30", me_change_kg: 0.3, partner_change_kg: -0.5 },
    ];
    it("ケース7：体重が増えたとき、体重グラフは開始時点からの差分であることを確認する", async () => {
      const body = await home(inputData7);
      assert.deepEqual(body.weight_series, expectedOutput7);
    });

    const inputData8 = { me: { listWeightLogs: [weight("2026-12-31", 24)] }, partner: { listWeightLogs: listPartnerWeights } };
    const expectedOutput8 = [
      { date: "2026-12-28", me_change_kg: null, partner_change_kg: 0 },
      { date: "2026-12-29", me_change_kg: null, partner_change_kg: 0 },
      { date: "2026-12-30", me_change_kg: null, partner_change_kg: -0.5 },
    ];
    it("ケース8：終了日より後にだけ記録があるとき、体重グラフは開始時点からの差分であることを確認する", async () => {
      const body = await home(inputData8);
      assert.deepEqual(body.weight_series, expectedOutput8);
    });

    const listPartnerWalks = [walk("2026-12-29", 2000)];

    const inputData9 = { me: { listWalkSessions: [] }, partner: { listWalkSessions: listPartnerWalks } };
    const expectedOutput9 = [
      { date: "2026-12-28", me_distance_km: 0, partner_distance_km: 0 },
      { date: "2026-12-29", me_distance_km: 0, partner_distance_km: 2 },
      { date: "2026-12-30", me_distance_km: 0, partner_distance_km: 2 },
    ];
    it("ケース9：散歩記録が 0 件のとき、距離グラフは期間開始からの累計距離であることを確認する", async () => {
      const body = await home(inputData9);
      assert.deepEqual(body.distance_series, expectedOutput9);
    });

    const inputData10 = { me: { listWalkSessions: [walk("2026-12-28", 1000)] }, partner: { listWalkSessions: listPartnerWalks } };
    const expectedOutput10 = [
      { date: "2026-12-28", me_distance_km: 1, partner_distance_km: 0 },
      { date: "2026-12-29", me_distance_km: 1, partner_distance_km: 2 },
      { date: "2026-12-30", me_distance_km: 1, partner_distance_km: 2 },
    ];
    it("ケース10：開始日に散歩したとき、距離グラフは期間開始からの累計距離であることを確認する", async () => {
      const body = await home(inputData10);
      assert.deepEqual(body.distance_series, expectedOutput10);
    });

    const inputData11 = { me: { listWalkSessions: [walk("2026-12-30", 1000)] }, partner: { listWalkSessions: listPartnerWalks } };
    const expectedOutput11 = [
      { date: "2026-12-28", me_distance_km: 0, partner_distance_km: 0 },
      { date: "2026-12-29", me_distance_km: 0, partner_distance_km: 2 },
      { date: "2026-12-30", me_distance_km: 1, partner_distance_km: 2 },
    ];
    it("ケース11：終了日に散歩したとき、距離グラフは期間開始からの累計距離であることを確認する", async () => {
      const body = await home(inputData11);
      assert.deepEqual(body.distance_series, expectedOutput11);
    });

    const inputData12 = {
      me: { listWalkSessions: [walk("2026-12-30", 500), walk("2026-12-28", 1000), walk("2026-12-28", 500)] },
      partner: { listWalkSessions: listPartnerWalks },
    };
    const expectedOutput12 = [
      { date: "2026-12-28", me_distance_km: 1.5, partner_distance_km: 0 },
      { date: "2026-12-29", me_distance_km: 1.5, partner_distance_km: 2 },
      { date: "2026-12-30", me_distance_km: 2, partner_distance_km: 2 },
    ];
    it("ケース12：複数日に複数回散歩したとき、距離グラフは期間開始からの累計距離であることを確認する", async () => {
      const body = await home(inputData12);
      assert.deepEqual(body.distance_series, expectedOutput12);
    });

    const inputData13 = { me: { listWalkSessions: [walk("2026-12-27", 1000), walk("2026-12-31", 1000)] }, partner: { listWalkSessions: listPartnerWalks } };
    const expectedOutput13 = [
      { date: "2026-12-28", me_distance_km: 0, partner_distance_km: 0 },
      { date: "2026-12-29", me_distance_km: 0, partner_distance_km: 2 },
      { date: "2026-12-30", me_distance_km: 0, partner_distance_km: 2 },
    ];
    it("ケース13：期間の前後にだけ散歩したとき、距離グラフは期間開始からの累計距離であることを確認する", async () => {
      const body = await home(inputData13);
      assert.deepEqual(body.distance_series, expectedOutput13);
    });
  });

  describe("旅チャレンジ進捗", () => {
    const inputData1 = { me: { listWalkSessions: [walk("2026-12-01", 0)] } }; // 累計距離 0km
    const expectedOutput1 = { me_total_distance_km: 0, next_checkpoint: { name: "横浜", remaining_km: 60 } };
    it("ケース1：自分の累計距離が 0km のとき、次のチェックポイントは横浜（残り 60km）であることを確認する", async () => {
      const body = await home(inputData1);
      assert.equal(body.travel_challenge?.me_total_distance_km, expectedOutput1.me_total_distance_km);
      assert.deepEqual(body.travel_challenge?.next_checkpoint, expectedOutput1.next_checkpoint);
    });

    const inputData2 = { me: { listWalkSessions: [walk("2026-12-01", 59000)] } }; // 累計距離 59km
    const expectedOutput2 = { me_total_distance_km: 59, next_checkpoint: { name: "横浜", remaining_km: 1 } };
    it("ケース2：自分の累計距離が 59km のとき、次のチェックポイントは横浜（残り 1km）であることを確認する", async () => {
      const body = await home(inputData2);
      assert.equal(body.travel_challenge?.me_total_distance_km, expectedOutput2.me_total_distance_km);
      assert.deepEqual(body.travel_challenge?.next_checkpoint, expectedOutput2.next_checkpoint);
    });

    const inputData3 = { me: { listWalkSessions: [walk("2026-12-01", 59900)] } }; // 累計距離 59.9km
    const expectedOutput3 = { me_total_distance_km: 59.9, next_checkpoint: { name: "横浜", remaining_km: 0.1 } };
    it("ケース3：自分の累計距離が 59.9km のとき、次のチェックポイントは横浜（残り 0.1km）であることを確認する", async () => {
      const body = await home(inputData3);
      assert.equal(body.travel_challenge?.me_total_distance_km, expectedOutput3.me_total_distance_km);
      assert.deepEqual(body.travel_challenge?.next_checkpoint, expectedOutput3.next_checkpoint);
    });

    const inputData4 = { me: { listWalkSessions: [walk("2026-12-01", 60000)] } }; // 累計距離 60km
    const expectedOutput4 = { me_total_distance_km: 60, next_checkpoint: { name: "千葉", remaining_km: 80 } };
    it("ケース4：自分の累計距離が 60km のとき、次のチェックポイントは千葉（残り 80km）であることを確認する", async () => {
      const body = await home(inputData4);
      assert.equal(body.travel_challenge?.me_total_distance_km, expectedOutput4.me_total_distance_km);
      assert.deepEqual(body.travel_challenge?.next_checkpoint, expectedOutput4.next_checkpoint);
    });

    const inputData5 = { me: { listWalkSessions: [walk("2026-12-01", 60100)] } }; // 累計距離 60.1km
    const expectedOutput5 = { me_total_distance_km: 60.1, next_checkpoint: { name: "千葉", remaining_km: 79.9 } };
    it("ケース5：自分の累計距離が 60.1km のとき、次のチェックポイントは千葉（残り 79.9km）であることを確認する", async () => {
      const body = await home(inputData5);
      assert.equal(body.travel_challenge?.me_total_distance_km, expectedOutput5.me_total_distance_km);
      assert.deepEqual(body.travel_challenge?.next_checkpoint, expectedOutput5.next_checkpoint);
    });

    const inputData6 = { me: { listWalkSessions: [walk("2026-12-01", 139900)] } }; // 累計距離 139.9km
    const expectedOutput6 = { me_total_distance_km: 139.9, next_checkpoint: { name: "千葉", remaining_km: 0.1 } };
    it("ケース6：自分の累計距離が 139.9km のとき、次のチェックポイントは千葉（残り 0.1km）であることを確認する", async () => {
      const body = await home(inputData6);
      assert.equal(body.travel_challenge?.me_total_distance_km, expectedOutput6.me_total_distance_km);
      assert.deepEqual(body.travel_challenge?.next_checkpoint, expectedOutput6.next_checkpoint);
    });

    const inputData7 = { me: { listWalkSessions: [walk("2026-12-01", 140000)] } }; // 累計距離 140km
    const expectedOutput7 = { me_total_distance_km: 140, next_checkpoint: { name: "東京", remaining_km: 380 } };
    it("ケース7：自分の累計距離が 140km のとき、次のチェックポイントは東京（残り 380km）であることを確認する", async () => {
      const body = await home(inputData7);
      assert.equal(body.travel_challenge?.me_total_distance_km, expectedOutput7.me_total_distance_km);
      assert.deepEqual(body.travel_challenge?.next_checkpoint, expectedOutput7.next_checkpoint);
    });

    const inputData8 = { me: { listWalkSessions: [walk("2026-12-01", 140100)] } }; // 累計距離 140.1km
    const expectedOutput8 = { me_total_distance_km: 140.1, next_checkpoint: { name: "東京", remaining_km: 379.9 } };
    it("ケース8：自分の累計距離が 140.1km のとき、次のチェックポイントは東京（残り 379.9km）であることを確認する", async () => {
      const body = await home(inputData8);
      assert.equal(body.travel_challenge?.me_total_distance_km, expectedOutput8.me_total_distance_km);
      assert.deepEqual(body.travel_challenge?.next_checkpoint, expectedOutput8.next_checkpoint);
    });

    const inputData9 = { me: { listWalkSessions: [walk("2026-12-01", 519900)] } }; // 累計距離 519.9km
    const expectedOutput9 = { me_total_distance_km: 519.9, next_checkpoint: { name: "東京", remaining_km: 0.1 } };
    it("ケース9：自分の累計距離が 519.9km のとき、次のチェックポイントは東京（残り 0.1km）であることを確認する", async () => {
      const body = await home(inputData9);
      assert.equal(body.travel_challenge?.me_total_distance_km, expectedOutput9.me_total_distance_km);
      assert.deepEqual(body.travel_challenge?.next_checkpoint, expectedOutput9.next_checkpoint);
    });

    const inputData10 = { me: { listWalkSessions: [walk("2026-12-01", 520000)] } }; // 累計距離 520km
    const expectedOutput10 = { me_total_distance_km: 520, next_checkpoint: null };
    it("ケース10：自分の累計距離が 520km のとき、次のチェックポイントはなしであることを確認する", async () => {
      const body = await home(inputData10);
      assert.equal(body.travel_challenge?.me_total_distance_km, expectedOutput10.me_total_distance_km);
      assert.deepEqual(body.travel_challenge?.next_checkpoint, expectedOutput10.next_checkpoint);
    });

    const inputData11 = { me: { listWalkSessions: [walk("2026-12-01", 520100)] } }; // 累計距離 520.1km
    const expectedOutput11 = { me_total_distance_km: 520.1, next_checkpoint: null };
    it("ケース11：自分の累計距離が 520.1km のとき、次のチェックポイントはなしであることを確認する", async () => {
      const body = await home(inputData11);
      assert.equal(body.travel_challenge?.me_total_distance_km, expectedOutput11.me_total_distance_km);
      assert.deepEqual(body.travel_challenge?.next_checkpoint, expectedOutput11.next_checkpoint);
    });

    const baseTravel: HomeInput = {
      me: {
        listWeightLogs: [weight("2026-12-29", 24)],
        listWalkSessions: [walk("2026-10-01", 10000), walk("2026-12-01", 20000), walk("2026-12-30", 5000)],
      },
      partner: { listWalkSessions: [walk("2026-10-01", 60000), walk("2026-12-30", 10000)] },
    };
    const travelAcrossPeriods = {
      course_id: "kanto",
      course_name: "関東一周",
      displayed: true,
      total_distance_km: 520,
      me_total_distance_km: 35,
      partner_total_distance_km: 70,
      distance_diff_km: 35,
      next_checkpoint: { name: "横浜", remaining_km: 25 },
    };

    const inputData12 = { ...baseTravel, period: "week" };
    it("ケース12：week を指定したとき、旅チャレンジは期間を問わず全散歩の累計距離であることを確認する", async () => {
      const body = await home(inputData12);
      assert.deepEqual(body.travel_challenge, travelAcrossPeriods);
    });

    const inputData13 = { ...baseTravel, period: "month" };
    it("ケース13：month を指定したとき、旅チャレンジは期間を問わず全散歩の累計距離であることを確認する", async () => {
      const body = await home(inputData13);
      assert.deepEqual(body.travel_challenge, travelAcrossPeriods);
    });

    const inputData14 = { ...baseTravel, period: "start" };
    it("ケース14：start を指定したとき、旅チャレンジは期間を問わず全散歩の累計距離であることを確認する", async () => {
      const body = await home(inputData14);
      assert.deepEqual(body.travel_challenge, travelAcrossPeriods);
    });

    const inputData15 = { me: { listWalkSessions: [] }, partner: { listWalkSessions: [] } };
    const expectedOutput15 = { me_total_distance_km: 0, partner_total_distance_km: 0, distance_diff_km: 0 };
    it("ケース15：自分の記録が なし、パートナーの記録が なしのとき、旅チャレンジの距離差は 0km であることを確認する", async () => {
      const body = await home(inputData15);
      assert.equal(body.travel_challenge?.me_total_distance_km, expectedOutput15.me_total_distance_km);
      assert.equal(body.travel_challenge?.partner_total_distance_km, expectedOutput15.partner_total_distance_km);
      assert.equal(body.travel_challenge?.distance_diff_km, expectedOutput15.distance_diff_km);
    });

    const inputData16 = { me: { listWalkSessions: [walk("2026-12-30", 3000)] }, partner: { listWalkSessions: [] } };
    const expectedOutput16 = { me_total_distance_km: 3, partner_total_distance_km: 0, distance_diff_km: 3 };
    it("ケース16：自分の記録が 3km、パートナーの記録が なしのとき、旅チャレンジの距離差は 3km であることを確認する", async () => {
      const body = await home(inputData16);
      assert.equal(body.travel_challenge?.me_total_distance_km, expectedOutput16.me_total_distance_km);
      assert.equal(body.travel_challenge?.partner_total_distance_km, expectedOutput16.partner_total_distance_km);
      assert.equal(body.travel_challenge?.distance_diff_km, expectedOutput16.distance_diff_km);
    });

    const inputData17 = { me: { listWalkSessions: [] }, partner: { listWalkSessions: [walk("2026-12-30", 3000)] } };
    const expectedOutput17 = { me_total_distance_km: 0, partner_total_distance_km: 3, distance_diff_km: 3 };
    it("ケース17：自分の記録が なし、パートナーの記録が 3kmのとき、旅チャレンジの距離差は 3km であることを確認する", async () => {
      const body = await home(inputData17);
      assert.equal(body.travel_challenge?.me_total_distance_km, expectedOutput17.me_total_distance_km);
      assert.equal(body.travel_challenge?.partner_total_distance_km, expectedOutput17.partner_total_distance_km);
      assert.equal(body.travel_challenge?.distance_diff_km, expectedOutput17.distance_diff_km);
    });

    const inputData18 = { me: { listWalkSessions: [walk("2026-12-30", 3000)] }, partner: { listWalkSessions: [walk("2026-12-30", 3000)] } };
    const expectedOutput18 = { me_total_distance_km: 3, partner_total_distance_km: 3, distance_diff_km: 0 };
    it("ケース18：自分の記録が 3km、パートナーの記録が 3kmのとき、旅チャレンジの距離差は 0km であることを確認する", async () => {
      const body = await home(inputData18);
      assert.equal(body.travel_challenge?.me_total_distance_km, expectedOutput18.me_total_distance_km);
      assert.equal(body.travel_challenge?.partner_total_distance_km, expectedOutput18.partner_total_distance_km);
      assert.equal(body.travel_challenge?.distance_diff_km, expectedOutput18.distance_diff_km);
    });

    const inputData19 = { me: { listWalkSessions: [walk("2026-12-30", 3000)] }, partner: { listWalkSessions: [walk("2026-12-30", 3100)] } };
    const expectedOutput19 = { me_total_distance_km: 3, partner_total_distance_km: 3.1, distance_diff_km: 0.1 };
    it("ケース19：自分の記録が 3km、パートナーの記録が 3.1kmのとき、旅チャレンジの距離差は 0.1km であることを確認する", async () => {
      const body = await home(inputData19);
      assert.equal(body.travel_challenge?.me_total_distance_km, expectedOutput19.me_total_distance_km);
      assert.equal(body.travel_challenge?.partner_total_distance_km, expectedOutput19.partner_total_distance_km);
      assert.equal(body.travel_challenge?.distance_diff_km, expectedOutput19.distance_diff_km);
    });

    const inputData20: HomeInput = { challenge: { courseId: "kanto", courseName: "関東一周" } };
    const expectedOutput20 = { course_id: "kanto", course_name: "関東一周", displayed: true };
    it("ケース20：関東一周を表示中にしたとき、ホームにはそのコースを返すことを確認する", async () => {
      const body = await home(inputData20);
      assert.equal(body.travel_challenge?.course_id, expectedOutput20.course_id);
      assert.equal(body.travel_challenge?.course_name, expectedOutput20.course_name);
      assert.equal(body.travel_challenge?.displayed, expectedOutput20.displayed);
    });

    const inputData21: HomeInput = { challenge: { courseId: "japan", courseName: "日本一周" } };
    const expectedOutput21 = { course_id: "japan", course_name: "日本一周", displayed: true };
    it("ケース21：日本一周を表示中にしたとき、ホームにはそのコースを返すことを確認する", async () => {
      const body = await home(inputData21);
      assert.equal(body.travel_challenge?.course_id, expectedOutput21.course_id);
      assert.equal(body.travel_challenge?.course_name, expectedOutput21.course_name);
      assert.equal(body.travel_challenge?.displayed, expectedOutput21.displayed);
    });

    const inputData22: HomeInput = { challenge: { courseId: "world", courseName: "世界一周" } };
    const expectedOutput22 = { course_id: "world", course_name: "世界一周", displayed: true };
    it("ケース22：世界一周を表示中にしたとき、ホームにはそのコースを返すことを確認する", async () => {
      const body = await home(inputData22);
      assert.equal(body.travel_challenge?.course_id, expectedOutput22.course_id);
      assert.equal(body.travel_challenge?.course_name, expectedOutput22.course_name);
      assert.equal(body.travel_challenge?.displayed, expectedOutput22.displayed);
    });

    const inputData23 = { challenge: null };
    it("ケース23：旅チャレンジがないとき、ホームの旅チャレンジは null であることを確認する", async () => {
      const body = await home(inputData23);
      assert.equal(body.travel_challenge, null);
    });

    const inputData24 = { challenge: { displayed: false } };
    it("ケース24：コースが非表示のとき、ホームの旅チャレンジは null であることを確認する", async () => {
      const body = await home(inputData24);
      assert.equal(body.travel_challenge, null);
    });

    const inputData25 = {
      challenge: { checkpoints: [{ name: "東京", distanceKm: 520 }, { name: "千葉", distanceKm: 140 }, { name: "横浜", distanceKm: 60 }] },
      me: { listWalkSessions: [walk("2026-12-30", 60000)] },
    };
    const expectedOutput25 = { name: "千葉", remaining_km: 80 };
    it("ケース25：チェックポイントが逆順で登録されているとき、最も近い未到達のチェックポイントを返すことを確認する", async () => {
      const body = await home(inputData25);
      assert.deepEqual(body.travel_challenge?.next_checkpoint, expectedOutput25);
    });

    const inputData26 = { challenge: { checkpoints: [] }, me: { listWalkSessions: [walk("2026-12-30", 1000)] } };
    const expectedOutput26 = { me_total_distance_km: 1, next_checkpoint: null };
    it("ケース26：チェックポイントが 0 件のとき、累計距離を返し次のチェックポイントは null であることを確認する", async () => {
      const body = await home(inputData26);
      assert.equal(body.travel_challenge?.me_total_distance_km, expectedOutput26.me_total_distance_km);
      assert.equal(body.travel_challenge?.next_checkpoint, expectedOutput26.next_checkpoint);
    });

    const startedChallenge = { startedAt: "2026-12-28T20:15:00+09:00" };

    it("ケース27：同じ日の散歩が 3km で歩行距離が 5km のとき、旅の累計は 5km であることを確認する", async () => {
      const body = await home({
        challenge: startedChallenge,
        me: { listWalkSessions: [walk("2026-12-28", 3000)], listWalkingDistances: [walking("2026-12-28", 5)] },
      });
      assert.equal(body.travel_challenge?.me_total_distance_km, 5);
    });

    it("ケース28：同じ日の散歩が 5km で歩行距離が 3km のとき、旅の累計は 5km であることを確認する", async () => {
      const body = await home({
        challenge: startedChallenge,
        me: { listWalkSessions: [walk("2026-12-28", 5000)], listWalkingDistances: [walking("2026-12-28", 3)] },
      });
      assert.equal(body.travel_challenge?.me_total_distance_km, 5);
    });

    it("ケース29：開始日の日本時間 0 時の散歩を旅の累計に含めることを確認する", async () => {
      const body = await home({
        challenge: startedChallenge,
        me: { listWalkSessions: [walk("2026-12-28T00:00:00+09:00", 1000)] },
      });
      assert.equal(body.travel_challenge?.me_total_distance_km, 1);
    });

    it("ケース30：開始日前日の最後の散歩を旅の累計に含めないことを確認する", async () => {
      const body = await home({
        challenge: startedChallenge,
        me: { listWalkSessions: [walk("2026-12-27T23:59:59.999+09:00", 1000)] },
      });
      assert.equal(body.travel_challenge?.me_total_distance_km, 0);
    });

    it("ケース31：開始日の歩行距離だけを旅の累計に含め、前日分は含めないことを確認する", async () => {
      const body = await home({
        challenge: startedChallenge,
        me: { listWalkSessions: [], listWalkingDistances: [walking("2026-12-27", 9), walking("2026-12-28", 2.5)] },
      });
      assert.equal(body.travel_challenge?.me_total_distance_km, 2.5);
    });

    it("ケース32：同じ日の散歩と歩行距離が同じ 4.2km のとき、旅の累計は 4.2km であることを確認する", async () => {
      const body = await home({
        challenge: startedChallenge,
        me: { listWalkSessions: [walk("2026-12-28", 4200)], listWalkingDistances: [walking("2026-12-28", 4.2)] },
      });
      assert.equal(body.travel_challenge?.me_total_distance_km, 4.2);
    });

    it("ケース33：既定の開始日より前の散歩を旅の累計に含めないことを確認する", async () => {
      const body = await home({
        me: { listWalkSessions: [walk("2026-09-30T23:59:59.999+09:00", 5000), walk("2026-10-01T00:00:00+09:00", 1000)] },
      });
      assert.equal(body.travel_challenge?.me_total_distance_km, 1);
    });

    it("ケース34：既定の開始日より前の歩行距離を旅の累計に含めないことを確認する", async () => {
      const body = await home({
        me: {
          listWalkSessions: [],
          listWalkingDistances: [walking("2026-09-30", 9), walking("2026-10-01", 2.5)],
        },
      });
      assert.equal(body.travel_challenge?.me_total_distance_km, 2.5);
    });

    it("ケース35：開始日の日本時間 0 時ちょうどの散歩を旅の累計に含めることを確認する", async () => {
      const body = await home({
        challenge: { startedAt: "2026-12-28T20:15:00+09:00" },
        me: { listWalkSessions: [walk("2026-12-28T00:00:00.000+09:00", 1000)] },
      });
      assert.equal(body.travel_challenge?.me_total_distance_km, 1);
    });
  });

  describe("パートナー未連携時のホーム", () => {
    const baseUnpaired: HomeInput = {
      paired: false,
      me: {
        user: { pairId: null },
        listWeightLogs: [weight("2026-12-29", 24), weight("2026-12-30", 23.5)],
        listWalkSessions: [walk("2026-12-30", 2000)],
      },
      partner: {
        listWeightLogs: [weight("2026-11-01", 22)],
        listWalkSessions: [walk("2026-12-30", 9000)],
      },
    };

    const inputData1 = { ...baseUnpaired, period: "week" };
    it("ケース1：パートナーが未連携で week を指定したとき、自分の記録だけを返しパートナー分は null であることを確認する", async () => {
      const response = await request(inputData1);
      assert.equal(response.status, 200);
      const body = response.body;
      assert.equal(body.partner, null);
      assert.equal(body.me.weight_change_kg, -0.5);
      assert.equal(body.me.distance_km, 2);
      assert.deepEqual(body.lead, {});
      assert.equal(body.travel_challenge, null);
      assert.ok(body.weight_series.length > 0);
      assert.ok(body.weight_series.every((point) => point.partner_change_kg === null));
      assert.ok(body.distance_series.every((point) => point.partner_distance_km === null));
      assert.deepEqual([...new Set(response.listReadUserIds)], ["usr_me"]);
    });

    const inputData2 = { period: "week", paired: false, me: { user: { pairId: null }, listWeightLogs: [], listWalkSessions: [] } };
    it("ケース2：パートナーが未連携で記録も 0 件のとき、week は自分の体重変化 null・距離 0km を返すことを確認する", async () => {
      const body = await home(inputData2);
      assert.equal(body.me.weight_change_kg, null);
      assert.equal(body.me.distance_km, 0);
      assert.equal(body.partner, null);
      assert.deepEqual(body.lead, {});
    });

    const inputData3 = { ...baseUnpaired, period: "month" };
    it("ケース3：パートナーが未連携で month を指定したとき、自分の記録だけを返しパートナー分は null であることを確認する", async () => {
      const response = await request(inputData3);
      assert.equal(response.status, 200);
      const body = response.body;
      assert.equal(body.partner, null);
      assert.equal(body.me.weight_change_kg, -0.5);
      assert.equal(body.me.distance_km, 2);
      assert.deepEqual(body.lead, {});
      assert.equal(body.travel_challenge, null);
      assert.ok(body.weight_series.length > 0);
      assert.ok(body.weight_series.every((point) => point.partner_change_kg === null));
      assert.ok(body.distance_series.every((point) => point.partner_distance_km === null));
      assert.deepEqual([...new Set(response.listReadUserIds)], ["usr_me"]);
    });

    const inputData4 = { period: "month", paired: false, me: { user: { pairId: null }, listWeightLogs: [], listWalkSessions: [] } };
    it("ケース4：パートナーが未連携で記録も 0 件のとき、month は自分の体重変化 null・距離 0km を返すことを確認する", async () => {
      const body = await home(inputData4);
      assert.equal(body.me.weight_change_kg, null);
      assert.equal(body.me.distance_km, 0);
      assert.equal(body.partner, null);
      assert.deepEqual(body.lead, {});
    });

    const inputData5 = { ...baseUnpaired, period: "start" };
    it("ケース5：パートナーが未連携で start を指定したとき、自分の記録だけを返しパートナー分は null であることを確認する", async () => {
      const response = await request(inputData5);
      assert.equal(response.status, 200);
      const body = response.body;
      assert.equal(body.partner, null);
      assert.equal(body.me.weight_change_kg, -0.5);
      assert.equal(body.me.distance_km, 2);
      assert.deepEqual(body.lead, {});
      assert.equal(body.travel_challenge, null);
      assert.ok(body.weight_series.length > 0);
      assert.ok(body.weight_series.every((point) => point.partner_change_kg === null));
      assert.ok(body.distance_series.every((point) => point.partner_distance_km === null));
      assert.equal(body.period_start_date, "2026-12-29");
      assert.deepEqual([...new Set(response.listReadUserIds)], ["usr_me"]);
    });

    const inputData6 = { period: "start", paired: false, me: { user: { pairId: null }, listWeightLogs: [], listWalkSessions: [] } };
    it("ケース6：パートナーが未連携で記録も 0 件のとき、start は自分の体重変化 null・距離 0km を返すことを確認する", async () => {
      const body = await home(inputData6);
      assert.equal(body.me.weight_change_kg, null);
      assert.equal(body.me.distance_km, 0);
      assert.equal(body.partner, null);
      assert.deepEqual(body.lead, {});
    });

    const inputData7 = { paired: true, partner: { listWeightLogs: [], listWalkSessions: [] } };
    const expectedOutput7 = { distance: { leader: "tie", diff_km: 0 } };
    it("ケース7：パートナーと連携済みでパートナーの記録が 0 件のとき、パートナーは null ではなく距離 0km で返ることを確認する", async () => {
      const body = await home(inputData7);
      assert.ok(body.partner);
      assert.equal(body.partner.weight_change_kg, null);
      assert.equal(body.partner.distance_km, 0);
      assert.equal(body.travel_challenge?.partner_total_distance_km, 0);
      assert.deepEqual(body.lead, expectedOutput7);
      assert.ok(body.distance_series.every((point) => point.partner_distance_km === 0));
    });
  });

  describe("ホームのプロフィール表示", () => {
    const inputData1: HomeInput = { me: { user: { gender: "female", colorCode: "#C25934" } }, partner: { user: { gender: "female", colorCode: "#C25934" } } };
    const expectedOutput1 = { gender: "female", color_code: "#C25934" };
    it("ケース1：性別が female でイメージカラーが #C25934 のとき、ふたりのホームに選んだ色をそのまま返すことを確認する", async () => {
      const body = await home(inputData1);
      for (const member of [body.me, body.partner]) {
        assert.ok(member);
        assert.equal(member.gender, expectedOutput1.gender);
        assert.equal(member.color_code, expectedOutput1.color_code);
      }
      assert.equal(body.me.name, "あなた");
      assert.equal(body.partner?.name, "パートナー");
    });

    const inputData2: HomeInput = { me: { user: { gender: "male", colorCode: "#3A668C" } }, partner: { user: { gender: "male", colorCode: "#3A668C" } } };
    const expectedOutput2 = { gender: "male", color_code: "#3A668C" };
    it("ケース2：性別が male でイメージカラーが #3A668C のとき、ふたりのホームに選んだ色をそのまま返すことを確認する", async () => {
      const body = await home(inputData2);
      for (const member of [body.me, body.partner]) {
        assert.ok(member);
        assert.equal(member.gender, expectedOutput2.gender);
        assert.equal(member.color_code, expectedOutput2.color_code);
      }
      assert.equal(body.me.name, "あなた");
      assert.equal(body.partner?.name, "パートナー");
    });

    const inputData3: HomeInput = { me: { user: { gender: "other", colorCode: "#3D6E5E" } }, partner: { user: { gender: "other", colorCode: "#3D6E5E" } } };
    const expectedOutput3 = { gender: "other", color_code: "#3D6E5E" };
    it("ケース3：性別が other でイメージカラーが #3D6E5E のとき、ふたりのホームに選んだ色をそのまま返すことを確認する", async () => {
      const body = await home(inputData3);
      for (const member of [body.me, body.partner]) {
        assert.ok(member);
        assert.equal(member.gender, expectedOutput3.gender);
        assert.equal(member.color_code, expectedOutput3.color_code);
      }
      assert.equal(body.me.name, "あなた");
      assert.equal(body.partner?.name, "パートナー");
    });

    const inputData4: HomeInput = { me: { user: { gender: "female", colorCode: "#B85572" } }, partner: { user: { gender: "female", colorCode: "#B85572" } } };
    const expectedOutput4 = { gender: "female", color_code: "#B85572" };
    it("ケース4：性別が female でイメージカラーが #B85572 のとき、ふたりのホームに選んだ色をそのまま返すことを確認する", async () => {
      const body = await home(inputData4);
      for (const member of [body.me, body.partner]) {
        assert.ok(member);
        assert.equal(member.gender, expectedOutput4.gender);
        assert.equal(member.color_code, expectedOutput4.color_code);
      }
      assert.equal(body.me.name, "あなた");
      assert.equal(body.partner?.name, "パートナー");
    });

    const inputData5: HomeInput = { me: { user: { gender: "male", colorCode: "#C3882E" } }, partner: { user: { gender: "male", colorCode: "#C3882E" } } };
    const expectedOutput5 = { gender: "male", color_code: "#C3882E" };
    it("ケース5：性別が male でイメージカラーが #C3882E のとき、ふたりのホームに選んだ色をそのまま返すことを確認する", async () => {
      const body = await home(inputData5);
      for (const member of [body.me, body.partner]) {
        assert.ok(member);
        assert.equal(member.gender, expectedOutput5.gender);
        assert.equal(member.color_code, expectedOutput5.color_code);
      }
      assert.equal(body.me.name, "あなた");
      assert.equal(body.partner?.name, "パートナー");
    });

    const inputData6: HomeInput = { me: { user: { gender: "other", colorCode: "#6B5A8E" } }, partner: { user: { gender: "other", colorCode: "#6B5A8E" } } };
    const expectedOutput6 = { gender: "other", color_code: "#6B5A8E" };
    it("ケース6：性別が other でイメージカラーが #6B5A8E のとき、ふたりのホームに選んだ色をそのまま返すことを確認する", async () => {
      const body = await home(inputData6);
      for (const member of [body.me, body.partner]) {
        assert.ok(member);
        assert.equal(member.gender, expectedOutput6.gender);
        assert.equal(member.color_code, expectedOutput6.color_code);
      }
      assert.equal(body.me.name, "あなた");
      assert.equal(body.partner?.name, "パートナー");
    });

    const inputData7: HomeInput = {
      me: { user: { name: undefined, gender: undefined, colorCode: undefined } },
      partner: { user: { name: undefined, gender: undefined, colorCode: undefined } },
    };
    const expectedOutput7 = { user_id: "usr_me", body_stage: 5, weight_change_kg: null, distance_km: 0 };
    it("ケース7：名前・性別・イメージカラーが未登録のとき、これらの項目を省いて返すことを確認する", async () => {
      const body = await home(inputData7);
      assert.deepEqual(body.me, expectedOutput7);
      assert.deepEqual(body.partner, { ...expectedOutput7, user_id: "usr_partner" });
    });
  });

  // 公開を許可する項目。これ以外の項目が入れ子にあっても不合格にする
  const setAllowedKeys = new Set([
    "period", "period_start_date", "period_end_date", "me", "partner", "lead",
    "weight_series", "distance_series", "travel_challenge", "weekly_result",
    "user_id", "name", "gender", "color_code", "body_stage", "weight_change_kg", "distance_km",
    "weight", "distance", "leader", "diff_kg", "diff_km",
    "date", "me_change_kg", "partner_change_kg", "me_distance_km", "partner_distance_km",
    "course_id", "course_name", "displayed", "total_distance_km",
    "me_total_distance_km", "partner_total_distance_km", "distance_diff_km",
    "next_checkpoint", "remaining_km",
  ]);

  function checkPublicFields(responseNode: unknown): void {
    if (Array.isArray(responseNode)) {
      responseNode.forEach(checkPublicFields);
    } else if (responseNode !== null && typeof responseNode === "object") {
      for (const [key, fieldValue] of Object.entries(responseNode)) {
        assert.ok(setAllowedKeys.has(key), `公開しない項目が含まれている: ${key}`);
        checkPublicFields(fieldValue);
      }
    } else if (typeof responseNode === "number") {
      for (const privateNumber of [71.3, 63.7, 164.9]) {
        assert.notEqual(responseNode, privateNumber);
      }
    }
  }
  describe("生体重と BMI を返さない", () => {
    const privatePerson: NonNullable<HomeInput["me"]> = {
      user: { heightCm: 164.9, targetWeightKg: 63.7, weightKg: 71.3, weight_kg: 71.3, bmi: 26.2 },
      listWalkSessions: [walk("2026-12-30", 1000)],
      listWeightLogs: [],
    };
    const listPrivateWeights = [
      { ...weight("2026-12-28", 71.3), bmi: 26.2 },
      weight("2026-12-30", 71.3),
    ];

    const inputData1: HomeInput = {
      period: "week",
      paired: true,
      me: { ...privatePerson, listWeightLogs: listPrivateWeights },
      partner: { ...privatePerson, listWeightLogs: listPrivateWeights },
      challenge: { weight_kg: 71.3 },
    };
    it("ケース1：week でパートナーが連携済み、体重記録がありのとき、体重・目標体重・身長・BMI を返さないことを確認する", async () => {
      const body = await home(inputData1);
      checkPublicFields(body);
    });

    const inputData2: HomeInput = { period: "week", paired: true, me: privatePerson, partner: privatePerson, challenge: { weight_kg: 71.3 } };
    it("ケース2：week でパートナーが連携済み、体重記録がなしのとき、体重・目標体重・身長・BMI を返さないことを確認する", async () => {
      const body = await home(inputData2);
      checkPublicFields(body);
    });

    const inputData3: HomeInput = {
      period: "week",
      paired: false,
      me: { ...privatePerson, user: { ...privatePerson.user, pairId: null }, listWeightLogs: listPrivateWeights },
      partner: { ...privatePerson, listWeightLogs: listPrivateWeights },
      challenge: { weight_kg: 71.3 },
    };
    it("ケース3：week でパートナーが未連携、体重記録がありのとき、体重・目標体重・身長・BMI を返さないことを確認する", async () => {
      const body = await home(inputData3);
      checkPublicFields(body);
    });

    const inputData4: HomeInput = {
      period: "week",
      paired: false,
      me: { ...privatePerson, user: { ...privatePerson.user, pairId: null } },
      partner: privatePerson,
      challenge: { weight_kg: 71.3 },
    };
    it("ケース4：week でパートナーが未連携、体重記録がなしのとき、体重・目標体重・身長・BMI を返さないことを確認する", async () => {
      const body = await home(inputData4);
      checkPublicFields(body);
    });

    const inputData5: HomeInput = {
      period: "month",
      paired: true,
      me: { ...privatePerson, listWeightLogs: listPrivateWeights },
      partner: { ...privatePerson, listWeightLogs: listPrivateWeights },
      challenge: { weight_kg: 71.3 },
    };
    it("ケース5：month でパートナーが連携済み、体重記録がありのとき、体重・目標体重・身長・BMI を返さないことを確認する", async () => {
      const body = await home(inputData5);
      checkPublicFields(body);
    });

    const inputData6: HomeInput = { period: "month", paired: true, me: privatePerson, partner: privatePerson, challenge: { weight_kg: 71.3 } };
    it("ケース6：month でパートナーが連携済み、体重記録がなしのとき、体重・目標体重・身長・BMI を返さないことを確認する", async () => {
      const body = await home(inputData6);
      checkPublicFields(body);
    });

    const inputData7: HomeInput = {
      period: "month",
      paired: false,
      me: { ...privatePerson, user: { ...privatePerson.user, pairId: null }, listWeightLogs: listPrivateWeights },
      partner: { ...privatePerson, listWeightLogs: listPrivateWeights },
      challenge: { weight_kg: 71.3 },
    };
    it("ケース7：month でパートナーが未連携、体重記録がありのとき、体重・目標体重・身長・BMI を返さないことを確認する", async () => {
      const body = await home(inputData7);
      checkPublicFields(body);
    });

    const inputData8: HomeInput = {
      period: "month",
      paired: false,
      me: { ...privatePerson, user: { ...privatePerson.user, pairId: null } },
      partner: privatePerson,
      challenge: { weight_kg: 71.3 },
    };
    it("ケース8：month でパートナーが未連携、体重記録がなしのとき、体重・目標体重・身長・BMI を返さないことを確認する", async () => {
      const body = await home(inputData8);
      checkPublicFields(body);
    });

    const inputData9: HomeInput = {
      period: "start",
      paired: true,
      me: { ...privatePerson, listWeightLogs: listPrivateWeights },
      partner: { ...privatePerson, listWeightLogs: listPrivateWeights },
      challenge: { weight_kg: 71.3 },
    };
    it("ケース9：start でパートナーが連携済み、体重記録がありのとき、体重・目標体重・身長・BMI を返さないことを確認する", async () => {
      const body = await home(inputData9);
      checkPublicFields(body);
    });

    const inputData10: HomeInput = { period: "start", paired: true, me: privatePerson, partner: privatePerson, challenge: { weight_kg: 71.3 } };
    it("ケース10：start でパートナーが連携済み、体重記録がなしのとき、体重・目標体重・身長・BMI を返さないことを確認する", async () => {
      const body = await home(inputData10);
      checkPublicFields(body);
    });

    const inputData11: HomeInput = {
      period: "start",
      paired: false,
      me: { ...privatePerson, user: { ...privatePerson.user, pairId: null }, listWeightLogs: listPrivateWeights },
      partner: { ...privatePerson, listWeightLogs: listPrivateWeights },
      challenge: { weight_kg: 71.3 },
    };
    it("ケース11：start でパートナーが未連携、体重記録がありのとき、体重・目標体重・身長・BMI を返さないことを確認する", async () => {
      const body = await home(inputData11);
      checkPublicFields(body);
    });

    const inputData12: HomeInput = {
      period: "start",
      paired: false,
      me: { ...privatePerson, user: { ...privatePerson.user, pairId: null } },
      partner: privatePerson,
      challenge: { weight_kg: 71.3 },
    };
    it("ケース12：start でパートナーが未連携、体重記録がなしのとき、体重・目標体重・身長・BMI を返さないことを確認する", async () => {
      const body = await home(inputData12);
      checkPublicFields(body);
    });

    const inputData13: HomeSummaryResponse["me"] = { user_id: "usr_me", body_stage: 5, weight_change_kg: null, distance_km: 0 };
    it("ケース13：ホームのレスポンスに生体重や BMI を追加したとき、型エラーになることを確認する", () => {
      type Member = HomeSummaryResponse["me"];
      // @ts-expect-error 生体重は返せない
      const withWeight: Member = { ...inputData13, weight_kg: 70 };
      // @ts-expect-error BMI は返せない
      const withBmi: HomeSummaryResponse["weight_series"][number] = { date: "2026-12-30", bmi: 22 };
      assert.ok(withWeight && withBmi);
    });
  });

  describe("先週の勝敗", () => {
    const users = [
      { userId: "usr_me", heightCm: 170, targetWeightKg: 60, pairId: "pair_01" },
      { userId: "usr_partner", heightCm: 158, targetWeightKg: 50, pairId: "pair_01" },
    ];
    function weeklySetup(options: {
      meKm?: number;
      partnerKm?: number;
      pairedAt?: string;
      unpairedAt?: string | null;
      now: string;
      membership?: boolean;
      pairGone?: boolean;
      saved?: boolean;
      pairCreatedAt?: string;
      listMemberships?: Array<{
        userAId: string;
        userBId: string;
        pairedAt: string;
        unpairedAt: string | null;
      }>;
    }) {
      const weeklyResultRepository = new InMemoryWeeklyResultRepository({
        listMemberships: options.listMemberships ?? (options.membership === false ? [] : [{
          userAId: "usr_me",
          userBId: "usr_partner",
          pairedAt: options.pairedAt ?? "2026-12-01T00:00:00.000Z",
          unpairedAt: options.unpairedAt ?? null,
        }]),
        listResults: options.saved ? [{
          userId: "usr_me",
          partnerUserId: "usr_partner",
          weekStartDate: "2026-12-21",
          weekEndDate: "2026-12-27",
          meDistanceKm: 5,
          partnerDistanceKm: 3,
          weeklyResult: "me",
          listDistanceSeries: [],
          confirmedAt: "2026-12-28T03:00:00.000Z",
        }] : [],
      });
      return {
        period: "last_week",
        today: "2026-12-28",
        weekly: {
          weeklyResultRepository,
          pairRepository: new InMemoryPairRepository({
            listUsers: users,
            listPairs: options.pairGone ? [] : [{
              pairId: "pair_01",
              userAId: "usr_me",
              userBId: "usr_partner",
              inviteCode: null,
              expiresAt: null,
              createdAt: options.pairCreatedAt ?? options.pairedAt ?? "2026-12-01T00:00:00.000Z",
            }],
          }),
          walkRepository: new InMemoryWalkRepository({ listUsers: users, mapWalkSessionsByUserId: { usr_me: [], usr_partner: [] } }),
          walkingDistanceRepository: new InMemoryWalkingDistanceRepository({
            mapWalkingDistancesByUserId: {
              usr_me: options.meKm == null ? [] : [{ recordedDate: "2026-12-22", distanceKm: options.meKm, source: "healthkit", updatedAt: "2026-12-22T00:00:00.000Z" }],
              usr_partner: options.partnerKm == null ? [] : [{ recordedDate: "2026-12-22", distanceKm: options.partnerKm, source: "healthkit", updatedAt: "2026-12-22T00:00:00.000Z" }],
            },
          }),
          now: new Date(options.now),
        },
      };
    }

    it("ケース1：確定前に last_week を取得したとき、weekly_result と距離リードを null にすることを確認する", async () => {
      const response = await request(weeklySetup({ meKm: 5, partnerKm: 3, now: "2026-12-28T02:59:00.000Z" }));
      assert.equal(response.status, 200);
      assert.equal(response.body.weekly_result, null);
      assert.equal(response.body.lead.distance?.leader, null);
      assert.equal(response.body.period_start_date, "2026-12-21");
      assert.equal(response.body.period_end_date, "2026-12-27");
    });

    it("ケース2：月曜 11:59 にホームを取得したとき、先週の勝敗を確定しないことを確認する", async () => {
      const input = weeklySetup({ meKm: 5, partnerKm: 3, now: "2026-12-28T02:59:00.000Z" });
      const response = await request(input);
      assert.equal(response.body.weekly_result, null);
      assert.equal(await input.weekly.weeklyResultRepository.findResult({ userId: "usr_me", weekStartDate: "2026-12-21" }), null);
    });

    it("ケース3：月曜 12:00 にホームを取得したとき、先週の勝敗を確定して保存することを確認する", async () => {
      const input = weeklySetup({ meKm: 5, partnerKm: 3, now: "2026-12-28T03:00:00.000Z" });
      const response = await request(input);
      assert.equal(response.body.weekly_result, "me");
      assert.equal(response.body.me.distance_km, 5);
      assert.equal((await input.weekly.weeklyResultRepository.findResult({ userId: "usr_me", weekStartDate: "2026-12-21" }))?.weeklyResult, "me");
    });

    it("ケース4：自分の距離が相手より短いとき、weekly_result が partner になることを確認する", async () => {
      const response = await request(weeklySetup({ meKm: 3, partnerKm: 5, now: "2026-12-28T03:00:00.000Z" }));
      assert.equal(response.body.weekly_result, "partner");
      assert.equal(response.body.lead.distance?.leader, "partner");
    });

    it("ケース5：ふたりの距離が同じとき、weekly_result が tie で距離リードが null になることを確認する", async () => {
      const response = await request(weeklySetup({ meKm: 4, partnerKm: 4, now: "2026-12-28T03:00:00.000Z" }));
      assert.equal(response.body.weekly_result, "tie");
      assert.equal(response.body.lead.distance?.leader, null);
    });

    it("ケース6：週の途中でペアになったとき、weekly_result が none になることを確認する", async () => {
      const response = await request(weeklySetup({ meKm: 5, partnerKm: 3, pairedAt: "2026-12-24T00:00:00.000Z", now: "2026-12-28T03:00:00.000Z" }));
      assert.equal(response.body.weekly_result, "none");
      assert.equal(response.body.lead.distance?.leader, null);
    });

    it("ケース7：週の途中でペアを解除したとき、weekly_result が none になることを確認する", async () => {
      const response = await request(weeklySetup({ meKm: 5, partnerKm: 3, unpairedAt: "2026-12-25T00:00:00.000Z", now: "2026-12-28T03:00:00.000Z" }));
      assert.equal(response.body.weekly_result, "none");
    });

    it("ケース8：週の途中で相手が退会したとき、weekly_result が none になることを確認する", async () => {
      const response = await request(weeklySetup({
        meKm: 5,
        partnerKm: 3,
        unpairedAt: "2026-12-26T03:00:00.000Z",
        pairGone: true,
        now: "2026-12-28T03:00:00.000Z",
      }));
      assert.equal(response.body.weekly_result, "none");
      assert.equal(response.body.lead.distance, undefined);
    });

    it("ケース9：1人だけ月曜の距離を送ったあと 11:59 にホームを取得したとき、先週の勝敗を確定しないことを確認する", async () => {
      const input = weeklySetup({ meKm: 5, partnerKm: 3, now: "2026-12-28T02:59:00.000Z" });
      const response = await request(input);
      assert.equal(response.body.weekly_result, null);
      assert.equal(await input.weekly.weeklyResultRepository.findResult({ userId: "usr_me", weekStartDate: "2026-12-21" }), null);
    });

    it("ケース10：勝敗の確定後に last_week を取得したとき、保存した距離と勝敗を返すことを確認する", async () => {
      const response = await request(weeklySetup({ meKm: 9, partnerKm: 1, saved: true, now: "2026-12-28T04:00:00.000Z" }));
      assert.equal(response.body.weekly_result, "me");
      assert.equal(response.body.me.distance_km, 5);
      assert.equal(response.body.partner?.distance_km, 3);
    });

    it("ケース12：同じ相手と解除後に再連携しても、週を通して続いていた連携があれば勝敗を確定することを確認する", async () => {
      const response = await request(weeklySetup({
        meKm: 5,
        partnerKm: 3,
        now: "2026-12-28T03:00:00.000Z",
        pairCreatedAt: "2026-12-28T02:00:00.000Z",
        listMemberships: [
          {
            userAId: "usr_me",
            userBId: "usr_partner",
            pairedAt: "2026-12-01T00:00:00.000Z",
            unpairedAt: "2026-12-28T01:00:00.000Z",
          },
          {
            userAId: "usr_me",
            userBId: "usr_partner",
            pairedAt: "2026-12-28T02:00:00.000Z",
            unpairedAt: null,
          },
        ],
      }));
      assert.equal(response.body.weekly_result, "me");
      assert.equal(response.body.lead.distance?.leader, "me");
    });

    it("ケース11：月曜 12:00 以降でホームを開く前に前週の歩行距離が消えていたとき、残っている距離で確定することを確認する", async () => {
      const input = weeklySetup({ partnerKm: 3, now: "2026-12-28T03:00:00.000Z" });
      const response = await request(input);
      assert.equal(response.body.weekly_result, "partner");
      assert.equal(response.body.me.distance_km, 0);
      assert.equal((await input.weekly.weeklyResultRepository.findResult({ userId: "usr_me", weekStartDate: "2026-12-21" }))?.meDistanceKm, 0);
    });
  });

});
