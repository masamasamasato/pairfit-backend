import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { handler } from "../src/handlers/homeSummary";
import { type GetHomeSummaryControllerInput, type HomeSummaryResponse } from "../src/controllers/models";
import { initialData, request, walk, weight, home } from "./helpers/home";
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
        const res = await request(undefined, { event });
        assert.equal(res.status, 401);
        assert.equal(res.contentType, "application/json");
        assert.deepEqual(res.body, {
          code: "UNAUTHORIZED",
          message: "認証情報がありません。再度ログインしてください。",
        });
        assert.deepEqual(res.listReadUserIds, []);
      });
    }

    for (const [user, partner] of [["usr_me", "usr_partner"], ["usr_partner", "usr_me"]] as const) {
      it(`${user} の利用者としてログインしたとき、本人とパートナーのデータを返すことを確認する`, async () => {
        const res = await request((d) => {
          const other = initialData().me;
          other.user = { ...other.user, userId: "usr_other", pairId: "pair_02" };
          other.listWalkSessions = [walk("2026-12-30", 99000)];
          other.listWeightLogs = [weight("2026-11-01", 20)];
          d.listOtherPeople = [other];
        }, { user });
        assert.equal(res.status, 200);
        assert.equal(res.body.me.user_id, user);
        assert.equal(res.body.partner?.user_id, partner);
        assert.deepEqual(new Set(res.listReadUserIds), new Set([user, partner, "pair_01"]));
      });
    }

    it("クエリで別のユーザー ID を指定したとき、JWT のユーザーのデータを返すことを確認する", async () => {
      const res = await request(undefined, {
        event: {
          requestContext: { authorizer: { jwt: { claims: { sub: "usr_me" } } } },
          queryStringParameters: { user_id: "usr_partner", sub: "usr_partner" },
        },
      });
      assert.equal(res.status, 200);
      assert.equal(res.body.me.user_id, "usr_me");
    });

    // 仕様確認中：OpenAPI のホーム集計に 404 の定義がない
    for (const mode of ["プロフィールを削除されたユーザー", "未登録のユーザー"] as const) {
      it(`${mode}がログインしたとき、404 PROFILE_NOT_FOUND を返すことを確認する`, async () => {
        const res = await request((d) => { d.registered = mode !== "プロフィールを削除されたユーザー"; }, {
          user: mode === "未登録のユーザー" ? "usr_unknown" : "usr_me",
        });
        assert.equal(res.status, 404);
        assert.deepEqual(res.body, {
          code: "PROFILE_NOT_FOUND",
          message: "プロフィールがまだ登録されていません。",
        });
      });
    }

    it("Lambda の入口で認証情報がないとき、401 を返すことを確認する", async () => {
      const res = await handler({ requestContext: {} } as unknown as GetHomeSummaryControllerInput);
      assert.equal(res.statusCode, 401);
      assert.deepEqual(JSON.parse(res.body), {
        code: "UNAUTHORIZED",
        message: "認証情報がありません。再度ログインしてください。",
      });
    });

    // 仕様確認中：開発用のメモリ保存では、認証済みなら未登録のユーザーにもサンプルデータを返す
    it("開発用データの Lambda で任意のユーザー ID がログインしたとき、サンプルのホームを返すことを確認する", async () => {
      const res = await handler({
        requestContext: { authorizer: { jwt: { claims: { sub: "usr_unknown" } } } },
      } as unknown as GetHomeSummaryControllerInput);
      assert.equal(res.statusCode, 200);
      assert.equal(JSON.parse(res.body).me.user_id, "usr_unknown");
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
        const listDates = Array.from({ length: days }, (_, i) => new Date(Date.parse(start) + i * 86_400_000).toISOString().slice(0, 10));
        assert.deepEqual(body.weight_series.map((p) => p.date), listDates);
        assert.deepEqual(body.distance_series.map((p) => p.date), listDates);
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
    for (const [name, me, partner, expected] of listStartCases) {
      it(`${name}とき、start は ${expected} から今日までの期間であることを確認する`, async () => {
        const body = await home((d) => {
          if (me) d.me.listWeightLogs = [weight(me, 24)];
          if (partner) d.partner.listWeightLogs = [weight(partner, 22)];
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
        const res = await request(undefined, { period });
        assert.equal(res.status, 400);
        assert.equal(res.contentType, "application/json");
        assert.deepEqual(res.body, {
          code: "INVALID_PERIOD",
          message: "period は week、month、start のいずれかを指定してください。",
        });
        assert.deepEqual(res.listReadUserIds, []);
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
      for (const [name, kind, expected] of listBoundaryOffsets) {
        it(`${period} で散歩が${name}のとき、期間内の距離は ${expected}km であることを確認する`, async () => {
          const time = kind === -1 ? new Date(Date.parse(start) - 1).toISOString()
            : kind === 0 ? start
            : kind === 1 ? end
            : new Date(Date.parse(end) + 1).toISOString();
          const body = await home((d) => {
            d.me.listWeightLogs = [weight("2026-11-01", 24)];
            d.me.listWalkSessions = [walk(time, 1000)];
            d.partner.listWalkSessions = [walk(time, 1000)];
          }, { period });
          assert.equal(body.me.distance_km, expected);
          assert.equal(body.partner?.distance_km, expected);
          assert.equal(body.distance_series.at(-1)?.me_distance_km, expected);
          assert.equal(body.distance_series.at(-1)?.partner_distance_km, expected);
        });
      }
    }
  });

  // 暫定仕様：身長 100cm では体重の数値と BMI が一致する
  describe("体型ステージ", () => {
    const listBmiBoundaries = [18.5, 20, 21.5, 23, 25, 27.5, 30, 32.5, 35];
    const listCases: [number, number][] = [[0.1, 1], [100, 10]];
    listBmiBoundaries.forEach((bound, i) => {
      listCases.push(
        [Math.round((bound - 0.01) * 100) / 100, i + 1],
        [bound, i + 2],
        [Math.round((bound + 0.01) * 100) / 100, i + 2],
      );
    });
    for (const [bmi, expected] of listCases) {
      it(`BMI ${bmi} のとき、体型ステージ ${expected} であることを確認する`, () => {
        assert.equal(calculateBodyStage({ currentWeightKg: bmi, heightCm: 100, targetWeightKg: null }), expected);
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
    for (const [name, listWeightLogs, target, expected] of listBodyStageCases) {
      it(`${name}、ホームには自分とパートナーそれぞれの体型ステージ ${expected} を返すことを確認する`, async () => {
        const body = await home((d) => {
          for (const p of [d.me, d.partner]) {
            p.user.heightCm = 200;
            p.user.targetWeightKg = target;
            p.listWeightLogs = listWeightLogs.map(([date, kg]) => weight(date, kg));
          }
        });
        assert.equal(body.me.body_stage, expected);
        assert.equal(body.partner?.body_stage, expected);
      });
    }
  });

  type Log = [string, number];

  describe("体重変化", () => {
    const listCases: [string, Log[], number | null][] = [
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
    for (const [name, listWeightLogs, expected] of listCases) {
      it(`${name}とき、ふたりそれぞれの体重変化は ${expected === null ? "null" : `${expected}kg`} であることを確認する`, async () => {
        const body = await home((d) => {
          d.me.listWeightLogs = listWeightLogs.map(([date, kg]) => weight(date, kg));
          d.partner.listWeightLogs = listWeightLogs.map(([date, kg]) => weight(date, kg + 10));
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
        const body = await home((d) => {
          d.me.listWeightLogs = [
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
    const listCases: [string, number[], number][] = [
      ["散歩記録が 0 件の", [], 0],
      ["散歩距離が 0m の", [0], 0],
      ["散歩距離が 49m の", [49], 0],
      ["散歩距離が 50m の", [50], 0.1],
      ["散歩距離が 100m の", [100], 0.1],
      ["同じ日に複数回散歩した", [400, 600], 1],
      ["40m の散歩を 3 回した", [40, 40, 40], 0.1],
    ];
    for (const [name, listDistances, expected] of listCases) {
      it(`${name}とき、期間内の距離は ${expected}km であることを確認する`, async () => {
        const body = await home((d) => {
          d.me.listWalkSessions = listDistances.map((m) => walk("2026-12-29", m));
          d.partner.listWalkSessions = listDistances.map((m) => walk("2026-12-29", m));
        });
        assert.equal(body.me.distance_km, expected);
        assert.equal(body.partner?.distance_km, expected);
      });
    }

    it("リクエストで手動の距離を送ったとき、その値は加算されず実測の散歩距離だけであることを確認する", async () => {
      const body = await home((d) => {
        d.me.listWalkSessions = [walk("2026-12-29", 1200)];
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
    type Expected = { leader: "me" | "partner" | "tie"; diff_kg: number } | undefined;
    const listWeightLeadCases: [number | null, number | null, Expected][] = [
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
    const label = (v: number | null, unit: string) => v === null ? "記録なし" : `${v}${unit}`;
    const result = (leader: string | undefined, diff?: number, unit?: string) =>
      leader === undefined ? "リード差を返さない"
        : leader === "tie" ? "同点である"
        : `${leader === "me" ? "自分" : "パートナー"}が ${diff}${unit} のリードである`;

    for (const [me, partner, expected] of listWeightLeadCases) {
      it(`自分の体重変化が${label(me, "kg")}、パートナーが${label(partner, "kg")}のとき、${result(expected?.leader, expected?.diff_kg, "kg")}ことを確認する`, async () => {
        const body = await home((d) => {
          if (me !== null) d.me.listWeightLogs = [weight("2026-12-27", 24), weight("2026-12-30", 24 + me)];
          if (partner !== null) d.partner.listWeightLogs = [weight("2026-12-27", 30), weight("2026-12-30", 30 + partner)];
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
    for (const [me, partner, expected] of listDistanceLeadCases) {
      it(`自分の散歩距離が${label(me, "m")}、パートナーが${label(partner, "m")}のとき、${result(expected.leader, expected.diff_km, "km")}ことを確認する`, async () => {
        const body = await home((d) => {
          if (me !== null) d.me.listWalkSessions = [walk("2026-12-30", me)];
          if (partner !== null) d.partner.listWalkSessions = [walk("2026-12-30", partner)];
        });
        assert.deepEqual(body.lead.distance, expected);
      });
    }
  });

  describe("ホームの推移グラフ", () => {
    const listCases: [string, [string, number][], (number | null)[]][] = [
      ["体重記録が 0 件の", [], [null, null, null]],
      ["開始日より前にだけ記録がある", [["2026-12-27", 24]], [0, 0, 0]],
      ["開始日に初めて記録した", [["2026-12-28", 24]], [0, 0, 0]],
      ["期間の途中に初めて記録した", [["2026-12-29", 24], ["2026-12-30", 23.8]], [null, 0, -0.2]],
      ["終了日に初めて記録した", [["2026-12-30", 24]], [null, null, 0]],
      ["期間前の記録があり途中の日は記録がない", [["2026-12-27", 24], ["2026-12-29", 23.7]], [0, -0.3, -0.3]],
      ["体重が増えた", [["2026-12-27", 24], ["2026-12-28", 24.1], ["2026-12-30", 24.3]], [0.1, 0.1, 0.3]],
      ["終了日より後にだけ記録がある", [["2026-12-31", 24]], [null, null, null]],
    ];
    for (const [name, listWeightLogs, listExpected] of listCases) {
      it(`${name}とき、体重グラフは開始時点からの差分であることを確認する`, async () => {
        const body = await home((d) => {
          d.me.listWeightLogs = listWeightLogs.map(([date, kg]) => weight(date, kg));
          d.partner.listWeightLogs = [weight("2026-12-28", 30), weight("2026-12-30", 29.5)];
        });
        assert.deepEqual(body.weight_series, listExpected.map((value, i) => ({
          date: `2026-12-${28 + i}`,
          me_change_kg: value,
          partner_change_kg: i === 2 ? -0.5 : 0,
        })));
      });
    }

    const listDistances: [string, [string, number][], number[]][] = [
      ["散歩記録が 0 件の", [], [0, 0, 0]],
      ["開始日に散歩した", [["2026-12-28", 1000]], [1, 1, 1]],
      ["終了日に散歩した", [["2026-12-30", 1000]], [0, 0, 1]],
      ["複数日に複数回散歩した", [["2026-12-30", 500], ["2026-12-28", 1000], ["2026-12-28", 500]], [1.5, 1.5, 2]],
      ["期間の前後にだけ散歩した", [["2026-12-27", 1000], ["2026-12-31", 1000]], [0, 0, 0]],
    ];
    for (const [name, listWalkSessions, listExpected] of listDistances) {
      it(`${name}とき、距離グラフは期間開始からの累計距離であることを確認する`, async () => {
        const body = await home((d) => {
          d.me.listWalkSessions = listWalkSessions.map(([date, m]) => walk(date, m));
          d.partner.listWalkSessions = [walk("2026-12-29", 2000)];
        });
        assert.deepEqual(body.distance_series, listExpected.map((value, i) => ({
          date: `2026-12-${28 + i}`,
          me_distance_km: value,
          partner_distance_km: i === 0 ? 0 : 2,
        })));
      });
    }
  });

  describe("旅チャレンジ進捗", () => {
    const listCases: [number, number, { name: string; remaining_km: number } | null][] = [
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
    for (const [meters, km, next] of listCases) {
      it(`自分の累計距離が ${km}km のとき、次のチェックポイントは${next ? `${next.name}（残り ${next.remaining_km}km）` : "なし"}であることを確認する`, async () => {
        const body = await home((d) => { d.me.listWalkSessions = [walk("2026-12-01", meters)]; });
        assert.equal(body.travel_challenge?.me_total_distance_km, km);
        assert.deepEqual(body.travel_challenge?.next_checkpoint, next);
      });
    }

    for (const period of ["week", "month", "start"]) {
      it(`${period} を指定したとき、旅チャレンジは期間を問わず全散歩の累計距離であることを確認する`, async () => {
        const body = await home((d) => {
          d.me.listWeightLogs = [weight("2026-12-29", 24)];
          d.me.listWalkSessions = [walk("2026-10-01", 10000), walk("2026-12-01", 20000), walk("2026-12-30", 5000)];
          d.partner.listWalkSessions = [walk("2026-10-01", 60000), walk("2026-12-30", 10000)];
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
    for (const [me, partner, meKm, partnerKm, diff] of listDifferences) {
      it(`自分の記録が ${me === null ? "なし" : meKm + "km"}、パートナーの記録が ${partner === null ? "なし" : partnerKm + "km"}のとき、旅チャレンジの距離差は ${diff}km であることを確認する`, async () => {
        const body = await home((d) => {
          if (me !== null) d.me.listWalkSessions = [walk("2026-12-30", me)];
          if (partner !== null) d.partner.listWalkSessions = [walk("2026-12-30", partner)];
        });
        assert.equal(body.travel_challenge?.me_total_distance_km, meKm);
        assert.equal(body.travel_challenge?.partner_total_distance_km, partnerKm);
        assert.equal(body.travel_challenge?.distance_diff_km, diff);
      });
    }

    const listCourses = [
      ["kanto", "関東一周"],
      ["japan", "日本一周"],
      ["world", "世界一周"],
    ] as const;
    for (const [id, name] of listCourses) {
      it(`${name}を表示中にしたとき、ホームにはそのコースを返すことを確認する`, async () => {
        const body = await home((d) => {
          assert.ok(d.challenge);
          d.challenge.courseId = id;
          d.challenge.courseName = name;
        });
        assert.equal(body.travel_challenge?.course_id, id);
        assert.equal(body.travel_challenge?.course_name, name);
        assert.equal(body.travel_challenge?.displayed, true);
      });
    }

    for (const [name, missing] of [["旅チャレンジがない", true], ["コースが非表示の", false]] as const) {
      it(`${name}とき、ホームの旅チャレンジは null であることを確認する`, async () => {
        const body = await home((d) => {
          assert.ok(d.challenge);
          if (missing) d.challenge = null;
          else d.challenge.displayed = false;
        });
        assert.equal(body.travel_challenge, null);
      });
    }

    it("チェックポイントが逆順で登録されているとき、最も近い未到達のチェックポイントを返すことを確認する", async () => {
      const body = await home((d) => {
        assert.ok(d.challenge);
        d.challenge.checkpoints.reverse();
        d.me.listWalkSessions = [walk("2026-12-30", 60000)];
      });
      assert.deepEqual(body.travel_challenge?.next_checkpoint, { name: "千葉", remaining_km: 80 });
    });

    it("チェックポイントが 0 件のとき、累計距離を返し次のチェックポイントは null であることを確認する", async () => {
      const body = await home((d) => {
        assert.ok(d.challenge);
        d.challenge.checkpoints = [];
        d.me.listWalkSessions = [walk("2026-12-30", 1000)];
      });
      assert.equal(body.travel_challenge?.me_total_distance_km, 1);
      assert.equal(body.travel_challenge?.next_checkpoint, null);
    });
  });

  describe("パートナー未連携時のホーム", () => {
    for (const period of ["week", "month", "start"]) {
      it(`パートナーが未連携で ${period} を指定したとき、自分の記録だけを返しパートナー分は null であることを確認する`, async () => {
        const res = await request((d) => {
          d.paired = false;
          d.me.user.pairId = null;
          d.me.listWeightLogs = [weight("2026-12-29", 24), weight("2026-12-30", 23.5)];
          d.me.listWalkSessions = [walk("2026-12-30", 2000)];
          d.partner.listWeightLogs = [weight("2026-11-01", 22)];
          d.partner.listWalkSessions = [walk("2026-12-30", 9000)];
        }, { period });
        assert.equal(res.status, 200);
        const body = res.body;
        assert.equal(body.partner, null);
        assert.equal(body.me.weight_change_kg, -0.5);
        assert.equal(body.me.distance_km, 2);
        assert.deepEqual(body.lead, {});
        assert.equal(body.travel_challenge, null);
        assert.ok(body.weight_series.length > 0);
        assert.ok(body.weight_series.every((p) => p.partner_change_kg === null));
        assert.ok(body.distance_series.every((p) => p.partner_distance_km === null));
        if (period === "start") assert.equal(body.period_start_date, "2026-12-29");
        assert.deepEqual([...new Set(res.listReadUserIds)], ["usr_me"]);
      });

      it(`パートナーが未連携で記録も 0 件のとき、${period} は自分の体重変化 null・距離 0km を返すことを確認する`, async () => {
        const body = await home((d) => {
          d.paired = false;
          d.me.user.pairId = null;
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
      assert.ok(body.distance_series.every((p) => p.partner_distance_km === 0));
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
        const body = await home((d) => {
          for (const p of [d.me, d.partner]) {
            p.user.gender = gender;
            p.user.colorCode = color;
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
      const body = await home((d) => {
        for (const p of [d.me, d.partner]) {
          delete p.user.name;
          delete p.user.gender;
          delete p.user.colorCode;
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

  function inspect(value: unknown): void {
    if (Array.isArray(value)) {
      value.forEach(inspect);
    } else if (value !== null && typeof value === "object") {
      for (const [key, child] of Object.entries(value)) {
        assert.ok(setAllowedKeys.has(key), `公開しない項目が含まれている: ${key}`);
        inspect(child);
      }
    } else if (typeof value === "number") {
      for (const secret of [71.3, 63.7, 164.9]) {
        assert.notEqual(value, secret);
      }
    }
  }

  describe("生体重と BMI を返さない", () => {
    for (const period of ["week", "month", "start"]) {
      for (const paired of [true, false]) {
        for (const recorded of [true, false]) {
          it(`${period} でパートナーが${paired ? "連携済み" : "未連携"}、体重記録が${recorded ? "あり" : "なし"}のとき、体重・目標体重・身長・BMI を返さないことを確認する`, async () => {
            const body = await home((d) => {
              d.paired = paired;
              if (!paired) d.me.user.pairId = null;
              for (const p of [d.me, d.partner]) {
                p.user.heightCm = 164.9;
                p.user.targetWeightKg = 63.7;
                Object.assign(p.user, { weightKg: 71.3, weight_kg: 71.3, bmi: 26.2 });
                if (recorded) {
                  p.listWeightLogs = [weight("2026-12-28", 71.3), weight("2026-12-30", 71.3)];
                }
                p.listWalkSessions = [walk("2026-12-30", 1000)];
                if (recorded) Object.assign(p.listWeightLogs[0]!, { bmi: 26.2 });
              }
              if (d.challenge) Object.assign(d.challenge, { weight_kg: 71.3 });
            }, { period });
            inspect(body);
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
