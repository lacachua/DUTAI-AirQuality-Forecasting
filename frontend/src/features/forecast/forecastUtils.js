import { DATASET_META, LOCATION_BY_ID, UTC_HOURS } from "../../shared/constants.js";

export function buildUtcTimestamp(dateStr, hourUtc) {
  const hh = String(Number(hourUtc)).padStart(2, "0");
  return `${dateStr}T${hh}:00:00Z`;
}

export function addHoursUtc(isoStr, hours) {
  const d = new Date(isoStr);
  if (Number.isNaN(d.getTime())) return null;
  return new Date(d.getTime() + hours * 3600 * 1000).toISOString().replace(".000Z", "Z");
}

export function validateForecastFilters(filters) {
  const errors = {};
  if (!filters?.locationId || !LOCATION_BY_ID[filters.locationId]) {
    errors.locationId = "Vui lòng chọn một trong 5 địa điểm hợp lệ (L01–L05).";
  }

  if (!filters?.date || !/^\d{4}-\d{2}-\d{2}$/.test(filters.date)) {
    errors.date = "Vui lòng chọn ngày hợp lệ theo định dạng YYYY-MM-DD.";
  } else if (filters.date < DATASET_META.testMinDate || filters.date > DATASET_META.testMaxDate) {
    errors.date = `Vui lòng chọn ngày trong tập Test (${DATASET_META.testMinDate} đến ${DATASET_META.testMaxDate}).`;
  }

  const parsedHour = Number(filters?.hourUtc);
  if (!Number.isInteger(parsedHour) || !UTC_HOURS.includes(parsedHour)) {
    errors.hourUtc = "Mốc giờ UTC phải thuộc 8 mốc chuẩn: 00, 03, 06, 09, 12, 15, 18, 21.";
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

/**
 * Tach chuoi diem thanh nhieu doan lien tuc (bo qua cac diem co value = null/NaN)
 * de bieu do SVG khong noi sai qua khoang thieu du lieu.
 */
export function splitSeriesSegments(points) {
  const segments = [];
  let current = [];

  for (const pt of points || []) {
    const val = pt?.value;
    const isValid = val !== null && val !== undefined && Number.isFinite(Number(val));
    if (isValid) {
      current.push({ ...pt, value: Number(val) });
    } else if (current.length > 0) {
      segments.push(current);
      current = [];
    }
  }
  if (current.length > 0) {
    segments.push(current);
  }
  return segments;
}

/**
 * Chuan hoa payload phan hoi tu Backend (ho tro ca contract moi trong tai lieu
 * va contract cu cua ban mock dau tien).
 */
export function normalizeForecastResponse(predictPayload, historyPoints = null) {
  if (!predictPayload || typeof predictPayload !== "object") {
    throw new Error("Dữ liệu dự báo trả về không hợp lệ.");
  }

  const locationId = predictPayload.location_id || "L01";
  const inputTime = predictPayload.input_time || predictPayload.timestamp_utc || null;
  const targetTime =
    predictPayload.target_time ||
    predictPayload.prediction_timestamp_utc ||
    (inputTime ? addHoursUtc(inputTime, 24) : null);

  const predictionRaw =
    predictPayload.prediction ?? predictPayload.pm2_5_ug_m3 ?? predictPayload.predicted_pm25;
  const prediction =
    predictionRaw !== null && predictionRaw !== undefined && Number.isFinite(Number(predictionRaw))
      ? Number(predictionRaw)
      : null;

  const camsRaw =
    predictPayload.reference_cams ??
    predictPayload.cams_actual_t_plus24 ??
    predictPayload.actual_pm25_t_plus24;
  const referenceCams =
    camsRaw !== null && camsRaw !== undefined && Number.isFinite(Number(camsRaw))
      ? Number(camsRaw)
      : null;

  const currentRaw = predictPayload.current_pm25 ?? predictPayload.pm2_5_at_t;
  const history = Array.isArray(historyPoints)
    ? historyPoints
    : Array.isArray(predictPayload.history)
      ? predictPayload.history
      : [];

  const lastValidHistory = [...history]
    .reverse()
    .find((p) => p?.value !== null && p?.value !== undefined && Number.isFinite(Number(p.value)));

  const currentPm25 =
    currentRaw !== null && currentRaw !== undefined && Number.isFinite(Number(currentRaw))
      ? Number(currentRaw)
      : lastValidHistory
        ? Number(lastValidHistory.value)
        : null;

  const topFeatures = Array.isArray(predictPayload.top_features)
    ? predictPayload.top_features.slice(0, 3).map((item) => ({
        feature: item.feature || item.name || "unknown",
        label: item.label || item.feature || item.name || "Đặc trưng",
        contribution: Number(item.contribution ?? item.shap_value ?? item.value ?? 0),
        featureValue:
          item.feature_value !== undefined && item.feature_value !== null
            ? Number(item.feature_value)
            : null,
        unit: item.unit || "",
      }))
    : [];

  const errorVsCams =
    prediction !== null && referenceCams !== null ? prediction - referenceCams : null;
  const delta24h =
    prediction !== null && currentPm25 !== null ? prediction - currentPm25 : null;
  const persistenceAbsError =
    currentPm25 !== null && referenceCams !== null ? Math.abs(currentPm25 - referenceCams) : null;
  const modelAbsError = errorVsCams !== null ? Math.abs(errorVsCams) : null;

  return {
    locationId,
    inputTime,
    targetTime,
    prediction,
    referenceCams,
    currentPm25,
    errorVsCams,
    modelAbsError,
    persistenceAbsError,
    delta24h,
    topFeatures,
    modelVersion: predictPayload.model_version || "XGBoost-F2 (v1)",
    isMock: Boolean(predictPayload.is_mock),
    history: history.map((p) => ({
      timestampUtc: p.timestampUtc || p.timestamp_utc,
      value:
        p.value !== null && p.value !== undefined && Number.isFinite(Number(p.value))
          ? Number(p.value)
          : p.pm2_5 !== null && p.pm2_5 !== undefined && Number.isFinite(Number(p.pm2_5))
            ? Number(p.pm2_5)
            : null,
    })),
  };
}
