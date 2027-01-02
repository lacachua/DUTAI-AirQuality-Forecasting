# XGBoost: tuning và phân tích kết quả

**Ngày:** 2026-12-21  
**Notebook:** [`03_XGBoost.ipynb`](../../notebooks/training/03_XGBoost.ipynb)  
**Mục tiêu:** dự báo PM2.5 sau 24 giờ bằng một mô hình toàn cục cho L01–L05. Metric chính là MAE (µg/m³); RMSE và R² là metric phụ.

## Tóm tắt

- Dùng pipeline F2, không scale; tiền xử lý fit trên Train.
- Tuning dùng 4 expanding-window folds theo thời gian trên Train; mỗi fold có gap 24 giờ trước khối đánh giá. Không dùng Test.
- Random search 40 cấu hình chọn `reg:absoluteerror` làm objective có kết quả CV tốt hơn trong lần lấy mẫu này.
- Cấu hình cuối được chọn: `max_depth=5`, `learning_rate=0.02`, `n_estimators=567`; CV MAE trung bình vòng hai là **7.0523**.
- Trên Validation, tuned F2 có MAE trung bình 5 seed **6.8000 ± 0.0066**, thấp hơn default F2 (**7.0487 ± 0.0292**) và Persistence (**7.7912**).
- Phân tích seed 0 cho thấy tuned tốt hơn theo MAE tổng thể và theo từng thành phố, nhưng **kém default trong các mẫu thực tế trên 35 µg/m³**, đặc biệt trên 50 µg/m³; cả hai mô hình XGBoost đều đánh giá thấp PM2.5 cao.

## Dữ liệu và phương pháp

- Nguồn: `dataset_24h_split.parquet`, temporal split của dự án.
- Train: **36.440** dòng; Validation: **7.320** dòng.
- F1 có 17 đặc trưng sau tiền xử lý; F2 có 23. F2 bổ sung lag/rolling PM2.5 và chu kỳ tháng/giờ.
- `location_id` được one-hot; dùng một XGBoost toàn cục, không tách theo thành phố.
- Dùng lại `load_split_dataset`, `get_split_dataframes`, `prepare_features_and_target` và các hàm trong `src/evaluation.py`.
- Test không được dùng trong tuning, huấn luyện hoặc báo cáo này.

## Bước 1 — Cross-validation theo thời gian trên Train

Khối đánh giá mỗi fold dài 6 tháng. Huấn luyện dùng mọi timestamp nhỏ hơn thời điểm bắt đầu đánh giá trừ 24 giờ.

| Fold | Dải đánh giá UTC | Train (dòng) | Đánh giá (dòng) |
|---|---|---:|---:|
| 1 | 2023-05-01 00:00 – 2023-10-31 21:00 | 7.200 | 7.360 |
| 2 | 2023-11-01 00:00 – 2024-04-30 21:00 | 14.560 | 7.280 |
| 3 | 2024-05-01 00:00 – 2024-10-31 21:00 | 21.840 | 7.360 |
| 4 | 2024-11-01 00:00 – 2025-04-30 21:00 | 29.200 | 7.200 |

| Fold | CV MAE với early stopping | Best iteration |
|---|---:|---:|
| 1 | 6.8630 | 62 |
| 2 | 6.5314 | 90 |
| 3 | 6.4392 | 150 |
| 4 | 9.2332 | 74 |

Baseline cố định của nhóm (200 cây, depth 6, learning rate 0.08, subsample/colsample 0.8) đạt MAE lần lượt **7.1392 / 6.6906 / 6.4768 / 9.2641**, trung bình **7.3927**. Persistence đạt **7.4639 / 7.1313 / 7.3659 / 10.7186**, trung bình **8.1699**. Baseline XGBoost tốt hơn Persistence trên cả bốn fold; Fold 4 khó nhất ở cả hai.

## Bước 2 — Random search 40 cấu hình

`ParameterSampler(n_iter=40, random_state=42)` lấy mẫu từ không gian tham số đã yêu cầu. Mỗi cấu hình chấm bằng cùng CV Train, learning rate 0.05, tối đa 1.000 cây và early stopping 40.

### Top 8 theo MAE CV trung bình

| Hạng | Objective | Depth | Child weight | Subsample | Colsample | Gamma | Reg lambda | Reg alpha | MAE CV TB |
|---:|---|---:|---:|---:|---:|---:|---:|---:|---:|
| 1 | `reg:absoluteerror` | 5 | 17 | 0.9934 | 0.8361 | 0.6565 | 1.2083 | 0.9350 | 7.0637 |
| 2 | `reg:absoluteerror` | 5 | 8 | 0.6400 | 0.6873 | 3.2860 | 1.0614 | 0.1613 | 7.0646 |
| 3 | `reg:absoluteerror` | 6 | 13 | 0.6063 | 0.6784 | 0.0109 | 0.2400 | 0.0125 | 7.0683 |
| 4 | `reg:absoluteerror` | 6 | 14 | 0.9812 | 0.8227 | 0.0045 | 5.2544 | 1.8536 | 7.0701 |
| 5 | `reg:absoluteerror` | 4 | 3 | 0.6697 | 0.6630 | 0.0065 | 3.0518 | 0.0069 | 7.0750 |
| 6 | `reg:absoluteerror` | 5 | 19 | 0.8424 | 0.7117 | 0.0289 | 6.5799 | 0.4278 | 7.0765 |
| 7 | `reg:absoluteerror` | 5 | 2 | 0.6968 | 0.6393 | 2.2890 | 18.5358 | 0.0646 | 7.0768 |
| 8 | `reg:absoluteerror` | 6 | 7 | 0.6254 | 0.9632 | 0.2560 | 0.5773 | 0.2021 | 7.0800 |

| Objective | Số cấu hình | MAE CV tốt nhất | MAE CV trung bình |
|---|---:|---:|---:|
| `reg:absoluteerror` | 19 | 7.0637 | 7.0886 |
| `reg:squarederror` | 21 | 7.2350 | 7.2858 |

Trong mẫu search này, objective có chênh lệch trung bình lớn nhất giữa các mức được so sánh; `reg_alpha` là yếu tố số có chênh lệch theo nhóm tứ phân vị lớn nhất. Đây là quan sát mô tả từ 40 cấu hình, không phải kết luận nhân quả. [CSV đầy đủ 40 cấu hình](tuning/xgboost_search_results.csv).

## Bước 3 — Tinh chỉnh ba cấu hình dẫn đầu

Ba cấu hình đầu Bước 2 được đánh giá lại tại learning rate 0.05 và 0.02, tối đa 2.500 cây, early stopping 60. Độ lệch chuẩn là độ lệch chuẩn mẫu giữa bốn fold.

| Cấu hình từ Bước 2 | Learning rate | MAE CV TB | SD giữa fold | Trung vị best_iteration |
|---|---:|---:|---:|---:|
| Top 1 | 0.05 | 7.0637 | 1.3689 | 260 |
| Top 1 | 0.02 | 7.0714 | 1.3718 | 431.5 |
| Top 2 | 0.05 | 7.0641 | 1.3893 | 236.5 |
| Top 2 | 0.02 | **7.0523** | 1.3924 | 567 |
| Top 3 | 0.05 | 7.0654 | 1.4389 | 181.5 |
| Top 3 | 0.02 | 7.0612 | 1.4118 | 504.5 |

Top 2 tại learning rate 0.02 có MAE thấp nhất, thấp hơn Top 1 ở cả learning rate được thử. Vì vậy cấu hình này được chọn theo CV, không phải theo Validation. Hạ learning rate không cải thiện nhất quán và mức giảm trung bình trên ba cấu hình là nhỏ; số vòng cây lại tăng.

### Cấu hình được chọn

| Tham số | Giá trị |
|---|---:|
| `objective` | `reg:absoluteerror` |
| `max_depth` | 5 |
| `min_child_weight` | 8 |
| `subsample` | 0.6400 |
| `colsample_bytree` | 0.6873 |
| `gamma` | 3.2860 |
| `reg_lambda` | 1.0614 |
| `reg_alpha` | 0.1613 |
| `learning_rate` | 0.02 |
| `n_estimators` | 567 |

Cấu hình được lưu ở [`xgboost_best_params.json`](tuning/xgboost_best_params.json).

## Bước 4 — Đánh giá cuối trên Validation

Huấn luyện trên toàn bộ Train, không early stopping. Mỗi cấu hình chạy seed 0–4. Bảng dưới báo MAE trung bình ± SD mẫu qua năm seed; RMSE và R² là seed 0. Cải thiện Persistence tính từ MAE trung bình.

| Mô hình | Feature set | MAE TB ± SD (µg/m³) | RMSE seed 0 | R² seed 0 | Cải thiện MAE so với Persistence |
|---|---|---:|---:|---:|---:|
| Persistence | — | 7.7912 | 14.1148 | 0.5083 | — |
| XGBoost default | F1 | 7.2841 ± 0.0512 | **12.5794** | **0.6095** | 6.51% |
| XGBoost tuned | F1 | 6.8527 ± 0.0094 | 12.6695 | 0.6039 | 12.05% |
| XGBoost default | F2 | 7.0487 ± 0.0292 | 12.6889 | **0.6027** | 9.53% |
| XGBoost tuned | F2 | **6.8000 ± 0.0066** | 12.8341 | 0.5935 | **12.72%** |

Tuned cải thiện MAE so với default ở cả F1 và F2, nhưng default có RMSE/R² seed 0 tốt hơn. Các file lưu theo schema repo: [metrics](metrics/xgboost_tuned_val_metrics.csv) và [predictions](predictions/xgboost_tuned_val_predictions.csv). Predictions có năm seed cho default/tuned ở cả F1/F2 và một bộ Persistence; MAE SD được báo trong báo cáo này vì schema metrics chung không có cột SD.

## Bước 5 — Phân tích sâu F2, seed 0

Các bảng dưới tính từ dự báo seed 0 đã lưu. Bias là `y_pred - y_true`; bias âm cho thấy xu hướng dự báo thấp. Theo thành phố, MAE tính bằng `evaluate_by_location`.

### Theo thành phố

| Thành phố | Persistence MAE | Default MAE | Tuned MAE | Default bias | Tuned bias |
|---|---:|---:|---:|---:|---:|
| L01 | 18.707 | 16.653 | 16.436 | -5.549 | -8.961 |
| L02 | 5.174 | 5.510 | 4.934 | +2.459 | +1.242 |
| L03 | 4.105 | 3.778 | 3.520 | +1.238 | +0.552 |
| L04 | 5.462 | 4.654 | 4.520 | -0.004 | -0.855 |
| L05 | 5.508 | 4.828 | 4.619 | +0.981 | +0.215 |

Tuned có MAE thấp hơn default ở từng thành phố, nhưng bias ở L01 và L04 âm hơn default.

### Theo PM2.5 thực tế

| Nhóm thực tế | Số mẫu | Phương pháp | MAE (µg/m³) | Bias (µg/m³) |
|---|---:|---|---:|---:|
| Tất cả | 7.320 | Persistence | 7.791 | +0.063 |
| | | Default | 7.085 | -0.175 |
| | | Tuned | **6.806** | -1.561 |
| > 35 µg/m³ | 1.013 | Persistence | 22.248 | -6.064 |
| | | Default | **20.130** | -15.483 |
| | | Tuned | 21.229 | -18.998 |
| > 50 µg/m³ | 527 | Persistence | 29.717 | -11.247 |
| | | Default | **29.395** | -26.944 |
| | | Tuned | 31.560 | -30.607 |

Ở toàn bộ cohort, tuned có MAE tốt nhất. Nhưng tại PM2.5 >35 và >50, tuned có MAE cao hơn default và bias âm hơn. Ở nhóm >50, tuned MAE 31.560 so với 29.395 của default; cả hai mô hình XGBoost đều đánh giá thấp đáng kể, tuned thấp hơn mạnh hơn.

### Giá trị cực đại

PM2.5 thực tế lớn nhất là **186.300 µg/m³**, tại L01, 2025-08-12 15:00 UTC. Dự báo lớn nhất của default là **97.105 µg/m³**; tuned là **71.184 µg/m³**. So sánh cực đại toàn tập này không phải sai số tại cùng timestamp; tuy vậy nó cho thấy mô hình tuned bị giới hạn rõ ở đuôi nồng độ cao.

### Biểu đồ

- [MAE theo thành phố: Persistence, default, tuned](figures/xgboost_f2_seed0_mae_by_city.png)
- [Scatter tuned: dự báo so với thực tế, đường y = x](figures/xgboost_f2_tuned_seed0_actual_vs_predicted.png)

Scatter cho thấy dự báo bị nén ở vùng PM2.5 cao: nhiều giá trị thực tế trên 75–100 µg/m³ vẫn có dự báo quanh hoặc dưới 70 µg/m³.

### Top 8 feature importance theo gain

Mô hình tuned F2 được huấn luyện lại trên toàn bộ Train với seed 0 để lấy gain; không dự báo/đánh giá lại Validation trong bước này.

| Hạng | Đặc trưng | Gain |
|---:|---|---:|
| 1 | `pm2_5` | 14557.975 |
| 2 | `location_id_L01` | 6128.184 |
| 3 | `carbon_monoxide` | 4457.816 |
| 4 | `pm10` | 4261.812 |
| 5 | `location_id_L05` | 2446.996 |
| 6 | `pm25_rolling_mean_24h` | 1817.863 |
| 7 | `location_id_L03` | 1644.089 |
| 8 | `location_id_L04` | 1424.728 |

Gain là tổng mức cải thiện loss do các split dùng đặc trưng đó tạo ra, không phải phần trăm đóng góp hay quan hệ nhân quả. Việc các biến location xuất hiện trong top 8 không có nghĩa là đã huấn luyện mô hình riêng theo thành phố; đây vẫn là một mô hình toàn cục.

## Bước 7 — Thử target delta

### CV Train và quy tắc chọn

Biến thể delta + `reg:absoluteerror` có MAE CV trung bình **7.1221**, cao hơn mốc absolute-target + `reg:absoluteerror` **0.0576 µg/m³** (trong giới hạn 0.10). Bias OOF ở nhóm thực tế >50 µg/m³ chuyển từ **-27.3768** lên **-22.9711 µg/m³**, cải thiện **4.4057 µg/m³**. Biến thể đạt cả hai tiêu chí đặt trước và được chọn. Các objective/target khác không đạt điều kiện MAE.

### Validation sau khi chọn

Delta được huấn luyện 5 seed trên Train; default và tuned được lấy từ dự báo đã lưu ở Bước 4. MAE là trung bình ± SD mẫu qua seed; RMSE/R² là seed 0.

| Mô hình | Feature set | MAE TB ± SD (µg/m³) | RMSE seed 0 | R² seed 0 |
|---|---|---:|---:|---:|
| Default | F1 | 7.2841 ± 0.0512 | 12.5794 | 0.6095 |
| Tuned | F1 | **6.8527 ± 0.0094** | 12.6695 | 0.6039 |
| Delta | F1 | 6.9273 ± 0.0110 | **12.3593** | **0.6230** |
| Default | F2 | 7.0487 ± 0.0292 | 12.6889 | 0.6027 |
| Tuned | F2 | **6.8000 ± 0.0066** | 12.8341 | 0.5935 |
| Delta | F2 | 6.8402 ± 0.0229 | **12.3682** | **0.6225** |

Persistence đạt MAE **7.7912**, RMSE **14.1148**, R² **0.5083**. Delta tốt hơn default và Persistence về MAE ở cả F1/F2, nhưng MAE chưa thấp hơn tuned. Đổi lại, delta có RMSE thấp hơn và R² cao hơn hai mô hình XGBoost kia trên cả hai bộ đặc trưng.

### Vùng PM2.5 cao và giới hạn

Các MAE/bias sau gộp năm seed:

| Feature set | Nhóm thực tế | Mô hình | MAE (µg/m³) | Bias (µg/m³) |
|---|---|---|---:|---:|
| F1 | >50 | Default | 27.603 | -23.061 |
| F1 | >50 | Tuned | 30.419 | -28.657 |
| F1 | >50 | Delta | 27.779 | -22.855 |
| F2 | >50 | Persistence | 29.717 | -11.247 |
| F2 | >50 | Default | 29.630 | -27.341 |
| F2 | >50 | Tuned | 31.572 | -30.543 |
| F2 | >50 | Delta | **28.584** | **-24.198** |

Delta cải thiện MAE vùng cao so với tuned trên F1/F2 và so với default trên F2; trên F1, MAE >50 của delta nhỉnh hơn default 0.176. Bias vùng cao vẫn âm đáng kể. Với F2, dự báo lớn nhất của delta seed 0 là **121.797 µg/m³**, vẫn thấp hơn cực đại thực tế **186.300 µg/m³**; cực đại seed 0 của default/tuned lần lượt là **97.105/71.184 µg/m³**.

**Đánh giá:** delta là lựa chọn đáng tiếp tục khảo sát nếu ưu tiên RMSE/R² và giảm sai số ở đuôi cao, nhưng chưa thay tuned nếu chỉ tối ưu MAE tổng thể và chưa giải quyết triệt để underprediction cực trị. Bước tiếp theo có thể thử trọng số mẫu theo nồng độ hoặc objective Huber, chỉ lựa chọn bằng CV trên Train; không quay lại tinh chỉnh dựa trên Validation hiện tại.

## Kết luận và giới hạn

Tuned được chọn ban đầu vì CV MAE thấp nhất trong vòng tinh chỉnh; delta được chọn sau đó theo quy tắc CV đặt trước về MAE và bias >50. Validation cho thấy tuned vẫn có MAE tổng thể thấp nhất, trong khi delta đạt RMSE/R² tốt hơn và xử lý vùng cao tốt hơn ở một số so sánh. Bias vùng cao vẫn âm mạnh và cực đại còn bị dự báo thấp. Cần xem delta là một đánh đổi có triển vọng, không phải lời giải hoàn chỉnh cho các đỉnh PM2.5; mọi thử nghiệm tiếp theo phải tiếp tục lựa chọn bằng CV Train.

## Tệp liên quan

- [Notebook thí nghiệm](../../notebooks/training/03_XGBoost.ipynb)
- [Kết quả 40 cấu hình random search](tuning/xgboost_search_results.csv)
- [Kết quả CV các biến thể delta](tuning/xgboost_delta_cv.csv)
- [Tham số tuned cuối](tuning/xgboost_best_params.json)
- [Metrics Validation](metrics/xgboost_tuned_val_metrics.csv)
- [Predictions Validation](predictions/xgboost_tuned_val_predictions.csv)
- [Metrics Validation cho delta và các mô hình đối chiếu](metrics/xgboost_delta_val_metrics.csv)
- [Predictions Validation cho delta và các mô hình đối chiếu](predictions/xgboost_delta_val_predictions.csv)
