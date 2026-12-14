# Air Quality Forecasting

Repository này chứa mã nguồn cho đồ án dự báo **nồng độ PM2.5 sau 24 giờ** tại 5 thành phố: Hà Nội, Đà Nẵng, London, Cairo và Sydney.

Hệ thống sử dụng dữ liệu chất lượng không khí và thời tiết từ Open-Meteo, xử lý dữ liệu theo chuỗi thời gian, huấn luyện mô hình Machine Learning và cung cấp kết quả dự báo qua FastAPI và giao diện React.

## Repository này làm gì?

Quy trình của dự án được thiết kế để:

1. Thu thập dữ liệu PM2.5, PM10 và thời tiết từ Open-Meteo.
2. Chuẩn hóa dữ liệu về các mốc thời gian cách nhau 3 giờ.
3. Tạo các feature về thời gian, độ trễ và trung bình trượt.
4. Huấn luyện và so sánh Ridge, Random Forest và XGBoost.
5. Chọn mô hình có kết quả tốt nhất và giải thích bằng SHAP.
6. Phục vụ dự báo qua FastAPI và hiển thị trên React frontend.

```mermaid
flowchart LR
    A[Open-Meteo APIs] --> B[Thu thập dữ liệu]
    B --> C[Xử lý và tạo feature]
    C --> D[Huấn luyện mô hình]
    D --> E[FastAPI]
    E --> F[React frontend]
```

## Công nghệ sử dụng

- Python 3.11 hoặc 3.12
- Pandas, NumPy, Scikit-learn, XGBoost và SHAP
- JupyterLab
- FastAPI và Uvicorn
- React và Vite
- `uv` để quản lý môi trường Python

## Cấu trúc repository

```text
.
├── configs/             # Cấu hình và đường dẫn dùng chung
├── data/
│   ├── collection/      # Mã nguồn thu thập dữ liệu
│   ├── raw/             # Dữ liệu gốc
│   └── processed/       # Dữ liệu sau khi xử lý
├── notebooks/
│   ├── training/        # Notebook huấn luyện từng mô hình
│   ├── 01_EDA.ipynb
│   ├── 02_Preprocessing.ipynb
│   ├── 03_Feature_Engineering.ipynb
│   ├── 04_Modeling.ipynb
│   └── 05_Explainability.ipynb
├── src/                 # Hàm xử lý và đánh giá dùng chung
├── backend/             # FastAPI và model đã huấn luyện
├── frontend/            # Giao diện React/Vite
├── tests/               # Kiểm thử
├── docs/                # Tài liệu đề tài
└── requirements.txt     # Thư viện Python
```

## Cách chạy

Các lệnh dưới đây được chạy từ thư mục gốc của repository.

### 1. Cài môi trường Python

```powershell
uv venv --python 3.12
uv pip install -r requirements.txt
```

Không cần kích hoạt `.venv` nếu các lệnh Python được chạy bằng `uv run`.

### 2. Chạy backend

```powershell
uv run uvicorn backend.main:app --reload
```

Backend chạy tại `http://localhost:8000`.

- API documentation: `http://localhost:8000/docs`
- Health check: `http://localhost:8000/health`

### 3. Chạy frontend

Mở một terminal khác:

```powershell
cd frontend
npm ci
npm run dev
```

Frontend chạy tại `http://localhost:5173`.

### 4. Mở notebook

Từ thư mục gốc của repository:

```powershell
uv run jupyter lab
```

## API hiện có

| Method | Endpoint | Mô tả |
|---|---|---|
| `GET` | `/health` | Kiểm tra backend đang hoạt động |
| `GET` | `/locations` | Trả metadata của 5 địa điểm |
| `POST` | `/predict` | Trả prediction mẫu PM2.5 sau 24 giờ |

`GET /locations` trả `location_id`, tên, tọa độ và múi giờ của từng địa điểm.

Request `/predict` nhận `location_id` (`L01`–`L05`) và `timestamp_utc` ở UTC. Timestamp phải nằm trên lưới ba giờ (`00:00`, `03:00`, `06:00`, `09:00`, `12:00`, `15:00`, `18:00`, `21:00`); phút, giây và phần microsecond phải bằng 0. Hiện chưa giới hạn khoảng ngày.

```json
{
  "location_id": "L01",
  "timestamp_utc": "2026-12-05T03:00:00Z"
}
```

Response `/predict` chứa timestamp đầu vào (`timestamp_utc`), `prediction_timestamp_utc` (timestamp đầu vào cộng 24 giờ), nồng độ PM2.5 dự báo (`pm2_5_ug_m3`, µg/m³), `confidence` (độ tin cậy trong khoảng 0–1) và `top_features` (danh sách `{ "feature": ..., "shap_value": ... }`). Hiện `confidence` và `top_features` là `null` vì API chưa sử dụng model thật; giá trị PM2.5 là mock cố định theo địa điểm. Request không hợp lệ, timestamp không đúng lưới UTC ba giờ, hoặc `location_id` không hỗ trợ trả về HTTP `422`.

## Dữ liệu và model

Các file dữ liệu, artifact và báo cáo chính trong pipeline (xem chi tiết tại [`data/README.md`](data/README.md)):

```text
data/raw/parquet_format/L01_Hanoi.parquet ... L05_Sydney.parquet
data/processed/dataset_24h.parquet
data/final/dataset_24h_split.parquet
data/final/preprocessor_f2.joblib
data/final/prepared_f2.joblib
data/final/selected_feature_config.joblib
data/reports/03_feature_selection_val.csv
reports/audit/01_integrity_summary.csv
reports/audit/02_variable_audit_detail.csv
backend/model/best_model.joblib
```

Danh sách 5 địa điểm nghiên cứu được định nghĩa tại `LOCATIONS` trong [`data/collection/config.py`](data/collection/config.py).

## Tài liệu

- [Mô tả đề tài](docs/Đề%20tài.pdf)
- [Báo cáo tổng quan](https://docs.google.com/document/d/1-jNi8VNymqZo6NoDgFTBQnvEEsRWIp5lcKOhXEbpyHI/edit)
- [Phân công và tiến độ](https://docs.google.com/spreadsheets/d/1z1F49eQki3TwnZbtDsmvH8Y24qiaTFZDlA08DQhiasA/edit?gid=1810456649)
