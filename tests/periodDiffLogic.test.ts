import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  buildDistanceSeries,
  buildWeightSeries,
  distanceInPeriodKm,
  distanceLead,
  resolvePeriodRange,
  weightChangeInPeriod,
  weightLead,
} from "../src/services/home/logic/periodDiffLogic";

// 2026-12-28 は月曜日
const TODAY = "2026-12-28";

describe("periodDiffLogic", () => {
  it("week は今日を含む週の月曜日から今日まで", () => {
    assert.deepEqual(resolvePeriodRange("week", TODAY, []), {
      startDate: "2026-12-28",
      endDate: TODAY,
    });
    assert.deepEqual(resolvePeriodRange("week", "2026-12-30", []), {
      startDate: "2026-12-28",
      endDate: "2026-12-30",
    });
    // 日曜は同じ週の月曜日から
    assert.deepEqual(resolvePeriodRange("week", "2027-01-03", []), {
      startDate: "2026-12-28",
      endDate: "2027-01-03",
    });
  });

  it("month は今月の1日から、start は最初の記録日から", () => {
    assert.deepEqual(resolvePeriodRange("month", TODAY, []), {
      startDate: "2026-12-01",
      endDate: TODAY,
    });
    assert.deepEqual(resolvePeriodRange("start", TODAY, ["2026-11-10", "2026-10-01", null]), {
      startDate: "2026-10-01",
      endDate: TODAY,
    });
  });

  it("体重変化は期間開始時点からの差分で、減少はマイナス", () => {
    const logs = [
      { recordedDate: "2026-12-27", weightKg: 68.0 },
      { recordedDate: "2026-12-29", weightKg: 67.6 },
      { recordedDate: "2026-12-30", weightKg: 67.4 },
    ];
    const change = weightChangeInPeriod(logs, { startDate: "2026-12-28", endDate: "2026-12-30" });
    assert.equal(change, -0.6);
  });

  it("期間内に体重記録がなければ null", () => {
    const logs = [{ recordedDate: "2026-12-01", weightKg: 68 }];
    assert.equal(
      weightChangeInPeriod(logs, { startDate: "2026-12-28", endDate: "2026-12-30" }),
      null,
    );
  });

  it("距離は期間内の実測散歩の合計（km）", () => {
    const walks = [
      { startedAt: "2026-12-27T09:00:00+09:00", distanceM: 5000 },
      { startedAt: "2026-12-28T09:00:00+09:00", distanceM: 1800 },
      { startedAt: "2026-12-29T09:00:00+09:00", distanceM: 2400 },
    ];
    assert.equal(distanceInPeriodKm(walks, { startDate: "2026-12-28", endDate: "2026-12-30" }), 4.2);
  });

  it("リードは、体重はより減った方、距離はより歩いた方", () => {
    assert.deepEqual(weightLead(-0.6, -0.4), { leader: "me", diff_kg: 0.2 });
    assert.deepEqual(weightLead(-0.2, -0.5), { leader: "partner", diff_kg: 0.3 });
    assert.deepEqual(weightLead(-0.3, -0.3), { leader: "tie", diff_kg: 0 });
    assert.equal(weightLead(null, -0.3), null);
    assert.deepEqual(distanceLead(12.4, 9.8), { leader: "me", diff_km: 2.6 });
    assert.equal(distanceLead(1, null), null);
  });

  it("系列は期間の各日を持ち、パートナー未連携ならパートナー分は null", () => {
    const range = { startDate: "2026-12-28", endDate: "2026-12-30" };
    const weights = buildWeightSeries(
      [
        { recordedDate: "2026-12-27", weightKg: 68 },
        { recordedDate: "2026-12-29", weightKg: 67.5 },
      ],
      null,
      range,
    );
    assert.deepEqual(
      weights.map((p) => p.date),
      ["2026-12-28", "2026-12-29", "2026-12-30"],
    );
    assert.equal(weights[1]?.me_change_kg, -0.5);
    assert.equal(weights[2]?.me_change_kg, -0.5);
    assert.ok(weights.every((p) => p.partner_change_kg === null));

    const distances = buildDistanceSeries(
      [{ startedAt: "2026-12-29T09:00:00+09:00", distanceM: 2000 }],
      null,
      range,
    );
    assert.deepEqual(
      distances.map((p) => p.me_distance_km),
      [0, 2, 2],
    );
    assert.ok(distances.every((p) => p.partner_distance_km === null));
  });
});
