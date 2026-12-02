import time
from pathlib import Path
import pandas as pd
import openmeteo_requests
import requests_cache
from retry_requests import retry
from config import *

# Tạo thư mục lưu trữ dữ liệu thô nếu chưa tồn tại
BASE_DIR = Path(__file__).resolve().parent.parent
RAW_DIR = BASE_DIR / "raw"
RAW_DIR.mkdir(parents=True, exist_ok=True)
RAW_DIR.joinpath("parquet_format").mkdir(parents=True, exist_ok=True)
RAW_DIR.joinpath("csv_format").mkdir(parents=True, exist_ok=True)

# Tạo session với caching và retry
cache_session = requests_cache.CachedSession(str(BASE_DIR / ".cache"), expire_after=3600)
retry_session = retry(cache_session, retries=5, backoff_factor=0.2)
openmeteo = openmeteo_requests.Client(session=retry_session)                # type: ignore

# Hàm tải dữ liệu từ Open-Meteo API
def fetch_open_meteo(url: str, lat: float, lon: float, hourly_vars: list, extra_params: dict = None,) -> pd.DataFrame: # type: ignore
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

    responses = openmeteo.weather_api(url, params=params)
    response = responses[0]
    hourly = response.Hourly()

    hourly_data = {
        "timestamp_utc": pd.date_range(
            start=pd.to_datetime(hourly.Time(), unit="s", utc=True),        # type: ignore
            end=pd.to_datetime(hourly.TimeEnd(), unit="s", utc=True),       # type: ignore
            freq=pd.Timedelta(seconds=hourly.Interval()),                   # type: ignore
            inclusive="left",
        )
    }

    for idx, var_name in enumerate(hourly_vars):
        hourly_data[var_name] = hourly.Variables(idx).ValuesAsNumpy()       # type: ignore

    return pd.DataFrame(data=hourly_data)


# Hàm căn chỉnh dữ liệu từng giờ từ 2 nguồn (AQ + Weather) về cùng một khung thời gian UTC, sau đó resample thành dữ liệu 3h.
def align_and_resample_3h(df_aq: pd.DataFrame, df_weather: pd.DataFrame, loc_id: str, tz_name: str) -> pd.DataFrame:
    """
    Căn chỉnh dữ liệu từng giờ từ 2 nguồn (AQ + Weather) về cùng một khung thời gian UTC, sau đó resample thành dữ liệu 3h.
    Các cột dữ liệu được tính trung bình (mean) trong khung 3h, riêng cột precipitation được tính tổng (sum).
    """
    time_utc_index = pd.date_range(
        start=f"{API_START_DATE} 00:00:00",
        end=f"{API_END_DATE} 23:00:00",
        freq="1h",
        tz="UTC",
    )

    # Căn chỉnh dữ liệu từng giờ từ 2 nguồn (AQ + Weather) về cùng một khung thời gian UTC
    df_aq_clean = (
        df_aq.drop_duplicates(subset=["timestamp_utc"])
        .set_index("timestamp_utc")
        .reindex(time_utc_index)
    )
    df_weather_clean = (
        df_weather.drop_duplicates(subset=["timestamp_utc"])
        .set_index("timestamp_utc")
        .reindex(time_utc_index)
    )

    # Kết hợp dữ liệu AQ + Weather thành một DataFrame duy nhất, chuyển sang múi giờ địa phương, và resample thành dữ liệu 3h
    df_1h = pd.concat([df_aq_clean, df_weather_clean], axis=1)
    df_1h.index = df_1h.index.tz_convert(tz_name)       # type: ignore

    agg_rules = {col: "mean" for col in df_1h.columns if col != "precipitation"}
    agg_rules["precipitation"] = "sum"

    df_3h = df_1h.resample("3h", label="left", closed="left").agg(
        {
            col: (lambda s: s.sum(min_count=1)) if func == "sum" else func
            for col, func in agg_rules.items()
        }
    )

    # Chuyển cột timestamp sang UTC và đặt lại index
    ts_utc = df_3h.index.tz_convert("UTC")              # type: ignore
    df_3h.index = df_3h.index.tz_localize(None)         # type: ignore
    df_3h.index.name = "timestamp_local"
    df_3h["timestamp_utc"] = ts_utc

    df_3h = df_3h.loc[TARGET_START_LOCAL:TARGET_END_LOCAL].copy()

    df_3h = df_3h.reset_index()
    df_3h.insert(0, "location_id", loc_id)
    cols_order = ["location_id", "timestamp_local", "timestamp_utc"] + AQ_VARIABLES + WEATHER_VARIABLES
    return df_3h[cols_order]



# Hàm chính để tải dữ liệu từ Open-Meteo API, căn chỉnh và resample thành dữ liệu 3h, sau đó lưu ra file Parquet và CSV.
def main():
    for loc_id, info in LOCATIONS.items():
        print(f"\n>>> Đang tải & xử lý cho {loc_id} ({info['name']})...")
        df_aq = fetch_open_meteo(
            AQ_API_URL, info["latitude"], info["longitude"], AQ_VARIABLES
        )
        time.sleep(1.0)

        df_weather = fetch_open_meteo(
            WEATHER_API_URL, info["latitude"], info["longitude"], WEATHER_VARIABLES, extra_params={"wind_speed_unit": "ms"},
        )
        time.sleep(1.0)

        df_3h = align_and_resample_3h(df_aq, df_weather, loc_id, info["timezone"])


        # Lưu dữ liệu 3h ra file Parquet và CSV
        out_path_parquet = RAW_DIR / f"parquet_format/{loc_id}_{info['name']}.parquet"
        df_3h.to_parquet(out_path_parquet, engine="pyarrow", index=False)

        out_path_csv = RAW_DIR / f"csv_format/{loc_id}_{info['name'].lower().replace(' ', '')}.csv"
        df_3h.to_csv(out_path_csv, index=False)

        print(f">>> Đã lưu thành công: {out_path_parquet}")
        print(f">>> Đã lưu thành công: {out_path_csv}")


if __name__ == "__main__":
    main()