from pathlib import Path
import pandas as pd
from config import *

# Khởi tạo thư mục đọc dữ liệu thô và lưu báo cáo (đồng bộ trực tiếp với fetch_data.py)
BASE_DIR = Path(__file__).resolve().parent.parent.parent
RAW_DIR = BASE_DIR / "data" / "raw" / "parquet_format"
REPORTS_DIR = BASE_DIR / "reports" / "audit"
REPORTS_DIR.mkdir(parents=True, exist_ok=True)


def check_time_continuity(df: pd.DataFrame) -> dict:
    """Kiểm tra tính liên tục, trùng lặp và sự đồng nhất của 8 mốc 3h chuẩn UTC."""
    ts = pd.to_datetime(df["timestamp_utc"], utc=True)
    valid_hours = {0, 3, 6, 9, 12, 15, 18, 21}

    dup_count = int(ts.duplicated().sum())
    broken_steps = int((ts.diff().dt.total_seconds().dropna() != 10800).sum())
    off_grid = int((~ts.dt.hour.isin(valid_hours) | (ts.dt.minute != 0)).sum())

    return {
        "total_rows": len(df),
        "start_utc": str(ts.iloc[0]),
        "end_utc": str(ts.iloc[-1]),
        "dup_utc": dup_count,
        "broken_3h_steps": broken_steps,
        "off_grid_utc": off_grid,
    }


def max_consecutive_nan(series: pd.Series) -> int:
    """Tính số lượng giá trị NaN liên tiếp dài nhất trong một cột."""
    is_na = series.isna()
    if not is_na.any():
        return 0
    return int(is_na.groupby((~is_na).cumsum()).sum().max())


def count_physical_errors(series: pd.Series, col_name: str) -> int:
    """Đếm số giá trị vi phạm biên vật lý hợp lệ của từng biến."""
    if col_name == "temperature_2m":
        return int(((series < -60) | (series > 60)).sum())
    if col_name == "relative_humidity_2m":
        return int(((series < 0) | (series > 100)).sum())
    if col_name == "wind_direction_10m":
        return int(((series < 0) | (series > 360)).sum())
    return int((series < 0).sum())


def audit_city_variables(df: pd.DataFrame, loc_id: str, city_name: str) -> pd.DataFrame:
    """Thống kê khuyết thiếu, lỗi vật lý và phân phối cơ bản cho từng biến của một thành phố."""
    variables = AQ_VARIABLES + WEATHER_VARIABLES
    rows = []

    for col in variables:
        s = df[col]
        missing_count = int(s.isna().sum())

        rows.append({
            "location_id": loc_id,
            "city": city_name,
            "variable": col,
            "missing_count": missing_count,
            "missing_pct": round((missing_count / len(df)) * 100, 2),
            "max_consec_nan": max_consecutive_nan(s),
            "physical_err": count_physical_errors(s, col),
            "min": round(float(s.min()), 2),
            "median": round(float(s.median()), 2),
            "mean": round(float(s.mean()), 2),
            "max": round(float(s.max()), 2),
            "std": round(float(s.std()), 2),
        })

    return pd.DataFrame(rows)


def main():
    summary_rows = []
    detail_list = []

    for loc_id, info in LOCATIONS.items():
        city_name = info["name"]
        raw_path = RAW_DIR / f"{loc_id}_{city_name}.parquet"
        df = pd.read_parquet(raw_path)

        # 1. Kiểm tra trục thời gian UTC và các chỉ số từng biến
        time_info = check_time_continuity(df)
        var_df = audit_city_variables(df, loc_id, city_name)
        detail_list.append(var_df)

        # 2. Tổng hợp kết quả toàn vẹn của thành phố
        pm_cross = int((df["pm10"] < df["pm2_5"]).sum())
        summary_rows.append({
            "location_id": loc_id,
            "city": city_name,
            **time_info,
            "total_nan": int(var_df["missing_count"].sum()),
            "physical_err": int(var_df["physical_err"].sum()),
            "pm10_lt_pm25": pm_cross,
        })

    df_summary = pd.DataFrame(summary_rows)
    df_detail = pd.concat(detail_list, ignore_index=True)

    print("\n================ TỔNG QUAN TOÀN VẸN 5 THÀNH PHỐ ================")
    print(df_summary.to_string(index=False))

    print("\n================ CHI TIẾT THỐNG KÊ THEO BIẾN ================")
    print(df_detail.to_string(index=False))

    df_summary.to_csv(REPORTS_DIR / "01_integrity_summary.csv", index=False)
    df_detail.to_csv(REPORTS_DIR / "02_variable_audit_detail.csv", index=False)
    print(f"\n>>> Đã lưu báo cáo kiểm toán tại: {REPORTS_DIR}")


if __name__ == "__main__":
    main()