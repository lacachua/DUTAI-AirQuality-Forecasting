import test from "node:test";
import assert from "node:assert/strict";
import {
  computePooledSummary,
  findCityExtremes,
  findMonthlyExtremes,
  getSkewPercent,
  sortCityRows,
} from "./statisticsUtils.js";

test("computePooledSummary computes weighted mean and pooled variance accurately", () => {
  const res = computePooledSummary(
    [
      { location_id: "L01", count: 100, min: 1, median: 10, mean: 10, max: 30, std: 4 },
      { location_id: "L02", count: 100, min: 2, median: 20, mean: 20, max: 50, std: 4 },
    ],
    100
  );
  assert.equal(res.count, 200);
  assert.equal(res.min, 1);
  assert.equal(res.max, 50);
  assert.equal(res.mean, 15);
  assert.equal(res.median, 15);
  // pooled var = ((16 + 25) + (16 + 25)) / 2 = 41 => std = sqrt(41) ~= 6.40
  assert.equal(res.std, 6.4);
});

test("sortCityRows orders numeric columns and puts nulls at end", () => {
  const rows = [
    { location_id: "L03", mean: 9.57 },
    { location_id: "L01", mean: 45.79 },
    { location_id: "L02", mean: null },
    { location_id: "L04", mean: 22.41 },
  ];
  const desc = sortCityRows(rows, "mean", "desc");
  assert.deepEqual(
    desc.map((r) => r.location_id),
    ["L01", "L04", "L03", "L02"]
  );
  const asc = sortCityRows(rows, "mean", "asc");
  assert.deepEqual(
    asc.map((r) => r.location_id),
    ["L03", "L04", "L01", "L02"]
  );
});

test("findCityExtremes returns highest and lowest valid cities", () => {
  const { highest, lowest } = findCityExtremes([
    { location_id: "L01", mean: 45.79 },
    { location_id: "L03", mean: 9.57 },
    { location_id: "L04", mean: 22.41 },
  ]);
  assert.equal(highest.location_id, "L01");
  assert.equal(lowest.location_id, "L03");
});

test("findMonthlyExtremes handles single city and ALL scope", () => {
  const monthly = [
    { month: 1, values: { L01: 60, L02: 20, L03: 10, L04: 30, L05: 8 } },
    { month: 7, values: { L01: 25, L02: 15, L03: 7, L04: 18, L05: 14 } },
  ];
  const hanoi = findMonthlyExtremes(monthly, "L01");
  assert.equal(hanoi.peak.month, 1);
  assert.equal(hanoi.trough.month, 7);

  const sydney = findMonthlyExtremes(monthly, "L05");
  assert.equal(sydney.peak.month, 7);
  assert.equal(sydney.trough.month, 1);
});

test("getSkewPercent handles right-skew and invalid median safely", () => {
  assert.equal(getSkewPercent(45.79, 38.4), 19);
  assert.equal(getSkewPercent(0.66, 0), null);
});
