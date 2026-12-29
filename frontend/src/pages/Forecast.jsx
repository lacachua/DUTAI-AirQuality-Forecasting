import { useCallback, useEffect, useRef, useState } from "react";
import { LOCATIONS_META, USE_MOCK } from "../shared/constants.js";
import { IconRefresh, IconWind } from "../components/ui/Icons.jsx";
import { StateBox } from "../components/ui/StateBox.jsx";
import { ForecastFilters } from "../features/forecast/components/ForecastFilters.jsx";
import { ForecastResult } from "../features/forecast/components/ForecastResult.jsx";
import { PM25HistoryChart } from "../features/forecast/components/PM25HistoryChart.jsx";
import { fetchForecast, fetchLocations } from "../features/forecast/forecastApi.js";
import { validateForecastFilters } from "../features/forecast/forecastUtils.js";
import "../features/forecast/forecast.css";

const DEFAULT_FILTERS = {
  locationId: "L01",
  date: "2026-01-15",
  hourUtc: 12,
};

export default function Forecast() {
  const [locations, setLocations] = useState(LOCATIONS_META);
  const [filters, setFilters] = useState(DEFAULT_FILTERS);
  const [errors, setErrors] = useState({});
  const [status, setStatus] = useState("idle"); // idle | loading | success | error
  const [result, setResult] = useState(null);
  const [errorMessage, setErrorMessage] = useState("");
  const abortRef = useRef(null);

  useEffect(() => {
    const controller = new AbortController();
    fetchLocations({ signal: controller.signal })
      .then((list) => setLocations(list))
      .catch(() => {});
    return () => controller.abort();
  }, []);

  const runForecast = useCallback(async (nextFilters) => {
    const validation = validateForecastFilters(nextFilters);
    setErrors(validation.errors);
    if (!validation.valid) return;

    if (abortRef.current) abortRef.current.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setStatus("loading");
    setErrorMessage("");
    try {
      const data = await fetchForecast(nextFilters, { signal: controller.signal });
      setResult(data);
      setStatus("success");
    } catch (err) {
      if (err?.name === "AbortError") return;
      setErrorMessage(err?.message || "Đã xảy ra lỗi khi tải dự báo.");
      setStatus("error");
    }
  }, []);

  // Tai san ket qua mac dinh de man hinh mo len day du ngay
  useEffect(() => {
    runForecast(DEFAULT_FILTERS);
    return () => {
      if (abortRef.current) abortRef.current.abort();
    };
  }, [runForecast]);

  const handleFilterChange = (patch) => {
    setFilters((prev) => ({ ...prev, ...patch }));
  };

  return (
    <div className="aq-page">
      {/* Tang 1: Page Header */}
      <header className="aq-page-header">
        <div className="aq-page-header__left">
          <span className="aq-icon-badge">
            <IconWind size={22} />
          </span>
          <div>
            <h1 className="aq-page-title">Dự báo chất lượng không khí (PM2.5)</h1>
            <p className="aq-page-subtitle">
              Dự báo nồng độ bụi mịn sau 24 giờ trên tập Test lịch sử (11/2025 – 10/2026)
            </p>
          </div>
        </div>
        <span className="aq-pill">
          <span className={`aq-pill__dot ${USE_MOCK ? "aq-pill__dot--amber" : ""}`} />
          <span>{USE_MOCK ? "Dữ liệu mô phỏng (Mock)" : "Kết nối FastAPI"}</span>
        </span>
      </header>

      {/* Tang 2: Bo loc */}
      <ForecastFilters
        locations={locations}
        filters={filters}
        errors={errors}
        loading={status === "loading"}
        onChange={handleFilterChange}
        onSubmit={() => runForecast(filters)}
      />

      {/* Tang 3-5: Trang thai & Ket qua */}
      {status === "loading" && !result ? (
        <StateBox
          variant="loading"
          title="Đang tính toán dự báo…"
          description="Đang chuẩn bị chuỗi lịch sử 7 ngày và các đóng góp đặc trưng SHAP."
        />
      ) : null}

      {status === "error" ? (
        <StateBox
          variant="error"
          title="Không thể lấy kết quả dự báo"
          description={errorMessage}
          action={
            <button
              type="button"
              className="aq-btn aq-btn--ghost"
              onClick={() => runForecast(filters)}
            >
              <IconRefresh size={15} />
              <span>Thử lại</span>
            </button>
          }
        />
      ) : null}

      {result && status !== "error" ? (
        <>
          <ForecastResult result={result} />
          <PM25HistoryChart result={result} />
        </>
      ) : null}
    </div>
  );
}
