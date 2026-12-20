import { useEffect, useMemo, useRef, useState } from "react";

import {
  buildHistorySegments,
  formatInTimezoneAxisShort,
  formatInTimezoneDisplay,
  formatLocalMockWindow,
  formatPm25,
  getDateKeyInTimezone,
  normalizeHistoryRecords,
  parseUtcTimestampMs,
} from "../forecastUtils.js";

function computeNiceUpperBound(maxValue) {
  const safeMax = Number.isFinite(maxValue) && maxValue > 0 ? maxValue : 10;
  const padded = safeMax * 1.25;
  const rawStep = padded / 3;
  const magnitude = 10 ** Math.floor(Math.log10(rawStep));
  const normalized = rawStep / magnitude;

  let stepFactor;
  if (normalized <= 1) stepFactor = 1;
  else if (normalized <= 2) stepFactor = 2;
  else if (normalized <= 2.5) stepFactor = 2.5;
  else if (normalized <= 5) stepFactor = 5;
  else stepFactor = 10;

  const step = stepFactor * magnitude;
  const upper = Math.ceil(padded / step) * step;
  return { upper, step };
}

function buildTicks(upper, step) {
  const ticks = [];
  const count = Math.round(upper / step);
  for (let i = 0; i <= count; i += 1) {
    ticks.push(Number((i * step).toFixed(4)));
  }
  return ticks;
}

function formatTickValue(val) {
  if (Number.isInteger(val)) return String(val);
  return val.toFixed(1);
}

function ChartIcon() {
  return (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <polyline points="3 17 9 11 13 15 21 7" />
      <polyline points="17 7 21 7 21 11" />
    </svg>
  );
}

export default function PM25HistoryChart({
  records,
  totalRecords,
  referenceTimestampUtc,
  locationTimezone,
  loading,
  error,
  onRetry,
}) {
  const containerRef = useRef(null);
  const [chartWidth, setChartWidth] = useState(900);
  const [activeIndex, setActiveIndex] = useState(null);
  const [showTable, setShowTable] = useState(false);

  useEffect(() => {
    const node = containerRef.current;
    if (!node) return undefined;

    const updateWidth = () => {
      const measured = Math.floor(node.getBoundingClientRect().width);
      if (measured > 0) setChartWidth(Math.max(260, measured));
    };

    updateWidth();

    if (typeof ResizeObserver === "undefined") {
      window.addEventListener("resize", updateWidth);
      return () => window.removeEventListener("resize", updateWidth);
    }

    const observer = new ResizeObserver(updateWidth);
    observer.observe(node);
    return () => observer.disconnect();
  }, [loading, error, records.length]);

  useEffect(() => {
    setActiveIndex(null);
  }, [records, referenceTimestampUtc]);

  const refMs = parseUtcTimestampMs(referenceTimestampUtc);

  const chartData = useMemo(() => {
    const sorted = normalizeHistoryRecords(records, referenceTimestampUtc);
    if (sorted.length === 0) return null;

    const firstIso = sorted[0].timestamp_utc;
    const lastIso = sorted[sorted.length - 1].timestamp_utc;
    const firstMs = parseUtcTimestampMs(firstIso);
    const lastMs = parseUtcTimestampMs(lastIso);
    const spanMultipleDays =
      getDateKeyInTimezone(firstIso, locationTimezone) !==
      getDateKeyInTimezone(lastIso, locationTimezone);

    const maxPm25 = Math.max(
      ...sorted.map((r) => (typeof r.pm2_5 === "number" ? r.pm2_5 : 0)),
    );
    const { upper, step } = computeNiceUpperBound(maxPm25);
    const yTicks = buildTicks(upper, step);

    return {
      points: sorted,
      firstIso,
      lastIso,
      firstMs,
      lastMs,
      spanMultipleDays,
      yMax: upper,
      yTicks,
    };
  }, [records, referenceTimestampUtc, locationTimezone]);

  const isCompact = chartWidth < 460;
  const chartHeight = isCompact ? 168 : 188;
  const margin = {
    top: 16,
    right: isCompact ? 16 : 24,
    bottom: 32,
    left: isCompact ? 38 : 46,
  };
  const innerWidth = Math.max(120, chartWidth - margin.left - margin.right);
  const innerHeight = chartHeight - margin.top - margin.bottom;

  const getX = (ms) => {
    if (!chartData || chartData.firstMs === chartData.lastMs) {
      return margin.left + innerWidth / 2;
    }
    const ratio = (ms - chartData.firstMs) / (chartData.lastMs - chartData.firstMs);
    return margin.left + ratio * innerWidth;
  };

  const getY = (value) => {
    if (!chartData || chartData.yMax === 0) return margin.top + innerHeight;
    const clamped = Math.max(0, value);
    return margin.top + innerHeight - (clamped / chartData.yMax) * innerHeight;
  };

  const xTickIndices = useMemo(() => {
    if (!chartData) return [];
    const n = chartData.points.length;
    const maxTicks = isCompact ? 3 : 8;
    if (n <= maxTicks) {
      return chartData.points.map((_, idx) => idx);
    }
    const indices = new Set([0, n - 1]);
    const step = (n - 1) / (maxTicks - 1);
    for (let i = 1; i < maxTicks - 1; i += 1) {
      indices.add(Math.round(i * step));
    }
    return Array.from(indices).sort((a, b) => a - b);
  }, [chartData, isCompact]);

  const plottedPoints = useMemo(() => {
    if (!chartData) return [];
    return chartData.points.map((record, idx) => {
      const ms = parseUtcTimestampMs(record.timestamp_utc);
      return {
        record,
        idx,
        ms,
        x: getX(ms),
        y: getY(record.pm2_5),
        isReference: Number.isFinite(refMs) && ms === refMs,
      };
    });
  }, [chartData, refMs, innerWidth, innerHeight]);

  // Break line & area whenever observations have a gap > 3 hours
  const segments = useMemo(
    () => buildHistorySegments(plottedPoints, 3),
    [plottedPoints],
  );
  const hasGap = segments.length > 1;
  const baselineY = (margin.top + innerHeight).toFixed(1);

  const refPoint = plottedPoints.find((pt) => pt.isReference) || null;
  const activePoint = activeIndex !== null ? plottedPoints[activeIndex] : null;
  const tooltipWidth = 176;
  const tooltipLeft = activePoint
    ? Math.min(
        Math.max(8, activePoint.x - tooltipWidth / 2),
        Math.max(8, chartWidth - tooltipWidth - 8),
      )
    : 8;

  const isTruncated =
    typeof totalRecords === "number" && totalRecords > records.length;

  const mockWindowLocal = formatLocalMockWindow(locationTimezone);

  const spanSummary = chartData
    ? chartData.points.length === 1
      ? formatInTimezoneDisplay(chartData.firstIso, locationTimezone)
      : `${formatInTimezoneAxisShort(chartData.firstIso, locationTimezone, true)} – ${formatInTimezoneAxisShort(chartData.lastIso, locationTimezone, true)}`
    : "";

  return (
    <section className="fc-history-card" aria-label="Diễn biến PM2.5">
      <div className="fc-history-header">
        <div className="fc-card-head-left">
          <span className="fc-icon-badge fc-icon-badge--sky">
            <ChartIcon />
          </span>
          <h2 className="fc-history-title">Diễn biến PM2.5</h2>
        </div>
        <span className="fc-history-meta tabular-nums">
          {chartData
            ? `${spanSummary} · ${plottedPoints.length}${isTruncated ? `/${totalRecords}` : ""} mốc · µg/m³`
            : "µg/m³"}
        </span>
      </div>

      {loading ? (
        <div className="fc-state-box" role="status" aria-live="polite">
          <span className="fc-spinner fc-spinner--lg" aria-hidden="true" />
          <p className="fc-state-title">Đang tải diễn biến PM2.5...</p>
        </div>
      ) : error ? (
        <div className="fc-state-box" role="alert">
          <p className="fc-state-title">Không thể tải dữ liệu lịch sử</p>
          <p className="fc-state-desc">{error}</p>
          <button type="button" className="fc-retry-btn" onClick={onRetry}>
            Thử lại
          </button>
        </div>
      ) : !chartData ? (
        <div className="fc-state-box" role="status">
          <p className="fc-state-title">Chưa có dữ liệu lịch sử</p>
          <p className="fc-state-desc">
            Dữ liệu mô phỏng hiện có trong khung{" "}
            <strong className="tabular-nums">{mockWindowLocal}</strong>.
          </p>
        </div>
      ) : (
        <>
          <div ref={containerRef} className="fc-chart-wrap">
            <svg
              className="fc-chart-svg"
              width={chartWidth}
              height={chartHeight}
              viewBox={`0 0 ${chartWidth} ${chartHeight}`}
              role="img"
              aria-label={`Biểu đồ diễn biến PM2.5 gồm ${plottedPoints.length} điểm dữ liệu`}
            >
              <defs>
                <linearGradient id="aqSkyAreaFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.34" />
                  <stop offset="100%" stopColor="#38bdf8" stopOpacity="0.03" />
                </linearGradient>
              </defs>

              {/* Soft horizontal gridlines */}
              {chartData.yTicks.map((tick) => {
                const y = getY(tick);
                return (
                  <g key={tick}>
                    <line
                      x1={margin.left}
                      x2={margin.left + innerWidth}
                      y1={y}
                      y2={y}
                      stroke={tick === 0 ? "#d2dde4" : "#edf2f5"}
                      strokeWidth="1"
                    />
                    <text
                      x={margin.left - 10}
                      y={y + 4}
                      textAnchor="end"
                      className="fc-chart-axis-text"
                    >
                      {formatTickValue(tick)}
                    </text>
                  </g>
                );
              })}

              {/* Reference vertical marker */}
              {refPoint && (
                <line
                  x1={refPoint.x}
                  x2={refPoint.x}
                  y1={margin.top}
                  y2={margin.top + innerHeight}
                  stroke="#14b8a6"
                  strokeWidth="1.3"
                  strokeDasharray="3 4"
                  opacity="0.7"
                />
              )}

              {/* Contiguous area & line segments (breaks cleanly across gaps) */}
              {segments.map((segment, segIdx) => {
                if (segment.length < 2) return null;
                const dLine = segment
                  .map(
                    (pt, i) =>
                      `${i === 0 ? "M" : "L"}${pt.x.toFixed(1)},${pt.y.toFixed(1)}`,
                  )
                  .join(" ");
                const first = segment[0];
                const last = segment[segment.length - 1];
                const dArea = `${dLine} L${last.x.toFixed(1)},${baselineY} L${first.x.toFixed(1)},${baselineY} Z`;

                return (
                  <g key={`seg-${segIdx}`}>
                    <path d={dArea} fill="url(#aqSkyAreaFill)" />
                    <path
                      d={dLine}
                      fill="none"
                      stroke="#38bdf8"
                      strokeWidth="2.8"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </g>
                );
              })}

              {/* X-axis local time labels */}
              {xTickIndices.map((idx) => {
                const pt = plottedPoints[idx];
                if (!pt) return null;
                const anchor =
                  plottedPoints.length === 1
                    ? "middle"
                    : idx === 0
                      ? "start"
                      : idx === plottedPoints.length - 1
                        ? "end"
                        : "middle";
                return (
                  <text
                    key={pt.record.timestamp_utc}
                    x={pt.x}
                    y={margin.top + innerHeight + 20}
                    textAnchor={anchor}
                    className="fc-chart-axis-text"
                  >
                    {formatInTimezoneAxisShort(
                      pt.record.timestamp_utc,
                      locationTimezone,
                      chartData.spanMultipleDays,
                    )}
                  </text>
                );
              })}

              {/* Interactive points */}
              {plottedPoints.map((pt) => {
                const isActive = activeIndex === pt.idx;
                const radius = pt.isReference ? 5.5 : isActive ? 5.2 : 4;
                return (
                  <g key={pt.record.timestamp_utc}>
                    <circle
                      cx={pt.x}
                      cy={pt.y}
                      r="14"
                      fill="transparent"
                      className="fc-chart-point"
                      tabIndex={0}
                      aria-label={`${formatInTimezoneDisplay(pt.record.timestamp_utc, locationTimezone)}: ${formatPm25(pt.record.pm2_5)} µg/m³`}
                      onMouseEnter={() => setActiveIndex(pt.idx)}
                      onMouseLeave={() => setActiveIndex(null)}
                      onFocus={() => setActiveIndex(pt.idx)}
                      onBlur={() => setActiveIndex(null)}
                    />
                    <circle
                      cx={pt.x}
                      cy={pt.y}
                      r={radius}
                      fill="#ffffff"
                      stroke={pt.isReference ? "#14b8a6" : "#0284c7"}
                      strokeWidth={pt.isReference || isActive ? 3 : 2.3}
                      pointerEvents="none"
                    />
                  </g>
                );
              })}
            </svg>

            {activePoint && (
              <div
                className="fc-chart-tooltip"
                style={{ left: `${tooltipLeft}px` }}
                role="tooltip"
              >
                <div className="fc-tooltip-time tabular-nums">
                  {formatInTimezoneDisplay(
                    activePoint.record.timestamp_utc,
                    locationTimezone,
                  )}
                </div>
                <div className="fc-tooltip-value tabular-nums">
                  {formatPm25(activePoint.record.pm2_5)} µg/m³
                </div>
              </div>
            )}
          </div>

          <div className="fc-history-footer">
            <div className="fc-legend-items">
              <span className="fc-legend-item">
                <span className="fc-legend-line" aria-hidden="true" />
                Nồng độ PM2.5
              </span>
              <span className="fc-legend-item">
                <span className="fc-legend-dot" aria-hidden="true" />
                Thời điểm tham chiếu
              </span>
              {hasGap && (
                <span className="fc-legend-note">
                  Khoảng ngắt biểu thị dữ liệu bị thiếu
                </span>
              )}
            </div>

            <button
              type="button"
              className="fc-table-toggle"
              aria-expanded={showTable}
              onClick={() => setShowTable((prev) => !prev)}
            >
              {showTable ? "Ẩn bảng chi tiết ▴" : "Xem bảng chi tiết ▾"}
            </button>
          </div>

          {showTable && (
            <div className="fc-table-scroll">
              <table className="fc-table">
                <thead>
                  <tr>
                    <th>Thời gian</th>
                    <th className="fc-num-col">PM2.5 (µg/m³)</th>
                    <th className="fc-num-col">24 giờ trước (µg/m³)</th>
                    <th className="fc-num-col">Trung bình 24 giờ (µg/m³)</th>
                  </tr>
                </thead>
                <tbody>
                  {plottedPoints.map((pt) => (
                    <tr
                      key={pt.record.timestamp_utc}
                      className={pt.isReference ? "is-ref-row" : undefined}
                    >
                      <td className="tabular-nums">
                        {formatInTimezoneDisplay(
                          pt.record.timestamp_utc,
                          locationTimezone,
                        )}
                      </td>
                      <td className="fc-num-col">
                        {formatPm25(pt.record.pm2_5)}
                      </td>
                      <td className="fc-num-col">
                        {formatPm25(pt.record.pm25_lag_24h)}
                      </td>
                      <td className="fc-num-col">
                        {formatPm25(pt.record.pm25_rolling_mean_24h)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </section>
  );
}
