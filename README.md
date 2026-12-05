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
| `GET` | `/history` | Lọc bản ghi mock theo địa điểm và thời gian UTC |
| `GET` | `/statistics` | Trả PM2.5 mock tại timestamp +24 giờ |
| `POST` | `/predict` | Trả prediction mẫu PM2.5, AQI và PM10 sau 24 giờ |

`GET /locations` trả `location_id`, tên, tọa độ và múi giờ của từng địa điểm.

`GET /history` nhận `location_id`, `start` và `end` ở UTC. Khoảng thời gian được tính gồm cả hai đầu mốc; nếu không có bản ghi khớp, response là `[]`. Mock hiện có ba mốc cách nhau ba giờ vào ngày `2025-01-01` UTC cho mỗi địa điểm, độc lập với khoảng ngày Test.

`GET /statistics` nhận `location_id` và `timestamp_utc` ở UTC; response gồm timestamp gốc, timestamp dự báo +24 giờ và `pm25_t_plus24`.

Request `/predict` nhận `location_id` (`L01`–`L05`) và `timestamp_utc` ở UTC. Timestamp có thể thuộc bất kỳ giờ nào; hiện chưa giới hạn khoảng ngày.

```json
{
  "location_id": "L01",
  "timestamp_utc": "2026-12-05T01:30:00Z"
}
```

Response `/predict` chứa `prediction_timestamp_utc` (timestamp đầu vào cộng 24 giờ), `pm2_5_ug_m3`, `aqi` và `pm10_ug_m3`. Kết quả hiện là mock cố định theo địa điểm, chưa được tính bởi model hoặc quy đổi theo một chuẩn AQI cụ thể. Request không hợp lệ, timestamp không phải UTC, hoặc `location_id` không hỗ trợ trả về HTTP `422`.

## Dữ liệu và model

Các file chính được tạo trong quá trình xử lý và huấn luyện:

```text
data/processed/panel_3hour.parquet
data/processed/dataset_24h.parquet
backend/model/best_model.joblib
```

Danh sách 5 địa điểm nghiên cứu nằm tại [`data/collection/locations.csv`](data/collection/locations.csv).

## Tài liệu

- [Mô tả đề tài](docs/Đề%20tài.pdf)
- [Báo cáo tổng quan](https://docs.google.com/document/d/1-jNi8VNymqZo6NoDgFTBQnvEEsRWIp5lcKOhXEbpyHI/edit)
- [Phân công và tiến độ](https://docs.google.com/spreadsheets/d/1z1F49eQki3TwnZbtDsmvH8Y24qiaTFZDlA08DQhiasA/edit?gid=1810456649)
