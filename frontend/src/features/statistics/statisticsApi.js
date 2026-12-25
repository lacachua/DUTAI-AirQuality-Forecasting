import { requestJson } from "../../shared/apiClient.js";
import { USE_MOCK } from "../../shared/config.js";
import { getMockStatistics } from "./statisticsMock.js";

export async function fetchStatistics(
  { locationId = "ALL", split = "all", variable = "pm2_5" } = {},
  { signal } = {}
) {
  if (USE_MOCK) {
    return getMockStatistics({ locationId, split, variable });
  }

  const params = new URLSearchParams({
    location_id: locationId,
    split,
    variable,
  });
  return requestJson(`/statistics?${params.toString()}`, { signal });
}
