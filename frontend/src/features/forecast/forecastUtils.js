export const VALID_UTC_HOURS = [
  "00:00",
  "03:00",
  "06:00",
  "09:00",
  "12:00",
  "15:00",
  "18:00",
  "21:00",
];

// Matches the backend mock history timestamps (2025-01-01 00:00, 03:00, 06:00 UTC).
export const DEFAULT_LOCATION_ID = "L02";
export const DEFAULT_DATE_UTC = "2025-01-01";
export const DEFAULT_HOUR_UTC = "06:00";
export const DEFAULT_REFERENCE_UTC = "2025-01-01T06:00:00Z";
export const MOCK_HISTORY_START_UTC = "2025-01-01T00:00:00Z";
export const MOCK_HISTORY_END_UTC = "2025-01-01T06:00:00Z";
export const HISTORY_WINDOW_DAYS = 7;
export const HISTORY_PAGE_LIMIT = 1000;

const LOCATION_DISPLAY_NAMES = {
  L01: "Hà Nội",
  L02: "Đà Nẵng",
  L03: "London",
  L04: "Cairo",
  L05: "Sydney",
};

const DATE_REGEX = /^(\d{4})-(\d{2})-(\d{2})$/;

export function formatLocationLabel(location) {
  if (!location) return "";
  const displayName = LOCATION_DISPLAY_NAMES[location.location_id];
  if (displayName && displayName !== location.name) {
    return `${location.location_id} — ${displayName} (${location.name})`;
  }
  return `${location.location_id} — ${location.name}`;
}

export function formatLocationShort(location) {
  if (!location) return "";
  return LOCATION_DISPLAY_NAMES[location.location_id] || location.name;
}

/**
 * Formats an ISO UTC timestamp in the location's IANA timezone for human-friendly display.
 * Output example: "01/01/2025 13:00"
 * Falls back to UTC string if timezone is missing or invalid.
 */
export function formatInTimezoneDisplay(isoString, timeZone) {
  const ms = parseUtcTimestampMs(isoString);
  if (!Number.isFinite(ms)) return "Chưa có dữ liệu";

  if (typeof timeZone === "string" && timeZone.trim()) {
    try {
      const parts = new Intl.DateTimeFormat("en-GB", {
        timeZone: timeZone.trim(),
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
        hour12: false,
      }).formatToParts(new Date(ms));

      const map = {};
      for (const part of parts) {
        if (part.type !== "literal") map[part.type] = part.value;
      }
      const hour = map.hour === "24" ? "00" : map.hour;
      return `${map.day}/${map.month}/${map.year} ${hour}:${map.minute}`;
    } catch {
      // Fallback to UTC below if browser rejects timezone identifier
    }
  }

  return formatUtcDisplay(isoString);
}

export function formatInTimezoneAxisShort(isoString, timeZone, includeDate = true) {
  const ms = parseUtcTimestampMs(isoString);
  if (!Number.isFinite(ms)) return "";

  if (typeof timeZone === "string" && timeZone.trim()) {
    try {
      const parts = new Intl.DateTimeFormat("en-GB", {
        timeZone: timeZone.trim(),
        month: "2-digit",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
        hour12: false,
      }).formatToParts(new Date(ms));

      const map = {};
      for (const part of parts) {
        if (part.type !== "literal") map[part.type] = part.value;
      }
      const hour = map.hour === "24" ? "00" : map.hour;
      if (!includeDate) return `${hour}:${map.minute}`;
      return `${map.day}/${map.month} ${hour}:${map.minute}`;
    } catch {
      // Fallback to UTC below
    }
  }

  return formatUtcAxisShort(isoString, includeDate);
}

export function getDateKeyInTimezone(isoString, timeZone) {
  const ms = parseUtcTimestampMs(isoString);
  if (!Number.isFinite(ms)) return "";
  if (typeof timeZone === "string" && timeZone.trim()) {
    try {
      const parts = new Intl.DateTimeFormat("en-GB", {
        timeZone: timeZone.trim(),
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
      }).formatToParts(new Date(ms));
      const map = {};
      for (const part of parts) {
        if (part.type !== "literal") map[part.type] = part.value;
      }
      return `${map.year}-${map.month}-${map.day}`;
    } catch {
      // Fallback below
    }
  }
  return new Date(ms).toISOString().slice(0, 10);
}

/**
 * Returns local date ("YYYY-MM-DD") and local clock ("HH:mm") for a UTC ISO timestamp
 * inside the specified IANA timezone (never using browser local timezone).
 */
export function getLocalDateAndTimeParts(isoString, timeZone) {
  const ms = parseUtcTimestampMs(isoString);
  if (!Number.isFinite(ms)) return { date: "", time: "" };

  const safeTz =
    typeof timeZone === "string" && timeZone.trim() ? timeZone.trim() : "UTC";
  try {
    const parts = new Intl.DateTimeFormat("en-GB", {
      timeZone: safeTz,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    }).formatToParts(new Date(ms));
    const map = {};
    for (const part of parts) {
      if (part.type !== "literal") map[part.type] = part.value;
    }
    const hour = map.hour === "24" ? "00" : map.hour;
    return {
      date: `${map.year}-${map.month}-${map.day}`,
      time: `${hour}:${map.minute}`,
    };
  } catch {
    const d = new Date(ms);
    return {
      date: d.toISOString().slice(0, 10),
      time: `${pad2(d.getUTCHours())}:${pad2(d.getUTCMinutes())}`,
    };
  }
}

/**
 * Lists every valid 3-hour UTC grid timestamp whose local date equals localDateStr
 * in the city's IANA timezone, sorted chronologically.
 * Handles DST transitions and UTC day rollovers accurately.
 */
export function getLocalGridOptionsForDate(localDateStr, timeZone) {
  if (!isValidUtcDateString(localDateStr)) return [];

  const [year, month, day] = localDateStr.trim().split("-").map(Number);
  const baseUtcMs = Date.UTC(year, month - 1, day, 0, 0, 0);
  const options = [];

  for (let offsetHours = -24; offsetHours <= 45; offsetHours += 3) {
    const candidateMs = baseUtcMs + offsetHours * 3600 * 1000;
    const utcIso = new Date(candidateMs)
      .toISOString()
      .replace(".000Z", "Z");
    const local = getLocalDateAndTimeParts(utcIso, timeZone);
    if (local.date === localDateStr.trim()) {
      options.push({
        utcIso,
        localDate: local.date,
        localTime: local.time,
        utcLabel: formatUtcAxisShort(utcIso, true),
      });
    }
  }

  return options.sort(
    (a, b) => parseUtcTimestampMs(a.utcIso) - parseUtcTimestampMs(b.utcIso),
  );
}

/**
 * Formats a concise local time range notice for the mock history window.
 */
export function formatLocalMockWindow(timeZone) {
  const start = getLocalDateAndTimeParts(MOCK_HISTORY_START_UTC, timeZone);
  const end = getLocalDateAndTimeParts(MOCK_HISTORY_END_UTC, timeZone);
  if (!start.date || !end.date) {
    return "01/01/2025, 00:00 – 06:00 UTC";
  }
  const fmtDate = (isoDate) => isoDate.split("-").reverse().join("/");
  if (start.date === end.date) {
    return `${fmtDate(start.date)}, ${start.time} – ${end.time}`;
  }
  return `${fmtDate(start.date)} ${start.time} – ${fmtDate(end.date)} ${end.time}`;
}

/**
 * Validates that a chosen UTC timestamp lies strictly on the 3-hour UTC grid.
 */
export function isOnThreeHourUtcGrid(isoString) {
  const ms = parseUtcTimestampMs(isoString);
  if (!Number.isFinite(ms)) return false;
  const d = new Date(ms);
  return (
    d.getUTCHours() % 3 === 0 &&
    d.getUTCMinutes() === 0 &&
    d.getUTCSeconds() === 0 &&
    d.getUTCMilliseconds() === 0
  );
}

export function isValidUtcDateString(dateStr) {
  if (typeof dateStr !== "string") return false;
  const match = DATE_REGEX.exec(dateStr.trim());
  if (!match) return false;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);

  if (month < 1 || month > 12 || day < 1 || day > 31) return false;

  const candidate = new Date(Date.UTC(year, month - 1, day));
  return (
    candidate.getUTCFullYear() === year &&
    candidate.getUTCMonth() === month - 1 &&
    candidate.getUTCDate() === day
  );
}

export function buildUtcTimestamp(dateStr, hourStr) {
  if (!isValidUtcDateString(dateStr) || !VALID_UTC_HOURS.includes(hourStr)) {
    return null;
  }
  return `${dateStr.trim()}T${hourStr}:00Z`;
}

export function parseUtcTimestampMs(isoString) {
  if (typeof isoString !== "string") return Number.NaN;
  const parsed = Date.parse(isoString);
  return Number.isFinite(parsed) ? parsed : Number.NaN;
}

export function addHoursUtc(isoString, hours) {
  const ms = parseUtcTimestampMs(isoString);
  if (!Number.isFinite(ms)) return null;
  return new Date(ms + hours * 3600 * 1000)
    .toISOString()
    .replace(".000Z", "Z");
}

function pad2(value) {
  return String(value).padStart(2, "0");
}

/**
 * Formats an ISO UTC timestamp strictly in UTC (never converted to browser local time).
 * Output example: "01/01/2025 06:00 UTC"
 */
export function formatUtcDisplay(isoString) {
  const ms = parseUtcTimestampMs(isoString);
  if (!Number.isFinite(ms)) return "—";
  const d = new Date(ms);
  return `${pad2(d.getUTCDate())}/${pad2(d.getUTCMonth() + 1)}/${d.getUTCFullYear()} ${pad2(
    d.getUTCHours(),
  )}:${pad2(d.getUTCMinutes())} UTC`;
}

export function formatUtcAxisShort(isoString, includeDate = true) {
  const ms = parseUtcTimestampMs(isoString);
  if (!Number.isFinite(ms)) return "";
  const d = new Date(ms);
  const timePart = `${pad2(d.getUTCHours())}:${pad2(d.getUTCMinutes())}`;
  if (!includeDate) return timePart;
  return `${pad2(d.getUTCDate())}/${pad2(d.getUTCMonth() + 1)} ${timePart}`;
}

export function formatPm25(value) {
  if (typeof value !== "number" || !Number.isFinite(value)) return "—";
  return value.toFixed(2);
}

export function formatSignedDiff(forecastValue, referenceValue) {
  if (
    typeof forecastValue !== "number" ||
    !Number.isFinite(forecastValue) ||
    typeof referenceValue !== "number" ||
    !Number.isFinite(referenceValue)
  ) {
    return null;
  }
  const diff = forecastValue - referenceValue;
  const sign = diff > 0 ? "+" : "";
  return `${sign}${diff.toFixed(2)}`;
}

export function formatLocalTimestampRaw(localIsoWithoutTz) {
  if (typeof localIsoWithoutTz !== "string") return "—";
  // Backend sends naive timestamp_local (already shifted to location timezone).
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(
    localIsoWithoutTz,
  );
  if (!match) return localIsoWithoutTz;
  return `${match[3]}/${match[2]}/${match[1]} ${match[4]}:${match[5]}`;
}

export function validateForecastFilters(filters, locations) {
  const errors = {};
  const locationIds = new Set(locations.map((loc) => loc.location_id));

  if (!filters.locationId) {
    errors.locationId = "Vui lòng chọn địa điểm.";
  } else if (locations.length > 0 && !locationIds.has(filters.locationId)) {
    errors.locationId = "Địa điểm không nằm trong danh sách được hỗ trợ.";
  }

  if (!filters.date) {
    errors.date = "Vui lòng chọn ngày tham chiếu (UTC).";
  } else if (!isValidUtcDateString(filters.date)) {
    errors.date = "Ngày không hợp lệ. Vui lòng dùng định dạng YYYY-MM-DD.";
  }

  if (!VALID_UTC_HOURS.includes(filters.hour)) {
    errors.hour =
      "Giờ UTC phải thuộc lưới 3 giờ: 00:00, 03:00, 06:00, 09:00, 12:00, 15:00, 18:00, 21:00.";
  }

  return errors;
}

export function findRecordAtTimestamp(records, targetIso) {
  const targetMs = parseUtcTimestampMs(targetIso);
  if (!Array.isArray(records) || !Number.isFinite(targetMs)) return null;
  return (
    records.find((record) => parseUtcTimestampMs(record.timestamp_utc) === targetMs) ||
    null
  );
}

/**
 * Keeps only valid records at or before maxTimestampUtc, sorted ascending by UTC time.
 */
export function normalizeHistoryRecords(records, maxTimestampUtc) {
  const maxMs = parseUtcTimestampMs(maxTimestampUtc);
  const rawRecords = Array.isArray(records) ? records : [];
  return rawRecords
    .filter((record) => {
      const recordMs = parseUtcTimestampMs(record?.timestamp_utc);
      return Number.isFinite(recordMs) && (!Number.isFinite(maxMs) || recordMs <= maxMs);
    })
    .sort(
      (a, b) =>
        parseUtcTimestampMs(a.timestamp_utc) -
        parseUtcTimestampMs(b.timestamp_utc),
    );
}

/**
 * Splits chronologically ordered plotted points into contiguous segments separated
 * whenever the gap between consecutive observations exceeds expectedStepHours.
 * Prevents drawing misleading straight lines across missing intervals.
 */
export function buildHistorySegments(plottedPoints, expectedStepHours = 3) {
  if (!Array.isArray(plottedPoints) || plottedPoints.length === 0) return [];
  const maxGapMs = expectedStepHours * 3600 * 1000;
  const segments = [[plottedPoints[0]]];

  for (let i = 1; i < plottedPoints.length; i += 1) {
    const prev = plottedPoints[i - 1];
    const curr = plottedPoints[i];
    if (curr.ms - prev.ms <= maxGapMs) {
      segments[segments.length - 1].push(curr);
    } else {
      segments.push([curr]);
    }
  }

  return segments;
}

/**
 * Builds an inclusive UTC window covering the last `days` days up to referenceTimestampUtc.
 * Example (days = 7): [t - 168h, t].
 */
export function buildRecentHistoryWindow(
  referenceTimestampUtc,
  days = HISTORY_WINDOW_DAYS,
) {
  const end = addHoursUtc(referenceTimestampUtc, 0);
  if (!end) return null;
  const start = addHoursUtc(end, -days * 24);
  if (!start) return null;
  return { start, end };
}

/**
 * Fetches history within the recent UTC window ending at referenceTimestampUtc.
 * If the response reports more records than one page allows (e.g. total > 1000),
 * fetches the tail page so the newest records up to `t` are returned instead of
 * the oldest 1000 rows.
 */
export async function fetchLatestHistoryWindow(
  fetchPage,
  {
    locationId,
    referenceTimestampUtc,
    windowDays = HISTORY_WINDOW_DAYS,
    limit = HISTORY_PAGE_LIMIT,
    signal,
  },
) {
  const window = buildRecentHistoryWindow(referenceTimestampUtc, windowDays);
  const start = window?.start;
  const end = window?.end || referenceTimestampUtc;

  const firstPayload = await fetchPage(
    { locationId, start, end, limit, offset: 0 },
    { signal },
  );

  const firstRaw = Array.isArray(firstPayload?.records)
    ? firstPayload.records
    : [];
  const total =
    typeof firstPayload?.total === "number"
      ? firstPayload.total
      : firstRaw.length;
  const effectiveLimit =
    typeof firstPayload?.limit === "number" && firstPayload.limit > 0
      ? Math.min(limit, firstPayload.limit)
      : limit;

  let chosenRaw = firstRaw;
  if (total > effectiveLimit) {
    const tailOffset = Math.max(0, total - effectiveLimit);
    const tailPayload = await fetchPage(
      { locationId, start, end, limit: effectiveLimit, offset: tailOffset },
      { signal },
    );
    chosenRaw = Array.isArray(tailPayload?.records)
      ? tailPayload.records
      : [];
  }

  const records = normalizeHistoryRecords(chosenRaw, end);
  return {
    records,
    total,
    start: start || null,
    end,
  };
}
