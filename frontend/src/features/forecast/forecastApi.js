import { requestJson } from "../../shared/apiClient.js";
import { USE_MOCK } from "../../shared/config.js";
import { LOCATIONS_META } from "../../shared/constants.js";
import { getMockForecast } from "./forecastMock.js";
import { addHoursUtc, buildUtcTimestamp, normalizeForecastResponse } from "./forecastUtils.js";

export async function fetchLocations({ signal } = {}) {
  if (USE_MOCK) {
    return LOCATIONS_META;
  }
  const data = await requestJson("/locations", { signal });
  return Array.isArray(data) && data.length > 0 ? data : LOCATIONS_META;
}

export async function fetchForecast({ locationId, date, hourUtc }, { signal } = {}) {
  if (USE_MOCK) {
    const raw = await getMockForecast({ locationId, date, hourUtc });
    return normalizeForecastResponse(raw, raw.history);
  }

  const timestampUtc = buildUtcTimestamp(date, hourUtc);
  const startHistoryUtc = addHoursUtc(timestampUtc, -7 * 24 + 3);

  const [predictRes, historyRes] = await Promise.all([
    requestJson("/predict", {
      method: "POST",
      body: { location_id: locationId, timestamp_utc: timestampUtc },
      signal,
    }),
    requestJson(
      `/history?location_id=${encodeURIComponent(locationId)}&start_utc=${encodeURIComponent(startHistoryUtc)}&end_utc=${encodeURIComponent(timestampUtc)}`,
      { signal }
    ).catch(() => null),
  ]);

  const historyList = Array.isArray(historyRes?.points)
    ? historyRes.points
    : Array.isArray(historyRes)
      ? historyRes
      : null;

  return normalizeForecastResponse(predictRes, historyList);
}
