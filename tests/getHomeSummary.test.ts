import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { handler } from "../src/handlers/homeSummary";
import { type GetHomeSummaryControllerInput, type HomeSummaryResponse } from "../src/controllers/models";
import { createFixture, request, walk, weight, home } from "./helpers/home";
import { calculateBodyStage } from "../src/services/home/logic/bodyStageLogic";
import { type ColorCode, type Gender } from "../src/repositories/models";

describe("ホーム集計取得", () => {
  describe("認証と利用者ごとのデータ", () => {
    const listUnauthorizedCases: [string, unknown][] = [
      ["リクエスト情報がない", {}],
      ["認証情報がない", { requestContext: {} }],
      ["JWT がない", { requestContext: { authorizer: {} } }],
      ["JWT の内容がない", { requestContext: { authorizer: { jwt: {} } } }],
      ["ユーザー ID がない", { requestContext: { authorizer: { jwt: { claims: {} } } } }],
      ...([
        ["ユーザー ID が空文字の", ""],
        ["ユーザー ID が null の", null],
        ["ユーザー ID が数値の", 123],
        ["ユーザー ID が配列の", ["usr_me"]],
      ] as const).map(([name, sub]): [string, unknown] => [
        name, { requestContext: { authorizer: { jwt: { claims: { sub } } } } },
      ]),
      ["未認証でユーザー ID をクエリに指定した", {
        requestContext: {},
        headers: { authorization: "" },
        queryStringParameters: { user_id: "usr_me" },
      }],
      ["未認証で期間も不正な", {
        requestContext: {},
        queryStringParameters: { period: "year" },
      }],
    ];
    for (const [name, event] of listUnauthorizedCases) {
      it(`${name}とき、401 を返し利用者のデータを取得しないことを確認する`, async () => {
        const response = await request(undefined, { event });
        assert.equal(response.status, 401);
        assert.equal(response.contentType, "application/json");
        assert.deepEqual(response.body, {
          code: "UNAUTHORIZED",
          message: "認証情報がありません。再度ログインしてください。",
        });
        assert.deepEqual(response.listReadUserIds, []);
      });
    }

    for (const [userId, partnerId] of [["usr_me", "usr_partner"], ["usr_partner", "usr_me"]] as const) {
      it(`${userId} の利用者としてログインしたとき、本人とパートナーのデータを返すことを確認する`, async () => {
        const response = await request((fixture) => {
          const otherPerson = createFixture().me;
          otherPerson.user = { ...otherPerson.user, userId: "usr_other", pairId: "pair_02" };
          otherPerson.listWalkSessions = [walk("2026-12-30", 99000)];
          otherPerson.listWeightLogs = [weight("2026-11-01", 20)];
          fixture.listOtherPeople = [otherPerson];
        }, { user: userId });
        assert.equal(response.status, 200);
        assert.equal(response.body.me.user_id, userId);
        assert.equal(response.body.partner?.user_id, partnerId);
        assert.deepEqual(new Set(response.listReadUserIds), new Set([userId, partnerId, "pair_01"]));
      });
    }

    it("クエリで別のユーザー ID を指定したとき、JWT のユーザーのデータを返すことを確認する", async () => {
      const response = await request(undefined, {
        event: {
          requestContext: { authorizer: { jwt: { claims: { sub: "usr_me" } } } },
          queryStringParameters: { user_id: "usr_partner", sub: "usr_partner" },
        },
      });
      assert.equal(response.status, 200);
      assert.equal(response.body.me.user_id, "usr_me");
    });

    // 仕様確認中：OpenAPI のホーム集計に 404 の定義がない
    for (const userState of ["プロフィールを削除されたユーザー", "未登録のユーザー"] as const) {
      it(`${userState}がログインしたとき、404 PROFILE_NOT_FOUND を返すことを確認する`, async () => {
        const response = await request((fixture) => { fixture.registered = userState !== "プロフィールを削除されたユーザー"; }, {
          user: userState === "未登録のユーザー" ? "usr_unknown" : "usr_me",
        });
        assert.equal(response.status, 404);
        assert.deepEqual(response.body, {
          code: "PROFILE_NOT_FOUND",
          message: "プロフィールがまだ登録されていません。",
        });
      });
    }

    it("Lambda の入口で認証情報がないとき、401 を返すことを確認する", async () => {
      const response = await handler({ requestContext: {} } as unknown as GetHomeSummaryControllerInput);
      assert.equal(response.statusCode, 401);
      assert.deepEqual(JSON.parse(response.body), {
        code: "UNAUTHORIZED",
        message: "認証情報がありません。再度ログインしてください。",
      });
    });

    // 仕様確認中：開発用のメモリ保存では、認証済みなら未登録のユーザーにもサンプルデータを返す
    it("開発用データの Lambda で任意のユーザー ID がログインしたとき、サンプルのホームを返すことを確認する", async () => {
      const response = await handler({
        requestContext: { authorizer: { jwt: { claims: { sub: "usr_unknown" } } } },
      } as unknown as GetHomeSummaryControllerInput);
      assert.equal(response.statusCode, 200);
      assert.equal(JSON.parse(response.body).me.user_id, "usr_unknown");
    });
  });

  describe("期間指定", () => {
    it("期間を省略したとき、week を返すことを確認する", async () => {
      const body = await home();
      assert.equal(body.period, "week");
      assert.equal(body.period_start_date, "2026-12-28");
    });

    const listPeriodRanges: [string, string, string][] = [
      ["week", "2026-12-28", "2026-12-28"],
      ["week", "2026-12-29", "2026-12-28"],
      ["week", "2027-01-03", "2026-12-28"],
      ["week", "2027-01-04", "2027-01-04"],
      ["week", "2027-01-01", "2026-12-28"],
      ["week", "2027-03-01", "2027-03-01"],
      ["month", "2027-01-01", "2027-01-01"],
      ["month", "2027-01-31", "2027-01-01"],
      ["month", "2027-02-01", "2027-02-01"],
      ["month", "2027-02-28", "2027-02-01"],
      ["month", "2028-02-29", "2028-02-01"],
      ["month", "2026-12-31", "2026-12-01"],
      ["start", "2026-12-30", "2026-12-30"],
    ];
    for (const [period, today, start] of listPeriodRanges) {
      it(`今日が ${today} で記録がなく ${period} を指定したとき、${start} から今日までの期間であることを確認する`, async () => {
        const body = await home(undefined, { period, today });
        assert.equal(body.period, period);
        assert.equal(body.period_start_date, start);
        assert.equal(body.period_end_date, today);
        const days = (Date.parse(today) - Date.parse(start)) / 86_400_000 + 1;
        const listDates = Array.from({ length: days }, (_, index) => new Date(Date.parse(start) + index * 86_400_000).toISOString().slice(0, 10));
        assert.deepEqual(body.weight_series.map((point) => point.date), listDates);
        assert.deepEqual(body.distance_series.map((point) => point.date), listDates);
      });
    }

    const listStartCases: [string, string | null, string | null, string][] = [
      ["自分が先に記録した", "2026-12-01", "2026-12-10", "2026-12-01"],
      ["パートナーが先に記録した", "2026-12-10", "2026-12-01", "2026-12-01"],
      ["ふたりが同じ日に記録を始めた", "2026-12-01", "2026-12-01", "2026-12-01"],
      ["自分だけが記録した", "2026-12-29", null, "2026-12-29"],
      ["パートナーだけが記録した", null, "2026-12-29", "2026-12-29"],
      ["今日初めて記録した", "2026-12-30", null, "2026-12-30"],
      ["今日より後の記録しかない", "2026-12-31", null, "2026-12-30"],
    ];
    for (const [name, meDate, partnerDate, expected] of listStartCases) {
      it(`${name}とき、start は ${expected} から今日までの期間であることを確認する`, async () => {
        const body = await home((fixture) => {
          if (meDate) fixture.me.listWeightLogs = [weight(meDate, 24)];
          if (partnerDate) fixture.partner.listWeightLogs = [weight(partnerDate, 22)];
        }, { period: "start" });
        assert.equal(body.period_start_date, expected);
        assert.equal(body.period_end_date, "2026-12-30");
      });
    }

    const listInvalidCases: [string, unknown][] = [
      ["空文字", ""],
      ["空白", " "],
      ["定義のない期間", "year"],
      ["大文字", "WEEK"],
      ["前後に空白のある値", " week "],
      ["複数の期間をつなげた値", "week,month"],
      ["数値", 1],
      ["真偽値", true],
      ["配列", ["week"]],
    ];
    for (const [name, period] of listInvalidCases) {
      it(`期間が${name}のとき、400 INVALID_PERIOD を返すことを確認する`, async () => {
        const response = await request(undefined, { period });
        assert.equal(response.status, 400);
        assert.equal(response.contentType, "application/json");
        assert.deepEqual(response.body, {
          code: "INVALID_PERIOD",
          message: "period は week、month、start のいずれかを指定してください。",
        });
        assert.deepEqual(response.listReadUserIds, []);
      });
    }

    const listTimes: [string, string, string, string][] = [
      ["week", "2027-01-03T14:59:59.999Z", "2026-12-28", "2027-01-03"],
      ["week", "2027-01-03T15:00:00.000Z", "2027-01-04", "2027-01-04"],
      ["month", "2026-12-31T14:59:59.999Z", "2026-12-01", "2026-12-31"],
      ["month", "2026-12-31T15:00:00.000Z", "2027-01-01", "2027-01-01"],
    ];
    for (const [period, now, start, end] of listTimes) {
      it(`UTC で ${now} に ${period} を指定したとき、日本時間で ${start} から ${end} までの期間であることを確認する`, async () => {
        const body = await home(undefined, { period, now });
        assert.equal(body.period_start_date, start);
        assert.equal(body.period_end_date, end);
      });
    }

    const listPeriods: [string, string, string][] = [
      ["week", "2026-12-28T00:00:00+09:00", "2026-12-30T23:59:59.999+09:00"],
      ["month", "2026-12-01T00:00:00+09:00", "2026-12-30T23:59:59.999+09:00"],
      ["start", "2026-11-01T00:00:00+09:00", "2026-12-30T23:59:59.999+09:00"],
    ];
    const listBoundaryOffsets: [string, number, number][] = [
      ["開始日の 1 ミリ秒前", -1, 0],
      ["開始日の 0 時ちょうど", 0, 1],
      ["終了日の最後の 1 ミリ秒", 1, 1],
      ["終了日の翌日 0 時ちょうど", 2, 0],
    ];
    for (const [period, start, end] of listPeriods) {
      for (const [name, boundaryType, expectedKm] of listBoundaryOffsets) {
        it(`${period} で散歩が${name}のとき、期間内の距離は ${expectedKm}km であることを確認する`, async () => {
          const time = boundaryType === -1 ? new Date(Date.parse(start) - 1).toISOString()
            : boundaryType === 0 ? start
            : boundaryType === 1 ? end
            : new Date(Date.parse(end) + 1).toISOString();
          const body = await home((fixture) => {
            fixture.me.listWeightLogs = [weight("2026-11-01", 24)];
            fixture.me.listWalkSessions = [walk(time, 1000)];
            fixture.partner.listWalkSessions = [walk(time, 1000)];
          }, { period });
          assert.equal(body.me.distance_km, expectedKm);
          assert.equal(body.partner?.distance_km, expectedKm);
          assert.equal(body.distance_series.at(-1)?.me_distance_km, expectedKm);
          assert.equal(body.distance_series.at(-1)?.partner_distance_km, expectedKm);
        });
      }
    }
  });

  // 暫定仕様：身長 100cm では体重の数値と BMI が一致する
  describe("体型ステージ", () => {
    const listBmiBoundaries = [18.5, 20, 21.5, 23, 25, 27.5, 30, 32.5, 35];
    const listBmiCases: [number, number][] = [[0.1, 1], [100, 10]];
    listBmiBoundaries.forEach((bound, index) => {
      listBmiCases.push(
        [Math.round((bound - 0.01) * 100) / 100, index + 1],
        [bound, index + 2],
        [Math.round((bound + 0.01) * 100) / 100, index + 2],
      );
    });
    for (const [bmi, expectedStage] of listBmiCases) {
      it(`BMI ${bmi} のとき、体型ステージ ${expectedStage} であることを確認する`, () => {
        assert.equal(calculateBodyStage({ currentWeightKg: bmi, heightCm: 100, targetWeightKg: null }), expectedStage);
      });
    }

    const listInvalidCases: [string, number | null, number | null, number | null][] = [
      ["体重・目標体重の記録がない", null, 170, null],
      ["身長が未登録", 70, null, null],
      ["身長が 0cm", 70, 0, null],
      ["身長が -1cm", 70, -1, null],
      ["体重が 0kg", 0, 170, 60],
      ["体重が -1kg", -1, 170, 60],
      ["体重が未記録で目標体重が 0kg", null, 170, 0],
    ];
    for (const [name, currentWeightKg, heightCm, targetWeightKg] of listInvalidCases) {
      it(`${name} のとき、体型ステージ 5 であることを確認する`, () => {
        assert.equal(calculateBodyStage({ currentWeightKg, heightCm, targetWeightKg }), 5);
      });
    }

    const listBodyStageCases: [string, [string, number][], number | null, number][] = [
      ["身長 200cm・体重 100kg のとき", [["2026-12-30", 100]], null, 6],
      ["身長 200cm・体重 74kg のとき", [["2026-12-30", 74]], null, 2],
      ["複数日の記録があるとき", [["2026-12-30", 80], ["2026-12-29", 140]], 60, 3],
      ["期間より前の体重記録しかないとき", [["2026-11-01", 120]], 60, 8],
      ["体重記録がなく目標体重があるとき", [], 84, 3],
      ["体重記録も目標体重もないとき", [], null, 5],
    ];
    for (const [caseName, listWeightLogs, targetKg, expected] of listBodyStageCases) {
      it(`${caseName}、ホームには自分とパートナーそれぞれの体型ステージ ${expected} を返すことを確認する`, async () => {
        const body = await home((fixture) => {
          for (const person of [fixture.me, fixture.partner]) {
            person.user.heightCm = 200;
            person.user.targetWeightKg = targetKg;
            person.listWeightLogs = listWeightLogs.map(([date, kg]) => weight(date, kg));
          }
        });
        assert.equal(body.me.body_stage, expected);
        assert.equal(body.partner?.body_stage, expected);
      });
    }
  });

  type WeightEntry = [string, number];

  describe("体重変化", () => {
    const listChangeCases: [string, WeightEntry[], number | null][] = [
      ["体重記録が 0 件の", [], null],
      ["開始日の前日にだけ記録がある", [["2026-12-27", 24]], null],
      ["終了日の翌日にだけ記録がある", [["2026-12-31", 24]], null],
      ["開始日の前日と開始日に記録がある", [["2026-12-27", 24], ["2026-12-28", 23.9]], -0.1],
      ["開始日の前日と終了日に記録がある", [["2026-12-27", 24], ["2026-12-30", 23.5]], -0.5],
      ["開始日にだけ記録がある", [["2026-12-28", 24]], 0],
      ["期間の途中に 1 件だけ記録がある", [["2026-12-29", 24]], 0],
      ["終了日にだけ記録がある", [["2026-12-30", 24]], 0],
      ["期間前の記録がなく期間内に複数ある", [["2026-12-28", 24], ["2026-12-30", 23.7]], -0.3],
      ["期間前に複数の記録がある", [["2026-12-01", 30], ["2026-12-27", 24], ["2026-12-30", 23]], -1],
      ["体重が変わらない", [["2026-12-27", 24], ["2026-12-30", 24]], 0],
      ["体重が 0.1kg 増えた", [["2026-12-27", 24], ["2026-12-30", 24.1]], 0.1],
      ["体重が 0.1kg 減った", [["2026-12-27", 24], ["2026-12-30", 23.9]], -0.1],
      ["終了日の翌日にも記録がある", [["2026-12-27", 24], ["2026-12-30", 23.5], ["2026-12-31", 20]], -0.5],
    ];
    for (const [name, listWeightLogs, expected] of listChangeCases) {
      it(`${name}とき、ふたりそれぞれの体重変化は ${expected === null ? "null" : `${expected}kg`} であることを確認する`, async () => {
        const body = await home((fixture) => {
          fixture.me.listWeightLogs = listWeightLogs.map(([date, kg]) => weight(date, kg));
          fixture.partner.listWeightLogs = listWeightLogs.map(([date, kg]) => weight(date, kg + 10));
        });
        assert.equal(body.me.weight_change_kg, expected);
        assert.equal(body.partner?.weight_change_kg, expected);
      });
    }

    const listPeriodChanges: [string, number][] = [
      ["week", -0.5],
      ["month", -1.5],
      ["start", -3],
    ];
    for (const [period, expected] of listPeriodChanges) {
      it(`${period} を指定したとき、体重変化は ${expected}kg であることを確認する`, async () => {
        const body = await home((fixture) => {
          fixture.me.listWeightLogs = [
            weight("2026-11-01", 26),
            weight("2026-11-30", 24.5),
            weight("2026-12-01", 24),
            weight("2026-12-27", 23.5),
            weight("2026-12-30", 23),
          ];
        }, { period });
        assert.equal(body.me.weight_change_kg, expected);
      });
    }
  });

  describe("散歩距離", () => {
    const listWalkCases: [string, number[], number][] = [
      ["散歩記録が 0 件の", [], 0],
      ["散歩距離が 0m の", [0], 0],
      ["散歩距離が 49m の", [49], 0],
      ["散歩距離が 50m の", [50], 0.1],
      ["散歩距離が 100m の", [100], 0.1],
      ["同じ日に複数回散歩した", [400, 600], 1],
      ["40m の散歩を 3 回した", [40, 40, 40], 0.1],
    ];
    for (const [name, listDistances, expected] of listWalkCases) {
      it(`${name}とき、期間内の距離は ${expected}km であることを確認する`, async () => {
        const body = await home((fixture) => {
          fixture.me.listWalkSessions = listDistances.map((distanceM) => walk("2026-12-29", distanceM));
          fixture.partner.listWalkSessions = listDistances.map((distanceM) => walk("2026-12-29", distanceM));
        });
        assert.equal(body.me.distance_km, expected);
        assert.equal(body.partner?.distance_km, expected);
      });
    }

    it("リクエストで手動の距離を送ったとき、その値は加算されず実測の散歩距離だけであることを確認する", async () => {
      const body = await home((fixture) => {
        fixture.me.listWalkSessions = [walk("2026-12-29", 1200)];
      }, {
        event: {
          requestContext: { authorizer: { jwt: { claims: { sub: "usr_me" } } } },
          queryStringParameters: { period: "week", distance_km: "10", manual_distance_km: "10" },
          body: JSON.stringify({ distance_km: 10 }),
        },
      });
      assert.equal(body.me.distance_km, 1.2);
      assert.equal(body.travel_challenge?.me_total_distance_km, 1.2);
    });
  });

  describe("リード判定", () => {
    type ExpectedLead = { leader: "me" | "partner" | "tie"; diff_kg: number } | undefined;
    const listWeightLeadCases: [number | null, number | null, ExpectedLead][] = [
      [-1, -0.5, { leader: "me", diff_kg: 0.5 }],
      [-0.5, -1, { leader: "partner", diff_kg: 0.5 }],
      [-0.1, 0, { leader: "me", diff_kg: 0.1 }],
      [0, -0.1, { leader: "partner", diff_kg: 0.1 }],
      [0.2, 0.5, { leader: "me", diff_kg: 0.3 }],
      [0, 0, { leader: "tie", diff_kg: 0 }],
      [-0.4, -0.4, { leader: "tie", diff_kg: 0 }],
      [0.4, 0.4, { leader: "tie", diff_kg: 0 }],
      [null, -0.4, undefined],
      [-0.4, null, undefined],
      [null, null, undefined],
    ];
    const formatAmount = (amount: number | null, unit: string) => amount === null ? "記録なし" : `${amount}${unit}`;
    const describeLead = (leader: string | undefined, diff?: number, unit?: string) =>
      leader === undefined ? "リード差を返さない"
        : leader === "tie" ? "同点である"
        : `${leader === "me" ? "自分" : "パートナー"}が ${diff}${unit} のリードである`;

    for (const [meChange, partnerChange, expected] of listWeightLeadCases) {
      it(`自分の体重変化が${formatAmount(meChange, "kg")}、パートナーが${formatAmount(partnerChange, "kg")}のとき、${describeLead(expected?.leader, expected?.diff_kg, "kg")}ことを確認する`, async () => {
        const body = await home((fixture) => {
          if (meChange !== null) fixture.me.listWeightLogs = [weight("2026-12-27", 24), weight("2026-12-30", 24 + meChange)];
          if (partnerChange !== null) fixture.partner.listWeightLogs = [weight("2026-12-27", 30), weight("2026-12-30", 30 + partnerChange)];
        });
        assert.deepEqual(body.lead.weight, expected);
      });
    }

    const listDistanceLeadCases: [number | null, number | null, { leader: "me" | "partner" | "tie"; diff_km: number }][] = [
      [null, null, { leader: "tie", diff_km: 0 }],
      [0, 0, { leader: "tie", diff_km: 0 }],
      [100, 0, { leader: "me", diff_km: 0.1 }],
      [0, 100, { leader: "partner", diff_km: 0.1 }],
      [3000, null, { leader: "me", diff_km: 3 }],
      [null, 3000, { leader: "partner", diff_km: 3 }],
      [2500, 2500, { leader: "tie", diff_km: 0 }],
      [1040, 960, { leader: "tie", diff_km: 0 }],
    ];
    for (const [meMeters, partnerMeters, expected] of listDistanceLeadCases) {
      it(`自分の散歩距離が${formatAmount(meMeters, "m")}、パートナーが${formatAmount(partnerMeters, "m")}のとき、${describeLead(expected.leader, expected.diff_km, "km")}ことを確認する`, async () => {
        const body = await home((fixture) => {
          if (meMeters !== null) fixture.me.listWalkSessions = [walk("2026-12-30", meMeters)];
          if (partnerMeters !== null) fixture.partner.listWalkSessions = [walk("2026-12-30", partnerMeters)];
        });
        assert.deepEqual(body.lead.distance, expected);
      });
    }
  });

  describe("ホームの推移グラフ", () => {
    const listWeightCases: [string, [string, number][], (number | null)[]][] = [
      ["体重記録が 0 件の", [], [null, null, null]],
      ["開始日より前にだけ記録がある", [["2026-12-27", 24]], [0, 0, 0]],
      ["開始日に初めて記録した", [["2026-12-28", 24]], [0, 0, 0]],
      ["期間の途中に初めて記録した", [["2026-12-29", 24], ["2026-12-30", 23.8]], [null, 0, -0.2]],
      ["終了日に初めて記録した", [["2026-12-30", 24]], [null, null, 0]],
      ["期間前の記録があり途中の日は記録がない", [["2026-12-27", 24], ["2026-12-29", 23.7]], [0, -0.3, -0.3]],
      ["体重が増えた", [["2026-12-27", 24], ["2026-12-28", 24.1], ["2026-12-30", 24.3]], [0.1, 0.1, 0.3]],
      ["終了日より後にだけ記録がある", [["2026-12-31", 24]], [null, null, null]],
    ];
    for (const [name, listWeightLogs, listExpected] of listWeightCases) {
      it(`${name}とき、体重グラフは開始時点からの差分であることを確認する`, async () => {
        const body = await home((fixture) => {
          fixture.me.listWeightLogs = listWeightLogs.map(([date, kg]) => weight(date, kg));
          fixture.partner.listWeightLogs = [weight("2026-12-28", 30), weight("2026-12-30", 29.5)];
        });
        assert.deepEqual(body.weight_series, listExpected.map((changeKg, index) => ({
          date: `2026-12-${28 + index}`,
          me_change_kg: changeKg,
          partner_change_kg: index === 2 ? -0.5 : 0,
        })));
      });
    }

    const listSeriesCases: [string, [string, number][], number[]][] = [
      ["散歩記録が 0 件の", [], [0, 0, 0]],
      ["開始日に散歩した", [["2026-12-28", 1000]], [1, 1, 1]],
      ["終了日に散歩した", [["2026-12-30", 1000]], [0, 0, 1]],
      ["複数日に複数回散歩した", [["2026-12-30", 500], ["2026-12-28", 1000], ["2026-12-28", 500]], [1.5, 1.5, 2]],
      ["期間の前後にだけ散歩した", [["2026-12-27", 1000], ["2026-12-31", 1000]], [0, 0, 0]],
    ];
    for (const [name, listWalkSessions, listExpected] of listSeriesCases) {
      it(`${name}とき、距離グラフは期間開始からの累計距離であることを確認する`, async () => {
        const body = await home((fixture) => {
          fixture.me.listWalkSessions = listWalkSessions.map(([date, distanceM]) => walk(date, distanceM));
          fixture.partner.listWalkSessions = [walk("2026-12-29", 2000)];
        });
        assert.deepEqual(body.distance_series, listExpected.map((totalKm, index) => ({
          date: `2026-12-${28 + index}`,
          me_distance_km: totalKm,
          partner_distance_km: index === 0 ? 0 : 2,
        })));
      });
    }
  });

  describe("旅チャレンジ進捗", () => {
    const listTravelCases: [number, number, { name: string; remaining_km: number } | null][] = [
      [0, 0, { name: "横浜", remaining_km: 60 }],
      [59000, 59, { name: "横浜", remaining_km: 1 }],
      [59900, 59.9, { name: "横浜", remaining_km: 0.1 }],
      [60000, 60, { name: "千葉", remaining_km: 80 }],
      [60100, 60.1, { name: "千葉", remaining_km: 79.9 }],
      [139900, 139.9, { name: "千葉", remaining_km: 0.1 }],
      [140000, 140, { name: "東京", remaining_km: 380 }],
      [140100, 140.1, { name: "東京", remaining_km: 379.9 }],
      [519900, 519.9, { name: "東京", remaining_km: 0.1 }],
      [520000, 520, null],
      [520100, 520.1, null],
    ];
    for (const [meters, km, nextCheckpoint] of listTravelCases) {
      it(`自分の累計距離が ${km}km のとき、次のチェックポイントは${nextCheckpoint ? `${nextCheckpoint.name}（残り ${nextCheckpoint.remaining_km}km）` : "なし"}であることを確認する`, async () => {
        const body = await home((fixture) => { fixture.me.listWalkSessions = [walk("2026-12-01", meters)]; });
        assert.equal(body.travel_challenge?.me_total_distance_km, km);
        assert.deepEqual(body.travel_challenge?.next_checkpoint, nextCheckpoint);
      });
    }

    for (const period of ["week", "month", "start"]) {
      it(`${period} を指定したとき、旅チャレンジは期間を問わず全散歩の累計距離であることを確認する`, async () => {
        const body = await home((fixture) => {
          fixture.me.listWeightLogs = [weight("2026-12-29", 24)];
          fixture.me.listWalkSessions = [walk("2026-10-01", 10000), walk("2026-12-01", 20000), walk("2026-12-30", 5000)];
          fixture.partner.listWalkSessions = [walk("2026-10-01", 60000), walk("2026-12-30", 10000)];
        }, { period });
        assert.deepEqual(body.travel_challenge, {
          course_id: "kanto",
          course_name: "関東一周",
          displayed: true,
          total_distance_km: 520,
          me_total_distance_km: 35,
          partner_total_distance_km: 70,
          distance_diff_km: 35,
          next_checkpoint: { name: "横浜", remaining_km: 25 },
        });
      });
    }

    const listDifferences: [number | null, number | null, number, number, number][] = [
      [null, null, 0, 0, 0],
      [3000, null, 3, 0, 3],
      [null, 3000, 0, 3, 3],
      [3000, 3000, 3, 3, 0],
      [3000, 3100, 3, 3.1, 0.1],
    ];
    for (const [meMeters, partnerMeters, meKm, partnerKm, diffKm] of listDifferences) {
      it(`自分の記録が ${meMeters === null ? "なし" : meKm + "km"}、パートナーの記録が ${partnerMeters === null ? "なし" : partnerKm + "km"}のとき、旅チャレンジの距離差は ${diffKm}km であることを確認する`, async () => {
        const body = await home((fixture) => {
          if (meMeters !== null) fixture.me.listWalkSessions = [walk("2026-12-30", meMeters)];
          if (partnerMeters !== null) fixture.partner.listWalkSessions = [walk("2026-12-30", partnerMeters)];
        });
        assert.equal(body.travel_challenge?.me_total_distance_km, meKm);
        assert.equal(body.travel_challenge?.partner_total_distance_km, partnerKm);
        assert.equal(body.travel_challenge?.distance_diff_km, diffKm);
      });
    }

    const listCourses = [
      ["kanto", "関東一周"],
      ["japan", "日本一周"],
      ["world", "世界一周"],
    ] as const;
    for (const [courseId, courseName] of listCourses) {
      it(`${courseName}を表示中にしたとき、ホームにはそのコースを返すことを確認する`, async () => {
        const body = await home((fixture) => {
          assert.ok(fixture.challenge);
          fixture.challenge.courseId = courseId;
          fixture.challenge.courseName = courseName;
        });
        assert.equal(body.travel_challenge?.course_id, courseId);
        assert.equal(body.travel_challenge?.course_name, courseName);
        assert.equal(body.travel_challenge?.displayed, true);
      });
    }

    for (const [name, missing] of [["旅チャレンジがない", true], ["コースが非表示の", false]] as const) {
      it(`${name}とき、ホームの旅チャレンジは null であることを確認する`, async () => {
        const body = await home((fixture) => {
          assert.ok(fixture.challenge);
          if (missing) fixture.challenge = null;
          else fixture.challenge.displayed = false;
        });
        assert.equal(body.travel_challenge, null);
      });
    }

    it("チェックポイントが逆順で登録されているとき、最も近い未到達のチェックポイントを返すことを確認する", async () => {
      const body = await home((fixture) => {
        assert.ok(fixture.challenge);
        fixture.challenge.checkpoints.reverse();
        fixture.me.listWalkSessions = [walk("2026-12-30", 60000)];
      });
      assert.deepEqual(body.travel_challenge?.next_checkpoint, { name: "千葉", remaining_km: 80 });
    });

    it("チェックポイントが 0 件のとき、累計距離を返し次のチェックポイントは null であることを確認する", async () => {
      const body = await home((fixture) => {
        assert.ok(fixture.challenge);
        fixture.challenge.checkpoints = [];
        fixture.me.listWalkSessions = [walk("2026-12-30", 1000)];
      });
      assert.equal(body.travel_challenge?.me_total_distance_km, 1);
      assert.equal(body.travel_challenge?.next_checkpoint, null);
    });
  });

  describe("パートナー未連携時のホーム", () => {
    for (const period of ["week", "month", "start"]) {
      it(`パートナーが未連携で ${period} を指定したとき、自分の記録だけを返しパートナー分は null であることを確認する`, async () => {
        const response = await request((fixture) => {
          fixture.paired = false;
          fixture.me.user.pairId = null;
          fixture.me.listWeightLogs = [weight("2026-12-29", 24), weight("2026-12-30", 23.5)];
          fixture.me.listWalkSessions = [walk("2026-12-30", 2000)];
          fixture.partner.listWeightLogs = [weight("2026-11-01", 22)];
          fixture.partner.listWalkSessions = [walk("2026-12-30", 9000)];
        }, { period });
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
        if (period === "start") assert.equal(body.period_start_date, "2026-12-29");
        assert.deepEqual([...new Set(response.listReadUserIds)], ["usr_me"]);
      });

      it(`パートナーが未連携で記録も 0 件のとき、${period} は自分の体重変化 null・距離 0km を返すことを確認する`, async () => {
        const body = await home((fixture) => {
          fixture.paired = false;
          fixture.me.user.pairId = null;
        }, { period });
        assert.equal(body.me.weight_change_kg, null);
        assert.equal(body.me.distance_km, 0);
        assert.equal(body.partner, null);
        assert.deepEqual(body.lead, {});
      });
    }

    it("パートナーと連携済みでパートナーの記録が 0 件のとき、パートナーは null ではなく距離 0km で返ることを確認する", async () => {
      const body = await home();
      assert.ok(body.partner);
      assert.equal(body.partner.weight_change_kg, null);
      assert.equal(body.partner.distance_km, 0);
      assert.equal(body.travel_challenge?.partner_total_distance_km, 0);
      assert.deepEqual(body.lead, { distance: { leader: "tie", diff_km: 0 } });
      assert.ok(body.distance_series.every((point) => point.partner_distance_km === 0));
    });
  });

  describe("ホームのプロフィール表示", () => {
    const listProfiles: [Gender, ColorCode][] = [
      ["female", "#C25934"],
      ["male", "#3A668C"],
      ["other", "#3D6E5E"],
      ["female", "#B85572"],
      ["male", "#C3882E"],
      ["other", "#6B5A8E"],
    ];
    for (const [gender, color] of listProfiles) {
      it(`性別が ${gender} でイメージカラーが ${color} のとき、ふたりのホームに選んだ色をそのまま返すことを確認する`, async () => {
        const body = await home((fixture) => {
          for (const person of [fixture.me, fixture.partner]) {
            person.user.gender = gender;
            person.user.colorCode = color;
          }
        });
        for (const member of [body.me, body.partner]) {
          assert.ok(member);
          assert.equal(member.gender, gender);
          assert.equal(member.color_code, color);
        }
        assert.equal(body.me.name, "あなた");
        assert.equal(body.partner?.name, "パートナー");
      });
    }

    it("名前・性別・イメージカラーが未登録のとき、これらの項目を省いて返すことを確認する", async () => {
      const body = await home((fixture) => {
        for (const person of [fixture.me, fixture.partner]) {
          delete person.user.name;
          delete person.user.gender;
          delete person.user.colorCode;
        }
      });
      assert.deepEqual(body.me, { user_id: "usr_me", body_stage: 5, weight_change_kg: null, distance_km: 0 });
      assert.deepEqual(body.partner, { user_id: "usr_partner", body_stage: 5, weight_change_kg: null, distance_km: 0 });
    });
  });

  // 公開を許可する項目。これ以外の項目が入れ子にあっても不合格にする
  const setAllowedKeys = new Set([
    "period", "period_start_date", "period_end_date", "me", "partner", "lead",
    "weight_series", "distance_series", "travel_challenge",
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
    for (const period of ["week", "month", "start"]) {
      for (const paired of [true, false]) {
        for (const recorded of [true, false]) {
          it(`${period} でパートナーが${paired ? "連携済み" : "未連携"}、体重記録が${recorded ? "あり" : "なし"}のとき、体重・目標体重・身長・BMI を返さないことを確認する`, async () => {
            const body = await home((fixture) => {
              fixture.paired = paired;
              if (!paired) fixture.me.user.pairId = null;
              for (const person of [fixture.me, fixture.partner]) {
                person.user.heightCm = 164.9;
                person.user.targetWeightKg = 63.7;
                Object.assign(person.user, { weightKg: 71.3, weight_kg: 71.3, bmi: 26.2 });
                if (recorded) {
                  person.listWeightLogs = [weight("2026-12-28", 71.3), weight("2026-12-30", 71.3)];
                }
                person.listWalkSessions = [walk("2026-12-30", 1000)];
                if (recorded) Object.assign(person.listWeightLogs[0]!, { bmi: 26.2 });
              }
              if (fixture.challenge) Object.assign(fixture.challenge, { weight_kg: 71.3 });
            }, { period });
            checkPublicFields(body);
          });
        }
      }
    }

    it("ホームのレスポンスに生体重や BMI を追加したとき、型エラーになることを確認する", () => {
      type Member = HomeSummaryResponse["me"];
      const member: Member = { user_id: "usr_me", body_stage: 5, weight_change_kg: null, distance_km: 0 };
      // @ts-expect-error 生体重は返せない
      const withWeight: Member = { ...member, weight_kg: 70 };
      // @ts-expect-error BMI は返せない
      const withBmi: HomeSummaryResponse["weight_series"][number] = { date: "2026-12-30", bmi: 22 };
      assert.ok(withWeight && withBmi);
    });
  });
});
