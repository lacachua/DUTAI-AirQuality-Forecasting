from pathlib import Path
import numpy as np
import pandas as pd
from config import LOCATIONS

BASE_DIR = Path(__file__).resolve().parent.parent
RAW_DIR = BASE_DIR / "raw"
PROCESSED_DIR = BASE_DIR / "processed"
PROCESSED_DIR.mkdir(parents=True, exist_ok=True)

BASE_COLS = [
    "pm2_5", "pm10", "carbon_monoxide", "nitrogen_dioxide", "sulphur_dioxide",
    "ozone", "temperature_2m", "relative_humidity_2m", "wind_speed_10m", "precipitation",
]
FEATURE_COLS = [
    "month_sin", "month_cos", "hour_sin", "hour_cos",
    "wind_dir_sin", "wind_dir_cos",
    "pm25_lag_24h", "pm25_rolling_mean_24h",
]
TARGET_COL = "pm25_t_plus24"


def build_features(df_panel: pd.DataFrame, include_target: bool = True) -> pd.DataFrame:
    """Làm sạch cấu trúc/vật lý và tạo bộ đặc trưng nhân quả + target cho từng địa điểm."""
    df = df_panel.copy()
    df["timestamp_utc"] = pd.to_datetime(df["timestamp_utc"], utc=True)
    result = []

    for loc_id, group in df.groupby("location_id", sort=True):
        tz_name = LOCATIONS[loc_id]["timezone"]  # type: ignore

        # =====================================================================
        # BƯỚC 1: CLEAN DATA (Làm sạch cấu trúc lưới thời gian & ràng buộc vật lý)
        # =====================================================================
        # 1.1. Khử trùng lặp mốc thời gian và ép lên lưới 3h UTC liên tục của riêng thành phố
        group = group.drop_duplicates("timestamp_utc").sort_values("timestamp_utc")
        grid = pd.date_range(group["timestamp_utc"].min(), group["timestamp_utc"].max(), freq="3h", tz="UTC")
        city = group.set_index("timestamp_utc").reindex(grid)
        city.index.name = "timestamp_utc"
        city["location_id"] = loc_id

        # 1.2. Chuẩn hóa bất nhất vật lý chéo: bụi thô PM10 luôn bao hàm bụi mịn PM2.5 (PM10 >= PM2.5)
        invalid_pm_mask = city["pm10"] < city["pm2_5"]
        if invalid_pm_mask.any():
            city.loc[invalid_pm_mask, "pm10"] = city.loc[invalid_pm_mask, "pm2_5"]
            print(f"[Clean Data] {loc_id}: Đã chuẩn hóa {int(invalid_pm_mask.sum())} dòng có pm10 < pm2_5.")

        # =====================================================================
        # BƯỚC 2: FEATURE ENGINEERING (Đặc trưng lịch sử nhân quả & biến mục tiêu)
        # =====================================================================
        city["pm25_lag_24h"] = city["pm2_5"].shift(8)
        city["pm25_rolling_mean_24h"] = city["pm2_5"].rolling(window=8, min_periods=8).mean()
        if include_target:
            city[TARGET_COL] = city["pm2_5"].shift(-8)

        # =====================================================================
        # BƯỚC 3: CYCLICAL ENCODING (Chu kỳ thời gian địa phương & vector hướng gió)
        # =====================================================================
        city = city.reset_index()
        local_dt = city["timestamp_utc"].dt.tz_convert(tz_name)
        city["month_sin"] = np.sin(2 * np.pi * (local_dt.dt.month - 1) / 12)
        city["month_cos"] = np.cos(2 * np.pi * (local_dt.dt.month - 1) / 12)
        city["hour_sin"] = np.sin(2 * np.pi * local_dt.dt.hour / 24)
        city["hour_cos"] = np.cos(2 * np.pi * local_dt.dt.hour / 24)

        wind_rad = np.deg2rad(city["wind_direction_10m"])
        city["wind_dir_sin"] = np.sin(wind_rad)
        city["wind_dir_cos"] = np.cos(wind_rad)

        result.append(city)

    df_out = pd.concat(result, ignore_index=True).sort_values(["location_id", "timestamp_utc"]).reset_index(drop=True)
    cols = ["timestamp_utc", "location_id"] + BASE_COLS + FEATURE_COLS + ([TARGET_COL] if include_target else [])
    return df_out[cols]


def main():
    panel_path = RAW_DIR / "panel_3hour.parquet"
    if panel_path.exists():
        df_raw = pd.read_parquet(panel_path)
    else:
        df_raw = pd.concat(
            [pd.read_parquet(RAW_DIR / "parquet_format" / f"{k}_{v['name']}.parquet") for k, v in LOCATIONS.items()],
            ignore_index=True,
        )

    df_dataset = build_features(df_raw, include_target=True)
    df_dataset.to_parquet(PROCESSED_DIR / "dataset_24h.parquet", index=False)

    df_main = df_dataset[df_dataset["timestamp_utc"] >= "2022-11-01 00:00:00+00:00"]
    print(f"Hoàn tất dataset_24h : {df_dataset.shape} (Chuẩn: 58.480 x 21)")
    print(f"Missing từ 01/11/2022: {df_main[FEATURE_COLS].isna().sum().to_dict()}")


if __name__ == "__main__":
    main()