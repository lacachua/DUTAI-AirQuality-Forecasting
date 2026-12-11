## Data Pipeline & Hướng dẫn sử dụng dữ liệu

### 1. Thứ tự chạy Data Pipeline
Chạy tuần tự các script sau từ thư mục gốc của dự án:

```bash
# Bước 1: Tạo đặc trưng chu kỳ, hướng gió, lag/rolling 24h và target (t+24h)
uv run data/collection/feature_engineering.py

# Bước 2: Chia tập Train/Val/Test theo UTC, cắt biên chống rò rỉ và fit preprocessor trên Train
uv run data/collection/split_data.py

# Bước 3: Đối chứng bộ đặc trưng F1 vs F2 trên tập Validation
uv run data/collection/feature_selection.py