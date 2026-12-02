from pathlib import Path
import pandas as pd
from config import LOCATIONS, AQ_VARIABLES, WEATHER_VARIABLES

# Định nghĩa các đường dẫn
BASE_DIR = Path(__file__).resolve().parent.parent
RAW_DIR = BASE_DIR / "raw" / "csv_format"
AUDIT_DIR = BASE_DIR / "reports" 
AUDIT_DIR.mkdir(parents=True, exist_ok=True)


# Hàm kiểm tra tính liên tục của cột timestamp_local trong DataFrame df
def check_time_continuity(df: pd.DataFrame) -> dict:
    """
    Kiểm tra tính liên tục của cột timestamp_local trong DataFrame df.
    Trả về dict với các thông tin:
    - total_rows: tổng số dòng dữ liệu
    - start_time / end_time: mốc thời gian đầu và cuối
    - duplicate_timestamps: số lượng timestamp_local bị trùng lặp
    - broken_3h_steps: số lượng bước thời gian không liên tục 3h
    """
    # Bắt buộc ép kiểu về datetime vì file CSV lưu thời gian dưới dạng chuỗi (string)
    ts = pd.to_datetime(df["timestamp_local"])

    dups = int(ts.duplicated().sum())
    time_diffs = ts.diff().dt.total_seconds().dropna()
    gaps = int((time_diffs != 10800).sum())  # 10800 giây = 3 giờ

    return {
        "total_rows": len(df),
        "start_time": str(ts.iloc[0]),
        "end_time": str(ts.iloc[-1]),
        "duplicate_timestamps": dups,
        "broken_3h_steps": gaps,
    }


# Hàm tính số lượng NaN liên tiếp dài nhất trong một cột
def get_max_consecutive_nan(series: pd.Series) -> int:
    """Hàm hỗ trợ tính số lượng NaN liên tiếp dài nhất trong một cột."""
    is_na = series.isna()
    if not is_na.any():
        return 0
    # Nhóm các chuỗi True/False liên tiếp và lấy tổng lớn nhất của nhóm True
    groups = (~is_na).cumsum()
    return int(is_na.groupby(groups).sum().max())


# Hàm kiểm toán dữ liệu từng giờ của một thành phố, tính các chỉ số thống kê cơ bản cho từng biến.
def audit_single_city(df: pd.DataFrame, loc_id: str, city_name: str) -> pd.DataFrame:
    """
    Kiểm toán dữ liệu từng giờ của một thành phố, tính các chỉ số thống kê cơ bản cho từng biến.
    Trả về DataFrame với các cột: location_id, city, variable, missing_count, missing_pct, max_consec_nan, negative_count, min, median, mean, max, std.
    """
    # Tạo danh sách các biến cần kiểm toán
    variables = AQ_VARIABLES + WEATHER_VARIABLES
    audit_data = []

    # Lặp qua từng biến và tính các chỉ số thống kê cơ bản
    for col in variables:
        missing_count = df[col].isna().sum()
        missing_pct = round((missing_count / len(df)) * 100, 2)
        max_consec_nan = get_max_consecutive_nan(df[col])
        negative_count = (df[col] < 0).sum() if col != 'temperature_2m' else 0
        min_val = round(df[col].min(), 2)
        median_val = round(df[col].median(), 2)
        mean_val = round(df[col].mean(), 2)
        max_val = round(df[col].max(), 2)
        std_val = round(df[col].std(), 2)

        audit_data.append({
            "location_id": loc_id,
            "city": city_name,
            "variable": col,
            "missing_count": missing_count,
            "missing_pct": missing_pct,
            "max_consec_nan": max_consec_nan,
            "negative_count": negative_count,
            "min": min_val,
            "median": median_val,
            "mean": mean_val,
            "max": max_val,
            "std": std_val
        })

    return pd.DataFrame(audit_data)


# Hàm chính để kiểm toán dữ liệu từng giờ của tất cả các thành phố, in ra báo cáo sơ bộ và lưu báo cáo kiểm toán tổng hợp ra file CSV.
def main():
    all_audits = []

    for loc_id, info in LOCATIONS.items():
        city_slug = info["name"].lower().replace(" ", "")
        raw_path = RAW_DIR / f"{loc_id}_{city_slug}.csv"
        df = pd.read_csv(raw_path, parse_dates=["timestamp_local"])

        cont_report = check_time_continuity(df)
        pm_cross_err = int((df["pm10"] < df["pm2_5"]).sum())

        # In ra báo cáo sơ bộ kiểm toán dữ liệu cho từng thành phố
        print(f"\n================ KIỂM TOÁN SƠ BỘ: {loc_id} ({info['name']}) ================")
        print(f"- Tổng số dòng dữ liệu             : {cont_report['total_rows']}")
        print(f"- Mốc thời gian đầu                : {cont_report['start_time']}")
        print(f"- Mốc thời gian cuối               : {cont_report['end_time']}")
        print(f"- Số dòng timestamp trùng lặp      : {cont_report['duplicate_timestamps']}")
        print(f"- Số bước thời gian 3h bị gián đoạn: {cont_report['broken_3h_steps']}")
        print(f"- Số dòng pm10 < pm2_5             : {pm_cross_err} ({pm_cross_err / len(df) * 100:.2f}%)")

        city_audit_df = audit_single_city(df, loc_id, info["name"])
        print(city_audit_df.to_string(index=False))
        all_audits.append(city_audit_df)

    # Xuất toàn bộ bảng kiểm toán 5 thành phố ra 1 file CSV tổng hợp
    summary_df = pd.concat(all_audits, ignore_index=True)
    out_csv = AUDIT_DIR / "raw_data_audit_5cities.csv"
    summary_df.to_csv(out_csv, index=False)
    print(f"\n>>> Đã lưu báo cáo kiểm toán tổng hợp tại: {out_csv}")


if __name__ == "__main__":
    main()
