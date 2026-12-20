const RAW_API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || "http://127.0.0.1:8000";

export const API_BASE_URL = RAW_API_BASE_URL.replace(/\/+$/, "");

class ApiError extends Error {
  constructor(message, status = null, detail = null) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.detail = detail;
  }
}

function extractErrorDetail(payload, fallbackMessage) {
  if (!payload) return fallbackMessage;
  if (typeof payload.detail === "string") return payload.detail;
  if (Array.isArray(payload.detail)) {
    return payload.detail
      .map((item) => {
        if (typeof item === "string") return item;
        const field = Array.isArray(item.loc)
          ? item.loc[item.loc.length - 1]
          : "";
        return field ? `${field}: ${item.msg}` : item.msg;
      })
      .filter(Boolean)
      .join("; ");
  }
  return fallbackMessage;
}

async function requestJson(path, options = {}) {
  const url = `${API_BASE_URL}${path}`;
  let response;

  try {
    response = await fetch(url, options);
  } catch (err) {
    if (err && err.name === "AbortError") {
      throw err;
    }
    throw new ApiError(
      "Không thể kết nối tới máy chủ dữ liệu. Vui lòng kiểm tra dịch vụ backend và thử lại.",
      null,
      null,
    );
  }

  let payload = null;
  try {
    payload = await response.json();
  } catch {
    payload = null;
  }

  if (!response.ok) {
    const detail = extractErrorDetail(
      payload,
      "Không thể xử lý yêu cầu lúc này. Vui lòng thử lại.",
    );
    throw new ApiError(detail, response.status, payload);
  }

  return payload;
}

/**
 * GET /locations -> LocationResponse[]
 */
export async function fetchLocations({ signal } = {}) {
  return requestJson("/locations", { signal });
}

/**
 * GET /history -> HistoryResponse
 * Strictly respects backend contract (location_id, start, end, limit, offset).
 */
export async function fetchHistory(
  { locationId, start, end, limit = 1000, offset = 0 },
  { signal } = {},
) {
  const params = new URLSearchParams({
    location_id: locationId,
    limit: String(limit),
    offset: String(offset),
  });
  if (start) params.set("start", start);
  if (end) params.set("end", end);

  return requestJson(`/history?${params.toString()}`, { signal });
}

/**
 * POST /predict -> PredictionResponse
 * Request body strictly contains { location_id, timestamp_utc }.
 * Never sends future or CAMS reference data.
 */
export async function fetchPrediction(
  { locationId, timestampUtc },
  { signal } = {},
) {
  return requestJson("/predict", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      location_id: locationId,
      timestamp_utc: timestampUtc,
    }),
    signal,
  });
}

export { ApiError };
