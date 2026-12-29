import { FEATURE_LABELS, LOCATION_BY_ID } from "../../shared/constants.js";
import { addHoursUtc, buildUtcTimestamp } from "./forecastUtils.js";

// Nguon neo thong ke THAT tu 02_variable_audit_detail.csv (tong 58.480 ban ghi tho)
const CITY_PROFILE = {
  L01: { mean: 45.79, std: 28.34, min: 0.6, max: 232.8, winterPeak: 1.48, summerDip: 0.66, peakHour: 20, offsetHours: 7 },
  L02: { mean: 19.05, std: 10.61, min: 0.6, max: 149.9, winterPeak: 1.12, summerDip: 0.88, peakHour: 11, offsetHours: 7 },
  L03: { mean: 9.57, std: 6.95, min: 0.2, max: 71.5, winterPeak: 1.24, summerDip: 0.82, peakHour: 8, offsetHours: 0 },
  L04: { mean: 22.41, std: 13.34, min: 0.5, max: 145.8, winterPeak: 1.32, summerDip: 0.78, peakHour: 6, offsetHours: 2 },
  L05: { mean: 10.67, std: 6.2, min: 0.3, max: 64.0, winterPeak: 1.22, summerDip: 0.84, peakHour: 18, offsetHours: 11 },
};

function seededNoise(seedStr) {
  let hash = 2166136261;
  for (let i = 0; i < seedStr.length; i += 1) {
    hash ^= seedStr.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return ((hash >>> 0) % 10000) / 10000;
}

function estimateMockPm25(locationId, isoUtc) {
  const loc = LOCATION_BY_ID[locationId] || LOCATION_BY_ID.L01;
  const prof = CITY_PROFILE[locationId] || CITY_PROFILE.L01;
  const d = new Date(isoUtc);
  const month = d.getUTCMonth() + 1;
  const dayOfYear = Math.floor(
    (Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()) -
      Date.UTC(d.getUTCFullYear(), 0, 0)) /
      86400000
  );
  const localHour = (d.getUTCHours() + prof.offsetHours + 24) % 24;

  // Phan hoa chu ky mua giua Bac ban cau va Nam ban cau
  const phaseShift = loc.hemisphere === "south" ? Math.PI : 0;
  const seasonalWave = Math.cos(((month - 1) / 12) * 2 * Math.PI + phaseShift);
  const seasonalMult =
    seasonalWave >= 0
      ? 1 + (prof.winterPeak - 1) * seasonalWave
      : 1 + (1 - prof.summerDip) * seasonalWave;

  // Chu ky sinh hoat theo gio dia phuong
  const diurnalWave = Math.cos(((localHour - prof.peakHour) / 24) * 2 * Math.PI);
  const diurnalMult = 1 + 0.16 * diurnalWave;

  // Dao dong da ngay (synoptic wave) + nhieu nhe co tinh lap lai (deterministic)
  const synoptic = 1 + 0.19 * Math.sin((dayOfYear / 5.5) * 2 * Math.PI + locationId.charCodeAt(2));
  const noise = (seededNoise(`${locationId}:${isoUtc}`) - 0.5) * 0.24;

  const raw = prof.mean * seasonalMult * diurnalMult * synoptic * (1 + noise);
  return Number(Math.min(prof.max * 0.85, Math.max(prof.min, raw)).toFixed(2));
}

function buildMockTopFeatures(locationId, currentPm25, prediction, inputTime) {
  const delta = prediction - currentPm25;
  const prof = CITY_PROFILE[locationId] || CITY_PROFILE.L01;
  const rollingMean = Number((currentPm25 * 0.94 + prof.mean * 0.06).toFixed(1));
  const windVal = locationId === "L03" ? 4.2 : locationId === "L01" ? 1.8 : 2.7;

  const f1Contrib = Number((delta * 0.52 + (currentPm25 - prof.mean) * 0.22).toFixed(2));
  const f2Contrib = Number((delta * 0.31 + (rollingMean - prof.mean) * 0.12).toFixed(2));
  const windDirectionSign = delta >= 0 ? 1 : -1;
  const f3Contrib = Number(
    (windDirectionSign * Math.max(0.8, Math.abs(delta) * 0.24 + seededNoise(inputTime) * 1.4)).toFixed(2)
  );

  const items = [
    {
      feature: "pm2_5",
      label: FEATURE_LABELS.pm2_5,
      contribution: f1Contrib === 0 ? 1.2 : f1Contrib,
      feature_value: currentPm25,
      unit: "µg/m³",
    },
    {
      feature: "pm25_rolling_mean_24h",
      label: FEATURE_LABELS.pm25_rolling_mean_24h,
      contribution: f2Contrib === 0 ? 0.65 : f2Contrib,
      feature_value: rollingMean,
      unit: "µg/m³",
    },
    {
      feature: "wind_speed_10m",
      label: FEATURE_LABELS.wind_speed_10m,
      contribution: locationId === "L03" ? -Math.abs(f3Contrib) : f3Contrib,
      feature_value: windVal,
      unit: "m/s",
    },
  ];

  return items.sort((a, b) => Math.abs(b.contribution) - Math.abs(a.contribution));
}

export async function getMockForecast({ locationId, date, hourUtc }) {
  // Mo phong do tre mang rat nhe de thay ro trang thai loading
  await new Promise((resolve) => setTimeout(resolve, 260));

  const inputTime = buildUtcTimestamp(date, hourUtc);
  const targetTime = addHoursUtc(inputTime, 24);

  // Tao chuoi lich su 7 ngay (56 moc, buoc 3h, ket thuc dung tai t)
  const history = [];
  for (let stepsAgo = 55; stepsAgo >= 0; stepsAgo -= 1) {
    const ts = addHoursUtc(inputTime, -stepsAgo * 3);
    history.push({
      timestamp_utc: ts,
      pm2_5: estimateMockPm25(locationId, ts),
    });
  }

  const currentPm25 = history[history.length - 1].pm2_5;
  const referenceCams = estimateMockPm25(locationId, targetTime);

  // Du bao mo phong gan voi CAMS (sai so thuc te ~ 4-11% tuy thoi diem)
  const biasFactor = (seededNoise(`pred:${locationId}:${inputTime}`) - 0.48) * 0.14;
  const prof = CITY_PROFILE[locationId] || CITY_PROFILE.L01;
  const prediction = Number(
    Math.max(prof.min, referenceCams * (1 + biasFactor) + (currentPm25 - referenceCams) * 0.12).toFixed(2)
  );

  return {
    location_id: locationId,
    input_time: inputTime,
    target_time: targetTime,
    prediction,
    reference_cams: referenceCams,
    current_pm25: currentPm25,
    top_features: buildMockTopFeatures(locationId, currentPm25, prediction, inputTime),
    model_version: "XGBoost-F2 · Mock UI",
    is_mock: true,
    history,
  };
}
