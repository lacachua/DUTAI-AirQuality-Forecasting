# Hướng dẫn tích hợp & chạy Frontend (Dự báo + Thống kê)

## 1. Cấu trúc mới (0 dependency cài thêm, SVG thuần)
- `src/components/ui/`: Component & CSS dùng chung cho cả 2 trang (`Icons`, `StateBox`, `StatCard`, `MiniCard`, `ui.css`).
- `src/components/layout/`: `AppLayout` (header tabs + footer ghi nguồn CAMS Global, ERA5, Open-Meteo).
- `src/shared/`: `config.js`, `apiClient.js`, `constants.js`, `formatters.js`, `chartUtils.js`, `useContainerWidth.js`.
- `src/features/forecast/`: Mock 7 ngày + hợp đồng `POST /predict` (`top_features` SHAP) + biểu đồ `PM25HistoryChart` (dùng `useId()`, tách đoạn khi có `null`).
- `src/features/statistics/`: Trang Thống kê đầy đủ 5 tầng (Bộ lọc → KPI → So sánh 5 TP → Biến động tháng → Chu kỳ giờ/Heatmap & Tương quan Spearman → Bảng sắp xếp cột).
- `src/App.jsx`: Điều hướng bằng URL hash (`#forecast`, `#statistics`).

## 2. Chạy độc lập không cần Backend (Mock-first)
```powershell
npm install --include=optional
npm run dev
```
Mặc định `VITE_USE_MOCK=true` (nếu không đặt `.env`, `config.js` cũng tự dùng Mock).

## 3. Chạy unit test
```powershell
npm test
```

## 4. Khi nối FastAPI Backend
Tạo file `.env` từ `.env.example` và đổi:
```env
VITE_USE_MOCK=false
VITE_API_BASE_URL=http://127.0.0.1:8000
```
Endpoint tương ứng:
- `GET /locations`
- `POST /predict` -> `{ location_id, input_time, target_time, prediction, reference_cams, current_pm25, top_features, model_version }`
- `GET /history?location_id=...&start_utc=...&end_utc=...`
- `GET /statistics?location_id=ALL|L01..L05&split=all|train|val|test&variable=pm2_5|...`
