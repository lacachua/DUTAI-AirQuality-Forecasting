import test from "node:test";
import assert from "node:assert/strict";
import {
  addHoursUtc,
  buildUtcTimestamp,
  normalizeForecastResponse,
  splitSeriesSegments,
  validateForecastFilters,
} from "./forecastUtils.js";

test("buildUtcTimestamp creates ISO UTC string on 3h grid", () => {
  assert.equal(buildUtcTimestamp("2026-01-15", 9), "2026-01-15T09:00:00Z");
  assert.equal(buildUtcTimestamp("2026-01-15", 0), "2026-01-15T00:00:00Z");
});

test("addHoursUtc shifts timestamp accurately across day boundary", () => {
  assert.equal(addHoursUtc("2026-01-31T21:00:00Z", 24), "2026-02-01T21:00:00Z");
  assert.equal(addHoursUtc("invalid", 24), null);
});

test("validateForecastFilters validates test set date bounds and 3h steps", () => {
  const ok = validateForecastFilters({ locationId: "L01", date: "2026-05-10", hourUtc: 12 });
  assert.equal(ok.valid, true);

  const badDate = validateForecastFilters({ locationId: "L01", date: "2024-01-01", hourUtc: 12 });
  assert.equal(badDate.valid, false);
  assert.ok(badDate.errors.date);

  const badHour = validateForecastFilters({ locationId: "L01", date: "2026-05-10", hourUtc: 5 });
  assert.equal(badHour.valid, false);
  assert.ok(badHour.errors.hourUtc);
});

test("splitSeriesSegments breaks lines cleanly around missing values", () => {
  const segs = splitSeriesSegments([
    { x: 0, value: 12 },
    { x: 1, value: 18 },
    { x: 2, value: null },
    { x: 3, value: 25 },
    { x: 4, value: undefined },
    { x: 5, value: 30 },
  ]);
  assert.equal(segs.length, 3);
  assert.equal(segs[0].length, 2);
  assert.equal(segs[1].length, 1);
  assert.equal(segs[2].length, 1);
});

test("normalizeForecastResponse maps backend contract with top_features", () => {
  const out = normalizeForecastResponse({
    location_id: "L02",
    input_time: "2026-06-15T06:00:00Z",
    target_time: "2026-06-16T06:00:00Z",
    prediction: 22.4,
    reference_cams: 20.1,
    current_pm25: 19.0,
    model_version: "XGBoost-F2",
    top_features: [
      { feature: "pm2_5", contribution: 2.3 },
      { feature: "wind_speed_10m", contribution: -0.9 },
    ],
  });
  assert.equal(out.prediction, 22.4);
  assert.equal(out.referenceCams, 20.1);
  assert.equal(out.topFeatures.length, 2);
  assert.equal(Number(out.errorVsCams.toFixed(1)), 2.3);
  assert.equal(Number(out.delta24h.toFixed(1)), 3.4);
});
