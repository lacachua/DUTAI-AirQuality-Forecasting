# data/collection/preprocessing.py
from sklearn.compose import ColumnTransformer
from sklearn.impute import SimpleImputer
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import OneHotEncoder, StandardScaler

try:
    from data.collection.config import LOCATIONS
except ModuleNotFoundError:
    from config import LOCATIONS

F1_NUM_COLS = [
    "pm2_5", "pm10", "carbon_monoxide", "nitrogen_dioxide", "sulphur_dioxide",
    "ozone", "temperature_2m", "relative_humidity_2m", "wind_speed_10m", "precipitation",
]
F1_CYC_COLS = ["wind_dir_sin", "wind_dir_cos"]
F2_NUM_COLS = F1_NUM_COLS + ["pm25_lag_24h", "pm25_rolling_mean_24h"]
F2_CYC_COLS = ["month_sin", "month_cos", "hour_sin", "hour_cos"] + F1_CYC_COLS
CAT_COLS = ["location_id"]
TARGET_COL = "pm25_t_plus24"


def build_preprocessor(feature_set: str = "F2", use_scaler: bool = True) -> ColumnTransformer:
    """
    Tạo bộ tiền xử lý dùng chung cho split_data, feature_selection, modeling và inference.
    Thứ tự transformer cố định: num -> cyc -> cat.
    - use_scaler=True : Median Impute + StandardScaler cho biến liên tục (Ridge/Linear).
    - use_scaler=False: Chỉ Median Impute, giữ nguyên thang đo gốc (Random Forest/XGBoost).
    """
    if feature_set not in {"F1", "F2"}:
        raise ValueError(f"feature_set không hợp lệ: {feature_set}. Chỉ nhận 'F1' hoặc 'F2'.")

    num_cols = F1_NUM_COLS if feature_set == "F1" else F2_NUM_COLS
    cyc_cols = F1_CYC_COLS if feature_set == "F1" else F2_CYC_COLS
    num_steps = [("imp", SimpleImputer(strategy="median"))]
    if use_scaler:
        num_steps.append(("scl", StandardScaler())) #type:ignore

    transformers = [
        ("num", Pipeline(num_steps), num_cols),
        ("cyc", SimpleImputer(strategy="median"), cyc_cols), #type:ignore
    ]

    transformers.append((
        "cat",
        OneHotEncoder(
            categories=[sorted(LOCATIONS.keys())],  #type:ignore
            sparse_output=False,
            handle_unknown="ignore",
        ),
        CAT_COLS,
    ))

    return ColumnTransformer(
        transformers=transformers,
        remainder="drop",
        verbose_feature_names_out=False,
    )