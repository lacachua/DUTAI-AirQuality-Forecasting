import {
  DATASET_META,
  FEATURE_LABELS,
  LOCATIONS_META,
  SPLIT_BY_ID,
  UTC_HOURS,
  VARIABLE_BY_KEY,
} from "../../shared/constants.js";
import { computePooledSummary } from "./statisticsUtils.js";

/**
 * SO LIEU THAT tu 02_variable_audit_detail.csv (58.480 dong tho, 11.696 dong/thanh pho, 0% thieu).
 * Ap dung truc tiep khi split === "all".
 */
export const REAL_AUDIT_STATS = {
  pm2_5: {
    L01: { min: 0.6, median: 38.4, mean: 45.79, max: 232.8, std: 28.34 },
    L02: { min: 0.6, median: 17.2, mean: 19.05, max: 149.9, std: 10.61 },
    L03: { min: 0.2, median: 7.6, mean: 9.57, max: 71.5, std: 6.95 },
    L04: { min: 0.5, median: 18.9, mean: 22.41, max: 145.8, std: 13.34 },
    L05: { min: 0.3, median: 9.5, mean: 10.67, max: 64.0, std: 6.2 },
  },
  pm10: {
    L01: { min: 0.8, median: 47.4, mean: 56.1, max: 291.5, std: 33.55 },
    L02: { min: 0.8, median: 24.1, mean: 26.95, max: 214.7, std: 14.49 },
    L03: { min: 0.2, median: 10.5, mean: 13.01, max: 87.3, std: 9.3 },
    L04: { min: 0.7, median: 33.5, mean: 46.0, max: 637.0, std: 40.46 },
    L05: { min: 0.5, median: 14.1, mean: 15.39, max: 94.1, std: 8.74 },
  },
  carbon_monoxide: {
    L01: { min: 59.0, median: 575.0, mean: 714.2, max: 6534.0, std: 482.35 },
    L02: { min: 59.0, median: 324.0, mean: 377.33, max: 1942.0, std: 213.19 },
    L03: { min: 59.0, median: 170.0, mean: 186.99, max: 1291.0, std: 75.04 },
    L04: { min: 59.0, median: 214.0, mean: 259.6, max: 1749.0, std: 152.53 },
    L05: { min: 48.0, median: 107.0, mean: 123.61, max: 1059.0, std: 61.05 },
  },
  nitrogen_dioxide: {
    L01: { min: 0.0, median: 21.95, mean: 27.48, max: 161.0, std: 20.88 },
    L02: { min: 0.0, median: 4.9, mean: 6.17, max: 56.6, std: 4.68 },
    L03: { min: 0.0, median: 13.2, mean: 17.39, max: 90.8, std: 13.26 },
    L04: { min: 0.0, median: 23.7, mean: 29.53, max: 114.1, std: 19.45 },
    L05: { min: 0.0, median: 12.3, mean: 15.8, max: 88.85, std: 12.01 },
  },
  sulphur_dioxide: {
    L01: { min: 0.2, median: 24.0, mean: 26.43, max: 104.6, std: 12.87 },
    L02: { min: 0.1, median: 4.2, mean: 7.18, max: 59.3, std: 8.02 },
    L03: { min: 0.25, median: 3.3, mean: 4.38, max: 76.1, std: 3.95 },
    L04: { min: 0.25, median: 28.7, mean: 34.39, max: 279.55, std: 23.06 },
    L05: { min: 0.25, median: 4.9, mean: 6.01, max: 37.9, std: 4.33 },
  },
  ozone: {
    L01: { min: 0.0, median: 58.0, mean: 75.87, max: 383.0, std: 57.47 },
    L02: { min: 3.0, median: 99.0, mean: 108.9, max: 418.0, std: 53.04 },
    L03: { min: 0.0, median: 51.0, mean: 50.18, max: 174.0, std: 26.0 },
    L04: { min: 0.0, median: 62.0, mean: 64.1, max: 198.0, std: 39.69 },
    L05: { min: 0.0, median: 43.0, mean: 45.81, max: 260.0, std: 28.76 },
  },
  temperature_2m: {
    L01: { min: 8.19, median: 26.09, mean: 25.21, max: 39.84, std: 5.62 },
    L02: { min: 17.19, median: 27.04, mean: 26.96, max: 36.84, std: 3.57 },
    L03: { min: -5.39, median: 11.83, mean: 12.2, max: 35.46, std: 6.2 },
    L04: { min: 6.29, median: 23.54, mean: 23.61, max: 42.54, std: 7.16 },
    L05: { min: 0.09, median: 17.99, mean: 17.78, max: 41.39, std: 6.07 },
  },
  relative_humidity_2m: {
    L01: { min: 23.44, median: 81.67, mean: 78.88, max: 100.0, std: 14.07 },
    L02: { min: 42.89, median: 83.94, mean: 81.68, max: 99.7, std: 9.87 },
    L03: { min: 19.84, median: 83.48, mean: 79.36, max: 100.0, std: 14.94 },
    L04: { min: 8.38, median: 51.02, mean: 53.2, max: 97.76, std: 18.82 },
    L05: { min: 7.74, median: 75.01, mean: 71.69, max: 100.0, std: 19.12 },
  },
  wind_speed_10m: {
    L01: { min: 0.0, median: 1.92, mean: 2.08, max: 13.36, std: 1.07 },
    L02: { min: 0.0, median: 2.33, mean: 2.56, max: 10.48, std: 1.38 },
    L03: { min: 0.05, median: 3.82, mean: 4.08, max: 13.55, std: 1.96 },
    L04: { min: 0.1, median: 2.91, mean: 3.06, max: 9.72, std: 1.3 },
    L05: { min: 0.05, median: 2.47, mean: 2.8, max: 12.3, std: 1.51 },
  },
  precipitation: {
    L01: { min: 0.0, median: 0.0, mean: 0.66, max: 63.1, std: 2.25 },
    L02: { min: 0.0, median: 0.0, mean: 0.88, max: 45.7, std: 2.28 },
    L03: { min: 0.0, median: 0.0, mean: 0.24, max: 11.6, std: 0.76 },
    L04: { min: 0.0, median: 0.0, mean: 0.0, max: 3.7, std: 0.07 },
    L05: { min: 0.0, median: 0.0, mean: 0.26, max: 41.3, std: 1.12 },
  },
};

/**
 * SO LIEU THAT tu ma tran tuong quan Spearman voi pm25_t_plus24 (tap Train).
 */
export const REAL_SPEARMAN_CORRELATIONS = [
  { feature: "pm2_5", label: FEATURE_LABELS.pm2_5, spearman: 0.75 },
  { feature: "pm10", label: FEATURE_LABELS.pm10, spearman: 0.73 },
  { feature: "pm25_rolling_mean_24h", label: FEATURE_LABELS.pm25_rolling_mean_24h, spearman: 0.72 },
  { feature: "carbon_monoxide", label: FEATURE_LABELS.carbon_monoxide, spearman: 0.68 },
  { feature: "pm25_lag_24h", label: FEATURE_LABELS.pm25_lag_24h, spearman: 0.66 },
  { feature: "sulphur_dioxide", label: FEATURE_LABELS.sulphur_dioxide, spearman: 0.55 },
  { feature: "temperature_2m", label: FEATURE_LABELS.temperature_2m, spearman: 0.37 },
  { feature: "nitrogen_dioxide", label: FEATURE_LABELS.nitrogen_dioxide, spearman: 0.23 },
  { feature: "ozone", label: FEATURE_LABELS.ozone, spearman: 0.15 },
  { feature: "precipitation", label: FEATURE_LABELS.precipitation, spearman: -0.05 },
  { feature: "relative_humidity_2m", label: FEATURE_LABELS.relative_humidity_2m, spearman: -0.06 },
  { feature: "wind_speed_10m", label: FEATURE_LABELS.wind_speed_10m, spearman: -0.33 },
];

/**
 * MO PHONG hinh dang mua vu (T1-T12) neo theo dung trung binh that & dac trung EDA
 * (se duoc thay bang so lieu chinh xac khi noi GET /statistics).
 */
const SEASONAL_SHAPES = {
  pm2_5: {
    L01: [1.56, 1.38, 1.24, 1.05, 0.78, 0.62, 0.58, 0.64, 0.76, 0.98, 1.22, 1.48],
    L02: [1.06, 1.02, 1.15, 1.29, 1.21, 0.98, 0.88, 0.84, 0.86, 0.89, 0.91, 0.96],
    L03: [1.26, 1.2, 1.12, 0.96, 0.88, 0.82, 0.79, 0.81, 0.9, 1.02, 1.14, 1.22],
    L04: [1.34, 1.24, 1.15, 1.02, 0.92, 0.76, 0.72, 0.76, 0.84, 0.96, 1.14, 1.28],
    L05: [0.81, 0.83, 0.89, 0.99, 1.16, 1.24, 1.22, 1.16, 1.08, 0.94, 0.86, 0.82],
  },
  temperature_2m: {
    L01: [0.68, 0.74, 0.85, 0.98, 1.12, 1.21, 1.23, 1.19, 1.12, 1.0, 0.86, 0.72],
    L02: [0.84, 0.86, 0.93, 1.01, 1.09, 1.13, 1.13, 1.12, 1.05, 0.97, 0.91, 0.86],
    L03: [0.46, 0.52, 0.68, 0.9, 1.18, 1.44, 1.58, 1.54, 1.32, 0.98, 0.72, 0.54],
    L04: [0.64, 0.7, 0.82, 1.0, 1.18, 1.32, 1.36, 1.34, 1.22, 1.05, 0.85, 0.69],
    L05: [1.31, 1.29, 1.21, 1.04, 0.86, 0.72, 0.68, 0.74, 0.88, 1.04, 1.16, 1.26],
  },
  ozone: {
    L01: [0.78, 0.84, 0.96, 1.12, 1.24, 1.18, 1.05, 1.02, 1.08, 1.05, 0.9, 0.78],
    L02: [0.86, 0.92, 1.05, 1.15, 1.18, 1.12, 1.06, 1.05, 0.98, 0.9, 0.86, 0.87],
    L03: [0.72, 0.82, 0.98, 1.18, 1.28, 1.3, 1.26, 1.18, 1.02, 0.84, 0.74, 0.68],
    L04: [0.68, 0.76, 0.94, 1.14, 1.26, 1.34, 1.32, 1.26, 1.12, 0.92, 0.76, 0.66],
    L05: [1.14, 1.12, 1.05, 0.94, 0.84, 0.78, 0.82, 0.92, 1.06, 1.16, 1.14, 1.12],
  },
  precipitation: {
    L01: [0.22, 0.25, 0.36, 0.65, 1.35, 1.9, 2.25, 2.45, 1.4, 0.68, 0.28, 0.21],
    L02: [0.42, 0.26, 0.24, 0.34, 0.56, 0.62, 0.6, 0.86, 2.1, 3.05, 2.02, 0.93],
    L03: [1.12, 0.92, 0.85, 0.88, 0.94, 0.86, 0.96, 1.04, 1.02, 1.18, 1.16, 1.07],
    L04: [1.2, 1.0, 0.9, 0.6, 0.2, 0.0, 0.0, 0.0, 0.1, 0.4, 0.9, 1.2],
    L05: [1.15, 1.24, 1.28, 1.16, 0.96, 1.08, 0.9, 0.76, 0.7, 0.78, 0.95, 1.04],
  },
};

/**
 * MO PHONG chu ky theo 8 khung gio dia phuong (00h..21h), khop nhan dinh EDA:
 * - Ha Noi: giam giua trua (09h-12h), tang manh toi/dem (18h-21h)
 * - Cairo: dinh sang som (06h), thap buoi chieu (12h-15h)
 * - Da Nang: dinh nhe buoi trua (09h-12h), giam ve dem
 */
const DIURNAL_SHAPES = {
  pm2_5: {
    L01: [1.06, 0.98, 0.91, 0.82, 0.78, 0.92, 1.24, 1.29],
    L02: [0.82, 0.8, 0.96, 1.14, 1.18, 1.08, 1.02, 0.9],
    L03: [0.96, 0.9, 1.08, 1.04, 0.92, 0.96, 1.12, 1.02],
    L04: [1.1, 1.14, 1.24, 0.98, 0.76, 0.78, 0.94, 1.08],
    L05: [0.98, 0.94, 1.05, 1.02, 0.9, 0.95, 1.1, 1.06],
  },
  temperature_2m: {
    L01: [0.88, 0.84, 0.86, 1.02, 1.16, 1.18, 1.08, 0.98],
    L02: [0.9, 0.88, 0.92, 1.06, 1.14, 1.12, 1.02, 0.96],
    L03: [0.82, 0.78, 0.84, 1.02, 1.2, 1.24, 1.12, 0.98],
    L04: [0.8, 0.74, 0.78, 1.02, 1.24, 1.28, 1.14, 1.0],
    L05: [0.86, 0.82, 0.88, 1.06, 1.18, 1.16, 1.06, 0.98],
  },
  ozone: {
    L01: [0.72, 0.65, 0.76, 1.12, 1.42, 1.38, 1.06, 0.89],
    L02: [0.82, 0.78, 0.88, 1.14, 1.28, 1.24, 0.98, 0.88],
    L03: [0.78, 0.74, 0.82, 1.08, 1.32, 1.3, 1.06, 0.9],
    L04: [0.72, 0.68, 0.8, 1.16, 1.38, 1.34, 1.04, 0.88],
    L05: [0.82, 0.78, 0.86, 1.1, 1.26, 1.22, 1.04, 0.92],
  },
};

// He so mo phong nhe khi chuyen doi giua Train / Validation (thang 5-10) / Test
const SPLIT_FACTORS = {
  all: { mean: 1.0, std: 1.0 },
  train: { mean: 1.01, std: 1.01 },
  val: { mean: 0.86, std: 0.88 }, // Validation (05-10/2025): mua he Bac ban cau thap hon trung binh nam
  test: { mean: 1.02, std: 1.03 },
};

function normalizeWeights(weights) {
  const avg = weights.reduce((s, w) => s + w, 0) / weights.length;
  if (!Number.isFinite(avg) || avg <= 0) return weights.map(() => 1);
  return weights.map((w) => w / avg);
}

function getSeasonalWeights(variable, cityId) {
  if (SEASONAL_SHAPES[variable]?.[cityId]) {
    return normalizeWeights(SEASONAL_SHAPES[variable][cityId]);
  }
  if (variable === "wind_speed_10m") {
    return normalizeWeights(SEASONAL_SHAPES.pm2_5[cityId].map((w) => 2 - w * 0.85));
  }
  if (variable === "relative_humidity_2m") {
    return normalizeWeights(SEASONAL_SHAPES.temperature_2m[cityId].map((w) => 1.9 - w * 0.85));
  }
  return normalizeWeights(SEASONAL_SHAPES.pm2_5[cityId]);
}

function getDiurnalWeights(variable, cityId) {
  if (DIURNAL_SHAPES[variable]?.[cityId]) {
    return normalizeWeights(DIURNAL_SHAPES[variable][cityId]);
  }
  if (variable === "wind_speed_10m") {
    return normalizeWeights(DIURNAL_SHAPES.temperature_2m[cityId]);
  }
  if (variable === "relative_humidity_2m") {
    return normalizeWeights(DIURNAL_SHAPES.temperature_2m[cityId].map((w) => 2 - w));
  }
  if (variable === "precipitation") {
    return [0.95, 1.02, 0.92, 0.86, 0.94, 1.12, 1.16, 1.03];
  }
  return normalizeWeights(DIURNAL_SHAPES.pm2_5[cityId]);
}

export async function getMockStatistics({ locationId = "ALL", split = "all", variable = "pm2_5" }) {
  await new Promise((resolve) => setTimeout(resolve, 140));

  const varMeta = VARIABLE_BY_KEY[variable] || VARIABLE_BY_KEY.pm2_5;
  const splitMeta = SPLIT_BY_ID[split] || SPLIT_BY_ID.all;
  const baseTable = REAL_AUDIT_STATS[varMeta.key] || REAL_AUDIT_STATS.pm2_5;
  const factor = SPLIT_FACTORS[splitMeta.id] || SPLIT_FACTORS.all;

  const byCity = LOCATIONS_META.map((loc) => {
    const base = baseTable[loc.id];
    // Voi Val (05-10/2025): Sydney (Nam ban cau) dang mua dong nen tang nhe nguoc lai Bac ban cau
    const localMeanFactor =
      splitMeta.id === "val" && loc.hemisphere === "south" ? 1.12 : factor.mean;
    const mean = Number((base.mean * localMeanFactor).toFixed(2));
    const median = Number((base.median * localMeanFactor).toFixed(2));
    const std = Number((base.std * factor.std).toFixed(2));
    const min = base.min;
    const max = splitMeta.id === "val" ? Number(Math.max(mean * 1.4, base.max * 0.78).toFixed(2)) : base.max;

    return {
      location_id: loc.id,
      name: loc.name,
      count: splitMeta.countPerCity,
      min,
      median,
      mean,
      max,
      std,
      is_exact_audit: splitMeta.id === "all",
    };
  });

  const scopedRows =
    locationId === "ALL" ? byCity : byCity.filter((row) => row.location_id === locationId);
  const summary = computePooledSummary(scopedRows, splitMeta.countPerCity);

  // Chuoi 12 thang (mo phong neo theo mean thuc te)
  const monthly = Array.from({ length: 12 }, (_, mIdx) => {
    const values = {};
    for (const row of byCity) {
      const weights = getSeasonalWeights(varMeta.key, row.location_id);
      values[row.location_id] = Number(Math.max(0, row.mean * weights[mIdx]).toFixed(2));
    }
    return { month: mIdx + 1, values };
  });

  // Chuoi 8 khung gio dia phuong (mo phong neo theo mean thuc te & nhan dinh EDA)
  const diurnalByCity = {};
  for (const row of byCity) {
    const weights = getDiurnalWeights(varMeta.key, row.location_id);
    diurnalByCity[row.location_id] = UTC_HOURS.map((h, hIdx) => ({
      hour_local: h,
      mean: Number(Math.max(0, row.mean * weights[hIdx]).toFixed(2)),
    }));
  }

  const diurnal = UTC_HOURS.map((h, hIdx) => {
    if (locationId !== "ALL" && diurnalByCity[locationId]) {
      return diurnalByCity[locationId][hIdx];
    }
    const avg =
      byCity.reduce((acc, r) => acc + diurnalByCity[r.location_id][hIdx].mean, 0) / byCity.length;
    return { hour_local: h, mean: Number(avg.toFixed(2)) };
  });

  // Heatmap Gio dia phuong x Thang (khi chon 1 thanh pho)
  const targetCity = locationId === "ALL" ? "L01" : locationId;
  const targetRow = byCity.find((r) => r.location_id === targetCity) || byCity[0];
  const mWeights = getSeasonalWeights(varMeta.key, targetRow.location_id);
  const dWeights = getDiurnalWeights(varMeta.key, targetRow.location_id);
  const heatmap = UTC_HOURS.map((h, hIdx) => ({
    hour_local: h,
    cells: mWeights.map((mw, mIdx) => ({
      month: mIdx + 1,
      value: Number(Math.max(0, targetRow.mean * mw * dWeights[hIdx]).toFixed(2)),
    })),
  }));

  // Thong tin phu theo thanh pho (lay tu so lieu that audit 02_variable_audit_detail.csv)
  const cityExtras = {};
  for (const loc of LOCATIONS_META) {
    const pm25Mean = REAL_AUDIT_STATS.pm2_5[loc.id].mean;
    const pm10Mean = REAL_AUDIT_STATS.pm10[loc.id].mean;
    cityExtras[loc.id] = {
      pm10_pm25_ratio: Number((pm10Mean / pm25Mean).toFixed(2)),
      wind_mean: REAL_AUDIT_STATS.wind_speed_10m[loc.id].mean,
      humidity_mean: REAL_AUDIT_STATS.relative_humidity_2m[loc.id].mean,
      precip_mean: REAL_AUDIT_STATS.precipitation[loc.id].mean,
      ozone_mean: REAL_AUDIT_STATS.ozone[loc.id].mean,
      co_mean: REAL_AUDIT_STATS.carbon_monoxide[loc.id].mean,
      so2_mean: REAL_AUDIT_STATS.sulphur_dioxide[loc.id].mean,
    };
  }

  return {
    scope: {
      location_id: locationId,
      split: splitMeta.id,
      variable: varMeta.key,
      label: varMeta.label,
      short_label: varMeta.shortLabel,
      unit: varMeta.unit,
      decimals: varMeta.decimals,
      date_range: splitMeta.dateRange,
    },
    summary,
    by_city: byCity,
    monthly,
    diurnal,
    diurnal_by_city: diurnalByCity,
    heatmap,
    heatmap_city_id: targetRow.location_id,
    city_extras: cityExtras,
    correlations: REAL_SPEARMAN_CORRELATIONS,
    source: {
      is_mock: true,
      has_exact_audit_summary: splitMeta.id === "all",
      providers: DATASET_META.providers,
      note:
        splitMeta.id === "all"
          ? "Min/Median/Mean/Max/Std từng thành phố và hệ số Spearman là số liệu thực từ báo cáo audit/EDA; đường tháng/giờ và trung vị gộp là mô phỏng chờ nối GET /statistics."
          : "Số liệu phân tách Train/Val/Test và đường tháng/giờ là dữ liệu mô phỏng neo theo thống kê tổng thể thực — sẽ đồng bộ chính xác khi nối GET /statistics.",
    },
  };
}
