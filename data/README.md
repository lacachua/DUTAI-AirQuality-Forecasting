# Data Pipeline & Hướng dẫn sử dụng dữ liệu

## 1. Hai kịch bản sử dụng

### Trường hợp A: Sử dụng dữ liệu và artifact đã có sẵn trong repository
Repository đã bao gồm các dữ liệu và artifact chính sau khi chạy pipeline:
- Dữ liệu thô dạng Parquet của 5 thành phố tại `data/raw/parquet_format/`.
- Dataset đã chia tập Train/Val/Test và các artifact Joblib tại `data/final/`.
- Báo cáo kiểm toán dữ liệu tại `reports/audit/` và kết quả đối chứng F1/F2 tại `data/reports/03_feature_selection_val.csv`.

Nếu chỉ huấn luyện lại model, đánh giá trên tập Validation/Test, hoặc phát triển Backend API, **không cần chạy lại** `fetch_data.py` hay toàn bộ pipeline từ đầu.

### Trường hợp B: Chạy lại toàn bộ Data Pipeline từ đầu
Chạy tuần tự 5 script sau từ thư mục gốc của dự án:

```bash
# Bước 1: Thu thập dữ liệu AQ & Weather từ Open-Meteo và resample về lưới 3h UTC
uv run data/collection/fetch_data.py

# Bước 2: Kiểm toán tính liên tục thời gian, giá trị thiếu và biên vật lý
uv run data/collection/audit_data.py

# Bước 3: Làm sạch vật lý, tạo đặc trưng chu kỳ, hướng gió, lag/rolling 24h và target (t+24h)
uv run data/collection/feature_engineer.py

# Bước 4: Chia tập Train/Val/Test theo UTC, cắt biên chống rò rỉ và fit preprocessor trên Train
uv run data/collection/split_data.py

# Bước 5: Đối chứng bộ đặc trưng F1 vs F2 trên tập Validation
uv run data/collection/feature_selection.py
```

## 2. Mô tả các file đầu ra và mục đích sử dụng

| Đường dẫn | Mô tả & Mục đích sử dụng |
|---|---|
| `data/raw/parquet_format/L01_Hanoi.parquet` ... `L05_Sydney.parquet` | Dữ liệu thô đã đồng bộ lên lưới 3 giờ UTC của 5 thành phố (kèm `timestamp_local`). Nguồn dữ liệu gốc cho bước tạo đặc trưng và dự kiến phục vụ **History / Statistics API**. |
| `reports/audit/01_integrity_summary.csv`, `reports/audit/02_variable_audit_detail.csv` | Báo cáo kiểm toán tính toàn vẹn chuỗi thời gian và phân phối từng biến do `audit_data.py` tạo ra. |
| `data/processed/dataset_24h.parquet` | Dữ liệu sau khi làm sạch và tạo đầy đủ đặc trưng F1/F2 + target `pm25_t_plus24` (được tạo khi chạy `feature_engineer.py`). |
| `data/final/dataset_24h_split.parquet` | Dataset dùng cho **Modeling** (đã gán nhãn `split` = `train` / `val` / `test` và cắt biên chống rò rỉ t+24h). Cũng có thể dùng để đối chiếu lịch sử theo tập dữ liệu đã làm sạch. |
| `data/final/preprocessor_f2.joblib` | Bộ tiền xử lý `ColumnTransformer` cho tập đặc trưng F2 đã được fit trên `train` với `use_scaler=True`. |
| `data/final/prepared_f2.joblib` | Dictionary chứa `X_train`, `y_train`, `X_val`, `y_val`, `X_test`, `y_test`, `feature_names` đã transform sẵn từ `preprocessor_f2.joblib` (`use_scaler=True`). |
| `data/final/selected_feature_config.joblib` | Cấu hình mô hình và bộ đặc trưng tốt nhất trên tập Validation (kết quả từ `feature_selection.py`). |
| `data/reports/03_feature_selection_val.csv` | Bảng kết quả thực nghiệm đối chứng F1 vs F2 (MAE, RMSE, R²) trên tập Validation. |

## 3. Lưu ý quan trọng về tiền xử lý và Inference

- `preprocessor_f2.joblib` và `prepared_f2.joblib` hiện được tạo trong `split_data.py` với `use_scaler=True` (Median Impute + `StandardScaler` cho biến liên tục).
- **Ridge / Linear Regression** sử dụng scaling (`use_scaler=True`).
- **Random Forest** và **XGBoost** sử dụng `build_preprocessor(feature_set="F2", use_scaler=False)` theo cấu hình thực nghiệm hiện tại trong `feature_selection.py` (chỉ Median Impute, giữ nguyên thang đo gốc).
- Khi triển khai **inference**, phải sử dụng đúng **fitted preprocessor** tương ứng với model đã train (`use_scaler=True` cho mô hình tuyến tính hoặc `use_scaler=False` cho mô hình cây đã fit trên tập Train), tuyệt đối **không fit lại** preprocessor trên dữ liệu inference.
