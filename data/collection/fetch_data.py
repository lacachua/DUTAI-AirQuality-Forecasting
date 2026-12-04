import time
from pathlib import Path
import pandas as pd
import openmeteo_requests
import requests_cache
from retry_requests import retry
from config import *

# Khởi tạo thư mục lưu trữ (parents=True tự động tạo luôn thư mục cha RAW_DIR)
BASE_DIR = Path(__file__).resolve().parent.parent
RAW_DIR = BASE_DIR / "raw"
(RAW_DIR / "parquet_format").mkdir(parents=True, exist_ok=True)
(RAW_DIR / "csv_format").mkdir(parents=True, exist_ok=True)

# Khởi tạo Open-Meteo client kèm cache và tự động thử lại khi lỗi mạng
cache_session = requests_cache.CachedSession(str(BASE_DIR / ".cache"), expire_after=3600)
retry_session = retry(cache_session, retries=5, backoff_factor=0.2)
openmeteo = openmeteo_requests.Client(session=retry_session)  # type: ignore


def fetch_open_meteo(url: str,lat: float, lon: float, hourly_vars: list, extra_params: dict = None) -> pd.DataFrame: # type: ignore
    """Tải dữ liệu từng giờ từ Open-Meteo SDK ở múi giờ chuẩn UTC."""
    params = {
        "latitude": lat,
        "longitude": lon,
        "start_date": API_START_DATE,
        "end_date": API_END_DATE,
        "hourly": hourly_vars,
        "timezone": "UTC",
    }
    if extra_params:
        params.update(extra_params)

    hourly = openmeteo.weather_api(url, params=params)[0].Hourly()

    hourly_data = {
        "timestamp_utc": pd.date_range(
            start=pd.to_datetime(hourly.Time(), unit="s", utc=True),      # type: ignore
            end=pd.to_datetime(hourly.TimeEnd(), unit="s", utc=True),     # type: ignore
            freq=pd.Timedelta(seconds=hourly.Interval()),                 # type: ignore
            inclusive="left",
        )
    }
    for idx, var_name in enumerate(hourly_vars):
        hourly_data[var_name] = hourly.Variables(idx).ValuesAsNumpy()     # type: ignore

    return pd.DataFrame(hourly_data)


def align_and_resample_3h(df_aq: pd.DataFrame, df_weather: pd.DataFrame,loc_id: str,tz_name: str) -> pd.DataFrame:
    """
    Đồng bộ dữ liệu AQ và Weather lên lưới 1h UTC, tính tổng mưa 3h nhân quả (t-2h, t-1h, t),
    và trích xuất các mốc 3 giờ chuẩn UTC (00h, 03h, ..., 21h) kèm giờ địa phương.
    """
    time_utc_index = pd.date_range(
        start=f"{API_START_DATE} 00:00:00",
        end=f"{API_END_DATE} 23:00:00",
        freq="1h",
        tz="UTC",
    )

    # 1. Căn chỉnh 2 bảng lên cùng lưới 1h UTC (từ 2022-10-30 00:00) và ghép ngang
    df_aq_1h = df_aq.drop_duplicates("timestamp_utc").set_index("timestamp_utc").reindex(time_utc_index)
    df_weather_1h = df_weather.drop_duplicates("timestamp_utc").set_index("timestamp_utc").reindex(time_utc_index)
    df_1h = pd.concat([df_aq_1h, df_weather_1h], axis=1)

    # 2. Tính tổng lượng mưa 3 giờ nhân quả trên lưới 1h TRƯỚC khi lọc mốc 3h
    df_1h["precipitation"] = df_1h["precipitation"].rolling(window=3, min_periods=3).sum()

    # 3. Lọc đúng 8 mốc 3h UTC và cắt từ 2022-10-31 00:00 UTC (lúc này 00h ngày 31/10 đã đủ dữ liệu 30/10)
    is_3h_utc = (df_1h.index.hour % 3 == 0) & (df_1h.index.minute == 0) # type: ignore
    df_3h = df_1h.loc[is_3h_utc].loc[TARGET_START_LOCAL:TARGET_END_LOCAL].copy()

    print(
        f"  Missing (NaN) Sau 3h: {df_3h.isna().sum().sum()}"
    )

    # 4. Tạo cột timestamp_local, location_id và sắp xếp lại thứ tự cột
    df_3h["timestamp_local"] = df_3h.index.tz_convert(tz_name).tz_localize(None)
    df_3h["location_id"] = loc_id
    df_3h = df_3h.reset_index().rename(columns={"index": "timestamp_utc"})

    cols_order = ["location_id", "timestamp_utc", "timestamp_local"] + AQ_VARIABLES + WEATHER_VARIABLES
    return df_3h[cols_order]


def main():
    for loc_id, info in LOCATIONS.items():
        print(f"\n>>> Đang tải & xử lý cho {loc_id} ({info['name']})...")

        df_aq = fetch_open_meteo(
            AQ_API_URL, info["latitude"], info["longitude"], AQ_VARIABLES,
            extra_params={"domains": "cams_global"},
        )
        time.sleep(1.0)

        df_weather = fetch_open_meteo(
            WEATHER_API_URL, info["latitude"], info["longitude"], WEATHER_VARIABLES,
            extra_params={"wind_speed_unit": "ms", "models": "era5"},
        )
        time.sleep(1.0)

        df_3h = align_and_resample_3h(df_aq, df_weather, loc_id, info["timezone"])

        city_slug = info["name"].lower().replace(" ", "")
        out_path_parquet = RAW_DIR / "parquet_format" / f"{loc_id}_{info['name']}.parquet"
        out_path_csv = RAW_DIR / "csv_format" / f"{loc_id}_{city_slug}.csv"

        df_3h.to_parquet(out_path_parquet, engine="pyarrow", index=False)
        df_3h.to_csv(out_path_csv, index=False)
        print(f">>> Đã lưu: {out_path_parquet.name} & {out_path_csv.name}")


if __name__ == "__main__":
    main()