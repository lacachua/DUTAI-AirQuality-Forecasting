const env = typeof import.meta !== "undefined" && import.meta.env ? import.meta.env : {};

export const USE_MOCK = env.VITE_USE_MOCK !== "false";
export const API_BASE_URL = (env.VITE_API_BASE_URL || "http://127.0.0.1:8000").replace(/\/$/, "");
