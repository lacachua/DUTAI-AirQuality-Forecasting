# Báo cáo baseline XGBoost

**Ngày báo cáo:** 2026-12-19  
**Notebook:** [`notebooks/training/03_XGBoost.ipynb`](../../notebooks/training/03_XGBoost.ipynb)

## Mục tiêu

Xây dựng baseline XGBoost cho hai bộ đặc trưng F1 và F2, sau đó so sánh chúng trên cùng tập Validation. Persistence được đưa vào làm mốc tham chiếu.

## Dữ liệu và phương pháp

- Dữ liệu lấy từ `data/final/dataset_24h_split.parquet` theo temporal split hiện có.
- Train: **36.440** mẫu; Validation: **7.320** mẫu.
- F1 có **17** đặc trưng sau tiền xử lý; F2 có **23**.
- Cùng các mẫu Validation và target được dùng để đánh giá Persistence, XGBoost F1 và XGBoost F2.
- Tiền xử lý được fit trên Train; XGBoost dùng imputation và encoding, không scale đặc trưng.
- Không sử dụng tập Test và không tuning siêu tham số trên Validation.

### Cấu hình XGBoost

| Tham số | Giá trị |
|---|---:|
| `n_estimators` | 200 |
| `max_depth` | 6 |
| `learning_rate` | 0.08 |
| `subsample` | 0.8 |
| `colsample_bytree` | 0.8 |
| `random_state` | 42 |
| `objective` | `reg:squarederror` |

Đây là cấu hình baseline cố định, tham khảo cấu hình XGBoost có sẵn trong quy trình feature selection của dự án; kết quả không phải kết quả tuning.

## Kết quả Validation

| Mô hình | Bộ đặc trưng | Số mẫu | MAE | RMSE | R² | MAE cải thiện so với Persistence |
|---|---|---:|---:|---:|---:|---:|
| Persistence | — | 7.320 | 7.7912 | 14.1148 | 0.5083 | — |
| XGBoost | F1 | 7.320 | 7.2214 | **12.5541** | **0.6110** | 0.5698 (7.31%) |
| XGBoost | F2 | 7.320 | **7.0426** | 12.6673 | 0.6040 | **0.7486 (9.61%)** |

MAE/RMSE có đơn vị µg/m³. Metric được lưu với độ chính xác đầy đủ trong CSV; bảng trên được làm tròn để dễ đọc.

### Nhận xét

- XGBoost F2 đạt MAE thấp nhất và cải thiện MAE khoảng **9.61%** so với Persistence.
- XGBoost F1 đạt RMSE thấp hơn và R² cao hơn F2 trên cohort Validation này.
- Kết quả cho thấy F2 chưa tốt hơn F1 ở mọi metric; cần giữ các chỉ số cạnh nhau khi so sánh, thay vì chọn cấu hình chỉ dựa vào một chỉ số.

## Đầu ra

- Metrics tổng hợp: [`xgboost_val_metrics.csv`](metrics/xgboost_val_metrics.csv)
- Dự báo từng mẫu: [`xgboost_val_predictions.csv`](predictions/xgboost_val_predictions.csv)
- Notebook huấn luyện và đánh giá: [`03_XGBoost.ipynb`](../../notebooks/training/03_XGBoost.ipynb)

File predictions chứa **21.960** dòng: 7.320 mẫu cho mỗi nhóm Persistence, XGBoost F1 và XGBoost F2.

## Xác minh

- Notebook được chạy end-to-end; 7/7 code cells thực thi thành công.
- Đã kiểm tra F1 và F2 có cùng các cặp `location_id`–`timestamp_utc` và cùng target Validation.
- Bộ test dự án: **56 passed**.

## Giới hạn

Đây là baseline ban đầu, không phải đánh giá cuối cùng. Chưa thực hiện tuning, đánh giá trên Test, hoặc phân tích feature importance. Tập Test cần được giữ lại cho đánh giá cuối cùng sau khi quy trình lựa chọn mô hình được chốt.
