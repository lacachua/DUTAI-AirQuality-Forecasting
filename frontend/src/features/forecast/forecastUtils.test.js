import assert from "node:assert/strict";
import test from "node:test";

import {
  HISTORY_PAGE_LIMIT,
  HISTORY_WINDOW_DAYS,
  addHoursUtc,
  buildHistorySegments,
  buildRecentHistoryWindow,
  buildUtcTimestamp,
  fetchLatestHistoryWindow,
  findRecordAtTimestamp,
  formatInTimezoneDisplay,
  formatLocalMockWindow,
  formatLocationShort,
  formatSignedDiff,
  getLocalDateAndTimeParts,
  getLocalGridOptionsForDate,
  isOnThreeHourUtcGrid,
  isValidUtcDateString,
  normalizeHistoryRecords,
  validateForecastFilters,
} from "./forecastUtils.js";

test("all 5 cities map local date/time cleanly onto the 3-hour UTC grid", () => {
  const cases = [
    ["Asia/Ho_Chi_Minh", "2025-01-01", ["01:00", "04:00", "07:00", "10:00", "13:00", "16:00", "19:00", "22:00"], "2024-12-31T18:00:00Z"],
    ["Europe/London", "2025-01-01", ["00:00", "03:00", "06:00", "09:00", "12:00", "15:00", "18:00", "21:00"], "2025-01-01T00:00:00Z"],
    ["Europe/London", "2025-07-01", ["01:00", "04:00", "07:00", "10:00", "13:00", "16:00", "19:00", "22:00"], "2025-07-01T00:00:00Z"],
    ["Africa/Cairo", "2025-01-01", ["02:00", "05:00", "08:00", "11:00", "14:00", "17:00", "20:00", "23:00"], "2025-01-01T00:00:00Z"],
    ["Africa/Cairo", "2025-07-01", ["00:00", "03:00", "06:00", "09:00", "12:00", "15:00", "18:00", "21:00"], "2025-06-30T21:00:00Z"],
    ["Australia/Sydney", "2025-01-01", ["02:00", "05:00", "08:00", "11:00", "14:00", "17:00", "20:00", "23:00"], "2024-12-31T15:00:00Z"],
    ["Australia/Sydney", "2025-07-01", ["01:00", "04:00", "07:00", "10:00", "13:00", "16:00", "19:00", "22:00"], "2025-06-30T15:00:00Z"],
  ];

  for (const [tz, date, expectedTimes, expectedFirstUtc] of cases) {
    const options = getLocalGridOptionsForDate(date, tz);
    assert.deepEqual(options.map((o) => o.localTime), expectedTimes);
    assert.equal(options[0].utcIso, expectedFirstUtc);
    for (const opt of options) {
      assert.equal(isOnThreeHourUtcGrid(opt.utcIso), true);
      const roundTrip = getLocalDateAndTimeParts(opt.utcIso, tz);
      assert.equal(roundTrip.date, date);
      assert.equal(roundTrip.time, opt.localTime);
    }
  }
});

test("handles London DST spring-forward and fall-back transitions and +24h UTC", () => {
  const spring = getLocalGridOptionsForDate("2025-03-30", "Europe/London");
  assert.equal(spring[0].utcIso, "2025-03-30T00:00:00Z");
  assert.equal(spring[0].localTime, "00:00");
  assert.equal(spring[1].utcIso, "2025-03-30T03:00:00Z");
  assert.equal(spring[1].localTime, "04:00");
  assert.equal(
    formatInTimezoneDisplay(addHoursUtc(spring[0].utcIso, 24), "Europe/London"),
    "31/03/2025 01:00",
  );

  const fall = getLocalGridOptionsForDate("2025-10-26", "Europe/London");
  assert.equal(fall[0].utcIso, "2025-10-26T00:00:00Z");
  assert.equal(fall[0].localTime, "01:00");
  assert.equal(fall[1].utcIso, "2025-10-26T03:00:00Z");
  assert.equal(fall[1].localTime, "03:00");
  assert.equal(
    formatInTimezoneDisplay(addHoursUtc(fall[0].utcIso, 24), "Europe/London"),
    "27/10/2025 00:00",
  );
});

test("UTC +24h rollover across year boundary", () => {
  assert.equal(
    addHoursUtc("2024-12-31T21:00:00Z", 24),
    "2025-01-01T21:00:00Z",
  );
  assert.equal(
    buildUtcTimestamp("2025-01-01", "06:00"),
    "2025-01-01T06:00:00Z",
  );
});

test("date and filter validation reject invalid inputs", () => {
  assert.equal(isValidUtcDateString("2025-02-30"), false);
  assert.equal(isValidUtcDateString("2024-02-29"), true);
  assert.equal(isOnThreeHourUtcGrid("2025-01-01T04:00:00Z"), false);
  assert.equal(isOnThreeHourUtcGrid("2025-01-01T06:30:00Z"), false);
  const errs = validateForecastFilters(
    { locationId: "L99", date: "2025-02-30", hour: "04:00" },
    [{ location_id: "L01" }],
  );
  assert.equal(Object.keys(errs).length, 3);
});

test("normalizeHistoryRecords filters out future observations strictly after t", () => {
  const raw = [
    { timestamp_utc: "2025-01-01T09:00:00Z", pm2_5: 99 },
    { timestamp_utc: "2025-01-01T03:00:00Z", pm2_5: 21 },
    { timestamp_utc: "2025-01-01T00:00:00Z", pm2_5: 20 },
    { timestamp_utc: "2025-01-01T06:00:00Z", pm2_5: 22 },
    { timestamp_utc: "invalid", pm2_5: 10 },
  ];
  const normalized = normalizeHistoryRecords(raw, "2025-01-01T06:00:00Z");
  assert.deepEqual(
    normalized.map((r) => r.timestamp_utc),
    [
      "2025-01-01T00:00:00Z",
      "2025-01-01T03:00:00Z",
      "2025-01-01T06:00:00Z",
    ],
  );
});

test("buildHistorySegments splits line cleanly across missing 3-hour gaps", () => {
  const pts = [
    { ms: Date.parse("2025-01-01T00:00:00Z") },
    { ms: Date.parse("2025-01-01T03:00:00Z") },
    { ms: Date.parse("2025-01-01T09:00:00Z") },
    { ms: Date.parse("2025-01-01T12:00:00Z") },
  ];
  const segments = buildHistorySegments(pts, 3);
  assert.equal(segments.length, 2);
  assert.equal(segments[0].length, 2);
  assert.equal(segments[1].length, 2);
});

test("formatting helpers handle null values and matching timestamps", () => {
  assert.equal(formatSignedDiff(21.1, 19.7), "+1.40");
  assert.equal(formatSignedDiff(21.1, 21.1), "0.00");
  assert.equal(formatSignedDiff(18.0, 21.1), "-3.10");
  assert.equal(formatSignedDiff(21.1, null), null);
  assert.equal(formatLocationShort({ location_id: "L02", name: "DaNang" }), "Đà Nẵng");
  assert.equal(formatLocalMockWindow("Asia/Ho_Chi_Minh"), "01/01/2025, 07:00 – 13:00");
  assert.equal(
    findRecordAtTimestamp(
      [{ timestamp_utc: "2025-01-01T06:00:00Z", pm2_5: 21.1 }],
      "2025-01-01T06:00:00+00:00",
    )?.pm2_5,
    21.1,
  );
});

function makeHourlySeries(count, startIso = "2025-01-01T00:00:00Z", stepHours = 3) {
  const baseMs = Date.parse(startIso);
  return Array.from({ length: count }, (_, idx) => ({
    location_id: "L02",
    timestamp_utc: new Date(baseMs + idx * stepHours * 3600 * 1000)
      .toISOString()
      .replace(".000Z", "Z"),
    pm2_5: Number((10 + (idx % 30) * 0.5).toFixed(2)),
  }));
}

test("buildRecentHistoryWindow computes exact 7-day UTC window across boundaries", () => {
  assert.equal(HISTORY_WINDOW_DAYS, 7);
  assert.deepEqual(buildRecentHistoryWindow("2025-01-03T06:00:00Z"), {
    start: "2024-12-27T06:00:00Z",
    end: "2025-01-03T06:00:00Z",
  });
  assert.deepEqual(buildRecentHistoryWindow("2024-03-01T00:00:00Z"), {
    start: "2024-02-23T00:00:00Z",
    end: "2024-03-01T00:00:00Z",
  });
  assert.equal(buildRecentHistoryWindow("invalid-timestamp"), null);
});

test("fetchLatestHistoryWindow makes a single request when total <= 1000", async () => {
  const dataset = makeHourlySeries(57, "2025-01-01T00:00:00Z", 3);
  const referenceTimestampUtc = dataset[dataset.length - 1].timestamp_utc;
  const calls = [];

  const result = await fetchLatestHistoryWindow(
    async (params) => {
      calls.push(params);
      return {
        location_id: params.locationId,
        total: dataset.length,
        limit: params.limit,
        offset: params.offset,
        records: dataset.slice(params.offset, params.offset + params.limit),
      };
    },
    { locationId: "L02", referenceTimestampUtc },
  );

  assert.equal(calls.length, 1);
  assert.deepEqual(calls[0], {
    locationId: "L02",
    start: addHoursUtc(referenceTimestampUtc, -7 * 24),
    end: referenceTimestampUtc,
    limit: HISTORY_PAGE_LIMIT,
    offset: 0,
  });
  assert.equal(result.total, 57);
  assert.equal(result.records.length, 57);
  assert.equal(result.records[56].timestamp_utc, referenceTimestampUtc);
});

test("fetchLatestHistoryWindow fetches tail page when total > 1000 instead of oldest 1000", async () => {
  const dataset = makeHourlySeries(1500, "2024-06-01T00:00:00Z", 3);
  const referenceTimestampUtc = dataset[dataset.length - 1].timestamp_utc;
  const calls = [];

  const result = await fetchLatestHistoryWindow(
    async (params) => {
      calls.push(params);
      return {
        location_id: params.locationId,
        total: dataset.length,
        limit: params.limit,
        offset: params.offset,
        records: dataset.slice(params.offset, params.offset + params.limit),
      };
    },
    { locationId: "L02", referenceTimestampUtc },
  );

  assert.equal(calls.length, 2);
  assert.equal(calls[0].offset, 0);
  assert.equal(calls[0].limit, 1000);
  assert.equal(calls[1].offset, 500);
  assert.equal(calls[1].limit, 1000);
  assert.equal(result.total, 1500);
  assert.equal(result.records.length, 1000);
  assert.equal(result.records[0].timestamp_utc, dataset[500].timestamp_utc);
  assert.equal(result.records[999].timestamp_utc, referenceTimestampUtc);
});

test("fetchLatestHistoryWindow handles full 4-year dataset (>10000 records) and server-capped limit", async () => {
  const totalRecords = 11696;
  const dataset = makeHourlySeries(totalRecords, "2022-10-31T00:00:00Z", 3);
  const referenceTimestampUtc = dataset[dataset.length - 1].timestamp_utc;
  const calls = [];

  // Simulate backend capping page size at 500 while client asks for 1000
  const result = await fetchLatestHistoryWindow(
    async (params) => {
      calls.push(params);
      const serverLimit = Math.min(params.limit, 500);
      return {
        location_id: params.locationId,
        total: dataset.length,
        limit: serverLimit,
        offset: params.offset,
        records: dataset.slice(params.offset, params.offset + serverLimit),
      };
    },
    { locationId: "L01", referenceTimestampUtc },
  );

  assert.equal(calls.length, 2);
  assert.equal(calls[1].limit, 500);
  assert.equal(calls[1].offset, totalRecords - 500);
  assert.equal(result.records.length, 500);
  assert.equal(
    result.records[0].timestamp_utc,
    dataset[totalRecords - 500].timestamp_utc,
  );
  assert.equal(result.records[499].timestamp_utc, referenceTimestampUtc);
});

test("fetchLatestHistoryWindow makes only one request at exact boundary total === 1000", async () => {
  const dataset = makeHourlySeries(1000, "2024-08-01T00:00:00Z", 3);
  const referenceTimestampUtc = dataset[dataset.length - 1].timestamp_utc;
  let callCount = 0;

  const result = await fetchLatestHistoryWindow(
    async (params) => {
      callCount += 1;
      return {
        location_id: params.locationId,
        total: dataset.length,
        limit: params.limit,
        offset: params.offset,
        records: dataset.slice(params.offset, params.offset + params.limit),
      };
    },
    { locationId: "L03", referenceTimestampUtc },
  );

  assert.equal(callCount, 1);
  assert.equal(result.records.length, 1000);
  assert.equal(result.records[999].timestamp_utc, referenceTimestampUtc);
});
