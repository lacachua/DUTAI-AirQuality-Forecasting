# Báo cáo Tổng hợp Chuẩn hóa Hyperparameter Tuning — Ridge, Random Forest và XGBoost

**Dự án:** DUTAI Air Quality Forecasting (Module 3 — Dự báo PM2.5 tại `t+24h` cho 5 thành phố `L01`–`L05`)  
**Dataset:** `data/final/dataset_24h_split.parquet` (Train: **36.440** mẫu, Validation: **7.320** mẫu; **Test không sử dụng**)  
**Giao thức thống nhất:** 3 expanding time-based folds với purge 24 giờ (`src/cross_validation.py`), tối ưu **MAE**, seed chính **42**, không clip dự báo âm tùy tiện, preprocessor luôn fit riêng bên trong từng fold.

## 1. Tóm tắt 3 Expanding-Window Folds dùng chung

| Fold | Train Start (UTC) | Train End (UTC) | Max Target (t+24h) | Val Start (UTC) | Val End (UTC) | Train (sau purge) | Purged | Val | Thành phố |
|---:|---|---|---|---|---|---:|---:|---:|---:|
| 1 | 2022-11-01T00:00:00Z | 2023-06-15T15:00:00Z | 2023-06-16T15:00:00Z | 2023-06-16T18:00:00Z | 2024-01-30T09:00:00Z | 9,070 | 40 | 9,110 | 5 |
| 2 | 2022-11-01T00:00:00Z | 2024-01-29T09:00:00Z | 2024-01-30T09:00:00Z | 2024-01-30T12:00:00Z | 2024-09-14T03:00:00Z | 18,180 | 40 | 9,110 | 5 |
| 3 | 2022-11-01T00:00:00Z | 2024-09-13T03:00:00Z | 2024-09-14T03:00:00Z | 2024-09-14T06:00:00Z | 2025-04-29T21:00:00Z | 27,290 | 40 | 9,110 | 5 |

## 2. Bảng so sánh chính trên Validation (Seed 42 — 7.320 mẫu)

*(Đơn vị MAE và RMSE: **µg/m³**; R² là hệ số xác định, không phải độ chính xác phần trăm. Kết quả dưới đây là đánh giá trên **Validation**, không phải tập Test.)*

| Model | Feature set | Baseline MAE (µg/m³) | Best CV MAE (µg/m³) | Tuned MAE (µg/m³) | Tuned RMSE (µg/m³) | Tuned R² | Cải thiện MAE vs Persistence |
|---|---|---:|---:|---:|---:|---:|---:|
| Persistence | None | 7.7912 | 8.1327 | **7.7912** | 14.1148 | 0.5083 | — |
| Ridge Regression | F1 | 7.3002 | 7.4731 | **7.2945** | 12.4079 | 0.6201 | -0.4967 (6.38%) |
| Ridge Regression | F2 | 7.2318 | 7.4250 | **7.2174** | 12.3451 | 0.6239 | -0.5737 (7.36%) |
| Random Forest | F1 | 7.2197 | 7.2648 | **7.0840** | 12.3516 | 0.6235 | -0.7071 (9.08%) |
| Random Forest | F2 | 7.0634 | 7.2138 | **6.9348** | 12.2767 | 0.6280 | -0.8564 (10.99%) |
| XGBoost Global | F1 | 7.2214 | 7.1127 | **6.8656** | 12.6920 | 0.6025 | -0.9256 (11.88%) |
| XGBoost Global | F2 | 7.0426 | 7.0605 | **6.8128** | 12.8463 | 0.5927 | -0.9784 (12.56%) |

![So sánh MAE trước và sau tuning](figures/model_comparison_before_after_tuning.png)

## 3. Kết quả CV theo từng fold (3 Expanding Folds dùng chung, chỉ trên Train)

| Model | Feature set | Stage | Fold 1 MAE (µg/m³) | Fold 2 MAE (µg/m³) | Fold 3 MAE (µg/m³) | CV MAE Mean (µg/m³) | CV MAE SD (µg/m³) |
|---|---|---|---:|---:|---:|---:|---:|
| Persistence | None | baseline | 7.0025 | 7.3905 | 10.0051 | 8.1327 | 1.6331 |
| Ridge Regression | F1 | baseline | 6.9177 | 6.7031 | 8.8975 | 7.5061 | 1.2098 |
| Ridge Regression | F1 | tuned | 6.8539 | 6.6732 | 8.8924 | 7.4731 | 1.2324 |
| Ridge Regression | F2 | baseline | 6.8126 | 6.7680 | 8.8749 | 7.4852 | 1.2037 |
| Ridge Regression | F2 | tuned | 6.6491 | 6.7513 | 8.8745 | 7.4250 | 1.2563 |
| Random Forest | F1 | baseline | 6.7817 | 6.5295 | 8.7027 | 7.3380 | 1.1886 |
| Random Forest | F1 | tuned | 6.6751 | 6.4773 | 8.6420 | 7.2648 | 1.1968 |
| Random Forest | F2 | baseline | 6.7132 | 6.5081 | 8.5968 | 7.2727 | 1.1513 |
| Random Forest | F2 | tuned | 6.6062 | 6.4654 | 8.5699 | 7.2138 | 1.1765 |
| XGBoost Global | F1 | baseline | 6.9335 | 6.5340 | 9.1505 | 7.5393 | 1.4095 |
| XGBoost Global | F1 | tuned | 6.3096 | 6.3457 | 8.6828 | 7.1127 | 1.3599 |
| XGBoost Global | F2 | baseline | 6.7898 | 6.5842 | 8.9182 | 7.4307 | 1.2923 |
| XGBoost Global | F2 | tuned | 6.2603 | 6.2940 | 8.6271 | 7.0605 | 1.3568 |

![CV MAE theo từng fold](figures/model_comparison_cv_by_fold.png)

## 4. Best Hyperparameters, Thời gian Tuning & Chi phí Huấn luyện

| Model | Feature set | Số cấu hình thử | Thời gian tuning (s) | Thời gian refit (s) | Best Hyperparameters |
|---|---|---:|---:|---:|---|
| Ridge Regression | F1 | 7 | 3.33 | 0.23 | `alpha=100` |
| Ridge Regression | F2 | 7 | 4.79 | 0.21 | `alpha=100` |
| Random Forest | F1 | 12 | 423.54 | 37.07 | `n_estimators=400, min_samples_split=5, min_samples_leaf=8, max_features=0.7, max_depth=24` |
| Random Forest | F2 | 12 | 453.57 | 43.27 | `n_estimators=400, min_samples_split=5, min_samples_leaf=8, max_features=0.7, max_depth=24` |
| XGBoost Global | F1 | 46 | 891.13 | 3.20 | `objective=reg:absoluteerror, max_depth=5, min_child_weight=8, learning_rate=0.05, n_estimators=237, subsample=0.64, colsample_bytree=0.6873, gamma=3.286, reg_alpha=0.1613, reg_lambda=1.061` |
| XGBoost Global | F2 | 46 | 836.26 | 1.89 | `objective=reg:absoluteerror, max_depth=6, min_child_weight=13, learning_rate=0.05, n_estimators=147, subsample=0.6063, colsample_bytree=0.6784, gamma=0.01094, reg_alpha=0.01247, reg_lambda=0.24` |

## 5. Độ ổn định qua 5 Seed `[0, 1, 2, 3, 4]` (không tune lại)

*(Ridge Regression hoàn toàn xác định nên không cần chạy lặp nhiều seed; tất cả metric dưới đây báo cáo trung bình ± độ lệch chuẩn mẫu `ddof=1` qua cùng 5 seed trên Validation.)*

| Nhóm | Model | Feature set | MAE (µg/m³, mean ± SD) | RMSE (µg/m³, mean ± SD) | R² (mean ± SD) |
|---|---|---|---:|---:|---:|
| extended | XGBoost Delta | F1 | 6.9261 ± 0.0111 | 12.3749 ± 0.0205 | 0.6221 ± 0.0013 |
| extended | XGBoost Delta | F2 | 6.8444 ± 0.0153 | 12.3519 ± 0.0167 | 0.6235 ± 0.0010 |
| main | Random Forest Tuned | F1 | 7.0947 ± 0.0128 | 12.3392 ± 0.0204 | 0.6242 ± 0.0012 |
| main | Random Forest Tuned | F2 | 6.9403 ± 0.0089 | 12.2688 ± 0.0173 | 0.6285 ± 0.0010 |
| main | XGBoost Global Baseline | F1 | 7.2841 ± 0.0512 | 12.6390 ± 0.0485 | 0.6058 ± 0.0030 |
| main | XGBoost Global Baseline | F2 | 7.0487 ± 0.0292 | 12.6825 ± 0.0265 | 0.6030 ± 0.0017 |
| main | XGBoost Global Tuned | F1 | 6.8607 ± 0.0060 | 12.6592 ± 0.0124 | 0.6045 ± 0.0008 |
| main | XGBoost Global Tuned | F2 | 6.8229 ± 0.0129 | 12.8825 ± 0.0441 | 0.5904 ± 0.0028 |

## 6. Kết quả Validation theo 5 thành phố (Seed 42 — Tuned F2)

| Thành phố | Persistence MAE | Ridge F2 MAE | Random Forest F2 MAE | XGBoost Global F2 MAE | XGBoost Delta F2 MAE |
|---|---:|---:|---:|---:|---:|
| L01 (Hanoi) | 18.7068 | 16.2447 | 16.0210 | 16.4749 | 16.1463 |
| L02 (DaNang) | 5.1738 | 5.7224 | 5.3760 | 4.9462 | 5.0693 |
| L03 (London) | 4.1054 | 3.7098 | 3.8310 | 3.5310 | 3.6428 |
| L04 (Cairo) | 5.4622 | 5.1671 | 4.6691 | 4.4988 | 4.6589 |
| L05 (Sydney) | 5.5078 | 5.2431 | 4.7771 | 4.6133 | 4.7973 |

![Validation MAE theo thành phố](figures/model_comparison_mae_by_city.png)

## 7. Phân tích sai số ở nồng độ PM2.5 cao và kiểm tra dự báo âm (Seed 42)

Thực tế cực đại trên Validation: **186.300 µg/m³** (`L01` Hanoi). Tất cả mô hình đều giữ nguyên đầu ra gốc (không clip dự báo âm).

| Model | Feature set | Neg count | Min pred | Max pred | >35 MAE (n=1,013) | >35 Bias | >50 MAE (n=527) | >50 Bias |
|---|---|---:|---:|---:|---:|---:|---:|---:|
| Persistence | None | 0 | 0.600 | 186.300 | 22.248 | -6.064 | 29.717 | -11.247 |
| Ridge Tuned | F1 | 0 | 1.270 | 119.796 | 18.593 | -12.106 | 26.724 | -21.588 |
| Ridge Tuned | F2 | 0 | 0.990 | 119.051 | 18.561 | -11.970 | 26.570 | -21.446 |
| Random Forest Tuned | F1 | 0 | 2.962 | 84.782 | 18.422 | -13.306 | 26.690 | -24.284 |
| Random Forest Tuned | F2 | 0 | 3.563 | 79.248 | 18.695 | -14.159 | 27.266 | -25.257 |
| XGBoost Global Tuned | F1 | 0 | 3.828 | 82.421 | 20.720 | -17.440 | 30.388 | -28.672 |
| XGBoost Global Tuned | F2 | 0 | 4.148 | 74.042 | 21.369 | -19.134 | 31.701 | -30.682 |
| XGBoost Delta | F2 | 0 | 3.613 | 125.878 | 19.738 | -13.720 | 28.322 | -23.327 |

![Actual vs Predicted trên Validation](figures/model_comparison_actual_vs_predicted.png)

## 8. Thực nghiệm mở rộng: So sánh XGBoost Global F2 vs Delta (tách khỏi bảng chính)

| Biến thể | Feature set | Val MAE (seed 42) | Val RMSE (seed 42) | Val R² (seed 42) | >50 MAE | >50 Bias | Số model triển khai |
|---|---|---:|---:|---:|---:|---:|---:|
| XGBoost Global Tuned | F2 | 6.8128 | 12.8463 | 0.5927 | 31.701 | -30.682 | 1 model |
| XGBoost Delta | F1 | 6.9143 | 12.3752 | 0.6221 | 27.652 | -22.380 | 1 model |
| XGBoost Delta | F2 | 6.8629 | 12.3606 | 0.6229 | 28.322 | -23.327 | 1 model |

### Ghi chú về nhánh mở rộng XGBoost PerCity (`03b_XGBoost_PerCity.ipynb`)

- Theo yêu cầu trực tiếp của người dùng, nhánh thực nghiệm **XGBoost PerCity không được chạy lại** trong đợt chuẩn hóa này; các artifact PerCity cũ từ PR #23 (`03b_XGBoost_PerCity.ipynb`, `xgboost_percity_val_metrics.csv`, `xgboost_percity_best_params.json`) được giữ nguyên để đối chiếu lịch sử và **không** gộp vào bảng so sánh đã chuẩn hóa.

- *Tham chiếu lịch sử PR #23 (chưa chuẩn hóa 3-fold/seed 42):* `XGBoost PerCity Tuned (F2, seed 0)` đạt MAE `6.7621`, RMSE `12.6727`, R² `0.6037` với chi phí vận hành 5 mô hình + 5 bộ tiền xử lý riêng.

## 9. Đối chiếu kết quả cũ (trước chuẩn hóa) và kết quả sau chuẩn hóa

- **Ridge (`dev`):** trước đây chỉ có baseline (`alpha=1.0`: F1 `7.3002`, F2 `7.2318`); sau chuẩn hóa CV + GridSearch (`alpha=100.0`), MAE cải thiện nhẹ xuống `7.2945` (F1) và `7.2174` (F2) đồng thời có đầy đủ CV theo 3 fold dùng chung.

- **Random Forest (PR #19):** trước đây tối ưu RMSE (`neg_root_mean_squared_error`) đạt F2 tuned MAE `6.9348`, RMSE `12.2767`, R² `0.6280`. Sau chuẩn hóa tối ưu MAE trên module CV chung, F2 tuned đạt MAE **`6.9348`**, RMSE **`12.2767`**, R² **`0.6280`**.

- **XGBoost Global (PR #23):** trước đây dùng 4 fold riêng, fit preprocessor trên toàn Train trước khi chia fold (leakage), dùng outer eval làm `eval_set` early stopping, sao chép tham số F2 cho F1, và trộn MAE trung bình 5 seed với RMSE/R² seed 0 (`6.8000` MAE / `12.8341` RMSE). Sau khi loại bỏ hoàn toàn leakage bằng 3 fold chung + preprocessor độc lập từng fold + inner early stopping 15% (purge 24h) + tuning độc lập F1/F2, kết quả chuẩn hóa seed 42 đạt F2 MAE **`6.8128`**, RMSE **`12.8463`**, R² **`0.5927`**.

## 10. Đánh đổi (Trade-off), phân biệt artifacts và quy trình chọn mô hình production

- **Không có mô hình nào vượt trội trên mọi tiêu chí:**
  - **Tối ưu MAE tổng thể (bảng chính):** **XGBoost Global Tuned (F2)** đạt Validation MAE thấp nhất **`6.8128 µg/m³`** (cải thiện **12.56%** so với Persistence), thời gian refit nhanh (`1.89s`), kích thước artifact nhỏ (`~0.56 MB`), nhưng tối ưu L1 (`reg:absoluteerror`) gây nén dự báo mạnh ở các đỉnh PM2.5 `> 50 µg/m³` (bias `-30.682 µg/m³`, RMSE `12.8463 µg/m³`).
  - **Tối ưu RMSE / R² (bảng chính):** **Random Forest Tuned (F2)** đạt RMSE tốt nhất bảng chính **`12.2767 µg/m³`** và R² **`0.6280`** (MAE `6.9348 µg/m³`), độ ổn định qua 5 seed cao, nhưng thời gian refit dài (`43.27s`) và kích thước pipeline `.joblib` lớn (`~122.7 MB`).
  - **Cân bằng vùng PM2.5 cao (nhánh mở rộng):** **XGBoost Delta (F2)** đánh đổi `+0.0501 µg/m³` MAE (`6.8629 µg/m³`) để cải thiện mạnh RMSE (`12.3606 µg/m³`), R² (`0.6229`) và giảm bias vùng `> 50 µg/m³` từ `-30.682` lên `-23.327 µg/m³` (vẫn còn underprediction đáng kể so với đỉnh thực tế `186.3 µg/m³`, không giải quyết triệt để cực trị), với cùng chi phí triển khai 1 mô hình nhẹ.
- **Quy trình chốt mô hình production (đã hoàn tất tại M04, bảo toàn tính khách quan của tập Test):**
  - Chi tiết so sánh đầy đủ **15 cấu hình ứng viên** (kèm phân tích F1/F2, vùng PM2.5 cao, residual, benchmark chi phí suy luận cục bộ và quyết định chốt) được trình bày tại [`notebooks/04_Model_Comparison.ipynb`](../../notebooks/04_Model_Comparison.ipynb) và lưu dạng machine-readable tại [`selected_model_config.json`](selected_model_config.json).
  - Theo đúng quy tắc ưu tiên Validation MAE chưa làm tròn của M04 (`src/model_selection.py`), **mô hình chính thức duy nhất được chốt cho M06 là `XGBoost Global Tuned (F2)`** (`model_version: m04-xgb-global-f2-v1`, `random_state: 42`, Validation MAE `6.812836 µg/m³`, giảm `12.56%` so với Persistence, vượt Persistence tại 5/5 thành phố, dung lượng artifact `~0.57 MB`).
  - `XGBoost Delta (F2)` (`MAE 6.8629`, `RMSE 12.3606`, `R² 0.6229`) và `Random Forest Tuned (F2)` (`MAE 6.9348`, `RMSE 12.2767`, `R² 0.6280`) được ghi nhận minh bạch là các đối chứng có ưu thế hơn ở RMSE/R² hoặc vùng đỉnh PM2.5 cao, nhưng không đảo ngược quy tắc MAE chính.
  - Tập **Test** (`14.560` mẫu, `11/2025–10/2026`) **chỉ được dùng một lần duy nhất trong M06 để đánh giá cuối cùng cho mô hình đã chốt** — không chạy nhiều ứng viên lên Test hay điều chỉnh lại mô hình sau khi xem kết quả Test.
- **Hướng dẫn bàn giao và tái tạo tối giản cho M06 (khi không có sẵn file `.joblib` vì `backend/model/*` bị `.gitignore`):**
  1. **Cách 1 (dùng trực tiếp artifacts local đã xác minh):** load `backend/model/xgboost/xgboost_f2_tuned.joblib` và `backend/model/xgboost/xgboost_f2_preprocessor.joblib`.
  2. **Cách 2 (tái tạo đúng pipeline từ `selected_model_config.json` trên Train, không tuning lại — đã xác minh tái lập khớp predictions Validation tới `7.11e-15`):**

```python
import json
from pathlib import Path
from sklearn.pipeline import Pipeline
from xgboost import XGBRegressor
from src.model_selection import clip_negative_predictions
from src.preprocessing import TARGET_COL, build_preprocessor, get_split_dataframes, load_split_dataset

cfg = json.loads(Path("reports/modeling/selected_model_config.json").read_text(encoding="utf-8"))
train_df, val_df, test_df = get_split_dataframes(load_split_dataset())
pipeline = Pipeline([
    ("preprocessor", build_preprocessor(feature_set=cfg["feature_set"], use_scaler=cfg["preprocessing"]["use_scaler"])),
    ("model", XGBRegressor(**cfg["hyperparameters"], random_state=cfg["random_state"], n_jobs=-1)),
])
pipeline.fit(train_df, train_df[TARGET_COL].to_numpy())
# Đánh giá 1 lần trên test_df, áp dụng hậu xử lý clip_negative_predictions(), rồi lưu backend/model/best_model.joblib
```

- **Phân biệt artifacts đã chuẩn hóa và artifacts lịch sử (PR #23):**
  - *Đã chuẩn hóa (M01–M04):* `cv_fold_summary.csv`, `model_comparison_*.csv`, `model_comparison_report.md`, `selected_model_config.json`, các biểu đồ `figures/model_comparison_*.png` và `figures/m04_*.png`, các file `ridge_*`, `random_forest_*`, `xgboost_val_*`, `xgboost_tuned_*`, `xgboost_delta_*`, `xgboost_search_results.csv`, `xgboost_refined_cv_results.csv`, `xgboost_best_params.json`.
  - *Lịch sử PR #23 (giữ nguyên để đối chiếu, không gộp vào bảng xếp hạng mới):* `03b_XGBoost_PerCity.ipynb`, `xgboost_percity_*`, `xgboost_baseline_report.md`, `xgboost_tuning_analysis_report.md`, và 2 biểu đồ cũ `figures/xgboost_f2_seed0_mae_by_city.png`, `figures/xgboost_f2_tuned_seed0_actual_vs_predicted.png`.
