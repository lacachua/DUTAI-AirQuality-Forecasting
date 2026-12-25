export { USE_MOCK } from "./config.js";

export const LOCATIONS_META = [
  {
    id: "L01",
    name: "Hà Nội",
    enName: "Hanoi",
    country: "Việt Nam",
    climate: "Nhiệt đới gió mùa",
    timezone: "Asia/Ho_Chi_Minh",
    latitude: 21.0285,
    longitude: 105.8542,
    hemisphere: "north",
    color: "#0284c7",
  },
  {
    id: "L02",
    name: "Đà Nẵng",
    enName: "DaNang",
    country: "Việt Nam",
    climate: "Ven biển nhiệt đới",
    timezone: "Asia/Ho_Chi_Minh",
    latitude: 16.0544,
    longitude: 108.2022,
    hemisphere: "north",
    color: "#14b8a6",
  },
  {
    id: "L03",
    name: "London",
    enName: "London",
    country: "Vương quốc Anh",
    climate: "Ôn đới hải dương",
    timezone: "Europe/London",
    latitude: 51.5074,
    longitude: -0.1278,
    hemisphere: "north",
    color: "#6366f1",
  },
  {
    id: "L04",
    name: "Cairo",
    enName: "Cairo",
    country: "Ai Cập",
    climate: "Sa mạc khô hạn",
    timezone: "Africa/Cairo",
    latitude: 30.0444,
    longitude: 31.2357,
    hemisphere: "north",
    color: "#f59e0b",
  },
  {
    id: "L05",
    name: "Sydney",
    enName: "Sydney",
    country: "Úc",
    climate: "Ven biển Nam bán cầu",
    timezone: "Australia/Sydney",
    latitude: -33.8688,
    longitude: 151.2093,
    hemisphere: "south",
    color: "#0f766e",
  },
];

export const LOCATION_BY_ID = Object.fromEntries(
  LOCATIONS_META.map((loc) => [loc.id, loc])
);

export const VARIABLES_META = [
  { key: "pm2_5", label: "PM2.5 (Bụi mịn)", shortLabel: "PM2.5", unit: "µg/m³", group: "pollutant", decimals: 2 },
  { key: "pm10", label: "PM10 (Bụi thô)", shortLabel: "PM10", unit: "µg/m³", group: "pollutant", decimals: 2 },
  { key: "carbon_monoxide", label: "CO (Carbon Monoxide)", shortLabel: "CO", unit: "µg/m³", group: "pollutant", decimals: 1 },
  { key: "nitrogen_dioxide", label: "NO₂ (Nitrogen Dioxide)", shortLabel: "NO₂", unit: "µg/m³", group: "pollutant", decimals: 2 },
  { key: "sulphur_dioxide", label: "SO₂ (Sulphur Dioxide)", shortLabel: "SO₂", unit: "µg/m³", group: "pollutant", decimals: 2 },
  { key: "ozone", label: "O₃ (Ozone)", shortLabel: "O₃", unit: "µg/m³", group: "pollutant", decimals: 1 },
  { key: "temperature_2m", label: "Nhiệt độ (2m)", shortLabel: "Nhiệt độ", unit: "°C", group: "weather", decimals: 2 },
  { key: "relative_humidity_2m", label: "Độ ẩm tương đối", shortLabel: "Độ ẩm", unit: "%", group: "weather", decimals: 1 },
  { key: "wind_speed_10m", label: "Tốc độ gió (10m)", shortLabel: "Tốc độ gió", unit: "m/s", group: "weather", decimals: 2 },
  { key: "precipitation", label: "Lượng mưa 3 giờ", shortLabel: "Lượng mưa", unit: "mm/3h", group: "weather", decimals: 2 },
];

export const VARIABLE_BY_KEY = Object.fromEntries(
  VARIABLES_META.map((v) => [v.key, v])
);

export const SPLIT_OPTIONS = [
  { id: "all", label: "Toàn bộ (11/2022 – 10/2026)", shortLabel: "Toàn bộ", countTotal: 58480, countPerCity: 11696, dateRange: "31/10/2022 – 31/10/2026" },
  { id: "train", label: "Tập Train (11/2022 – 04/2025)", shortLabel: "Train", countTotal: 36440, countPerCity: 7288, dateRange: "01/11/2022 – 29/04/2025" },
  { id: "val", label: "Tập Validation (05/2025 – 10/2025)", shortLabel: "Validation", countTotal: 7320, countPerCity: 1464, dateRange: "01/05/2025 – 30/10/2025" },
  { id: "test", label: "Tập Test (11/2025 – 10/2026)", shortLabel: "Test", countTotal: 14560, countPerCity: 2912, dateRange: "01/11/2025 – 30/10/2026" },
];

export const SPLIT_BY_ID = Object.fromEntries(
  SPLIT_OPTIONS.map((s) => [s.id, s])
);

export const UTC_HOURS = [0, 3, 6, 9, 12, 15, 18, 21];

export const DATASET_META = {
  periodLabel: "11/2022 – 10/2026",
  testMinDate: "2025-11-01",
  testMaxDate: "2026-10-30",
  rawRowsTotal: 58480,
  splitRowsTotal: 58320,
  pm10BelowPm25Count: 6,
  providers: ["CAMS Global", "ERA5", "Open-Meteo"],
};

export const FEATURE_LABELS = {
  pm2_5: "PM2.5 tại t",
  pm10: "PM10 tại t",
  pm25_rolling_mean_24h: "PM2.5 TB 24h",
  carbon_monoxide: "CO tại t",
  pm25_lag_24h: "PM2.5 (t−24h)",
  sulphur_dioxide: "SO₂ tại t",
  temperature_2m: "Nhiệt độ (2m)",
  nitrogen_dioxide: "NO₂ tại t",
  ozone: "O₃ tại t",
  precipitation: "Lượng mưa 3h",
  relative_humidity_2m: "Độ ẩm",
  wind_speed_10m: "Tốc độ gió",
  hour_sin: "Chu kỳ giờ (sin)",
  hour_cos: "Chu kỳ giờ (cos)",
  month_sin: "Chu kỳ tháng (sin)",
  month_cos: "Chu kỳ tháng (cos)",
  wind_dir_sin: "Hướng gió (sin)",
  wind_dir_cos: "Hướng gió (cos)",
};
