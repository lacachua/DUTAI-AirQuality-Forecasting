import { API_BASE_URL } from "./config.js";

export class ApiError extends Error {
  constructor(message, { status = 0, detail = null } = {}) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.detail = detail;
  }
}

export async function requestJson(path, { method = "GET", body = null, signal } = {}) {
  const url = `${API_BASE_URL}${path.startsWith("/") ? path : `/${path}`}`;
  const headers = { Accept: "application/json" };
  if (body !== null) {
    headers["Content-Type"] = "application/json";
  }

  let response;
  try {
    response = await fetch(url, {
      method,
      headers,
      body: body !== null ? JSON.stringify(body) : undefined,
      signal,
    });
  } catch (err) {
    if (err?.name === "AbortError") throw err;
    throw new ApiError(
      "Không thể kết nối tới máy chủ Backend. Vui lòng kiểm tra dịch vụ FastAPI hoặc bật VITE_USE_MOCK=true.",
      { status: 0 }
    );
  }

  const contentType = response.headers.get("content-type") || "";
  const payload = contentType.includes("application/json")
    ? await response.json().catch(() => null)
    : null;

  if (!response.ok) {
    const detail = payload?.detail || payload?.message || `Yêu cầu thất bại (HTTP ${response.status})`;
    throw new ApiError(typeof detail === "string" ? detail : JSON.stringify(detail), {
      status: response.status,
      detail: payload,
    });
  }

  return payload;
}
