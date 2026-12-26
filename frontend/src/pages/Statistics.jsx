import { useEffect, useRef, useState } from "react";
import { DATASET_META, USE_MOCK } from "../shared/constants.js";
import { IconChartBar, IconInfo, IconRefresh } from "../components/ui/Icons.jsx";
import { StateBox } from "../components/ui/StateBox.jsx";
import { StatisticsFilters } from "../features/statistics/components/StatisticsFilters.jsx";
import { StatisticsKpis } from "../features/statistics/components/StatisticsKpis.jsx";
import { CityComparisonChart } from "../features/statistics/components/CityComparisonChart.jsx";
import { MonthlyTrendChart } from "../features/statistics/components/MonthlyTrendChart.jsx";
import { DiurnalPatternChart } from "../features/statistics/components/DiurnalPatternChart.jsx";
import { CorrelationBarChart } from "../features/statistics/components/CorrelationBarChart.jsx";
import { StatisticsTable } from "../features/statistics/components/StatisticsTable.jsx";
import { fetchStatistics } from "../features/statistics/statisticsApi.js";
import { getScopeTitle } from "../features/statistics/statisticsUtils.js";
import "../features/statistics/statistics.css";

const DEFAULT_FILTERS = {
  locationId: "ALL",
  split: "all",
  variable: "pm2_5",
};

export default function Statistics() {
  const [filters, setFilters] = useState(DEFAULT_FILTERS);
  const [data, setData] = useState(null);
  const [status, setStatus] = useState("loading");
  const [errorMessage, setErrorMessage] = useState("");
  const abortRef = useRef(null);

  const isDefault =
    filters.locationId === DEFAULT_FILTERS.locationId &&
    filters.split === DEFAULT_FILTERS.split &&
    filters.variable === DEFAULT_FILTERS.variable;

  useEffect(() => {
    if (abortRef.current) abortRef.current.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setStatus((prev) => (prev === "success" ? "success" : "loading"));
    setErrorMessage("");

    fetchStatistics(filters, { signal: controller.signal })
      .then((res) => {
        setData(res);
        setStatus("success");
      })
      .catch((err) => {
        if (err?.name === "AbortError") return;
        setErrorMessage(err?.message || "Không thể tải dữ liệu thống kê.");
        setStatus("error");
      });

    return () => controller.abort();
  }, [filters.locationId, filters.split, filters.variable]);

  const handleFilterChange = (patch) => {
    setFilters((prev) => ({ ...prev, ...patch }));
  };

  return (
    <div className="aq-page">
      {/* Tang 1: Page Header */}
      <header className="aq-page-header">
        <div className="aq-page-header__left">
          <span className="aq-icon-badge">
            <IconChartBar size={22} />
          </span>
          <div>
            <h1 className="aq-page-title">{getScopeTitle(filters.locationId)}</h1>
            <p className="aq-page-subtitle">
              Thống kê lịch sử dữ liệu {DATASET_META.periodLabel} · 5 thành phố (bước 3 giờ UTC)
            </p>
          </div>
        </div>
        <span className="aq-pill">
          <span className={`aq-pill__dot ${USE_MOCK ? "aq-pill__dot--sky" : ""}`} />
          <span>{USE_MOCK ? "Số liệu audit + mô phỏng" : "Kết nối FastAPI"}</span>
        </span>
      </header>

      {/* Tang 2: Bo loc tu dong cap nhat */}
      <StatisticsFilters
        filters={filters}
        isDefault={isDefault}
        onChange={handleFilterChange}
        onReset={() => setFilters(DEFAULT_FILTERS)}
      />

      {status === "loading" && !data ? (
        <StateBox
          variant="loading"
          title="Đang tổng hợp thống kê…"
          description="Đang chuẩn bị các chỉ số phân phối, xu hướng tháng và ma trận tương quan."
        />
      ) : null}

      {status === "error" ? (
        <StateBox
          variant="error"
          title="Không thể tải trang Thống kê"
          description={errorMessage}
          action={
            <button
              type="button"
              className="aq-btn aq-btn--ghost"
              onClick={() => setFilters({ ...filters })}
            >
              <IconRefresh size={15} />
              <span>Thử lại</span>
            </button>
          }
        />
      ) : null}

      {data && status !== "error" ? (
        <>
          {data.source?.note ? (
            <div className="st-source-banner" role="note">
              <IconInfo size={16} />
              <span>{data.source.note}</span>
            </div>
          ) : null}

          {/* Tang 3 & 4: KPI chinh + Mini cards */}
          <StatisticsKpis data={data} />

          {/* Tang 5: Bieu do phan tich + Bang chi tiet */}
          <CityComparisonChart data={data} />
          <MonthlyTrendChart data={data} />

          <div className="st-charts-grid">
            <DiurnalPatternChart data={data} />
            <CorrelationBarChart correlations={data.correlations} />
          </div>

          <StatisticsTable data={data} />
        </>
      ) : null}
    </div>
  );
}
