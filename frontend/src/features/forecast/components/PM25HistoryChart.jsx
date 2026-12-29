import { useId, useMemo, useState } from "react";
import { LOCATION_BY_ID } from "../../../shared/constants.js";
import { computeNiceUpperBound } from "../../../shared/chartUtils.js";
import {
  formatLocalDateTime,
  formatPm25,
  formatShortLocalHour,
  formatUtcDateTime,
} from "../../../shared/formatters.js";
import { useContainerWidth } from "../../../shared/useContainerWidth.js";
import { splitSeriesSegments } from "../forecastUtils.js";
import { IconChevronDown, IconInfo } from "../../../components/ui/Icons.jsx";

export function PM25HistoryChart({ result }) {
  const gradientId = useId().replace(/:/g, "");
  const [containerRef, containerWidth] = useContainerWidth(920);
  const [hoverIndex, setHoverIndex] = useState(null);
  const [showTable, setShowTable] = useState(false);

  const location = LOCATION_BY_ID[result.locationId] || LOCATION_BY_ID.L01;
  const chartWidth = Math.max(320, containerWidth);
  const chartHeight = chartWidth < 560 ? 250 : 300;
  const margin = { top: 22, right: 26, bottom: 44, left: 48 };
  const innerW = Math.max(120, chartWidth - margin.left - margin.right);
  const innerH = Math.max(100, chartHeight - margin.top - margin.bottom);

  const { allPoints, segments, yScale, xScale, ticks, targetIndex, lastHistoryIndex } = useMemo(() => {
    const historyPts = (result.history || []).map((p, i) => ({
      id: `h-${i}`,
      timestampUtc: p.timestampUtc,
      value: p.value,
      kind: "history",
    }));

    const combined = [...historyPts];
    let targetIdx = -1;
    if (result.targetTime && result.prediction !== null) {
      targetIdx = combined.length;
      combined.push({
        id: "target-pred",
        timestampUtc: result.targetTime,
        value: result.prediction,
        kind: "prediction",
      });
    }

    const values = combined
      .map((p) => p.value)
      .filter((v) => v !== null && v !== undefined && Number.isFinite(v));
    if (result.referenceCams !== null) values.push(result.referenceCams);

    const maxVal = values.length ? Math.max(...values) * 1.12 : 40;
    const { upper, ticks: yTicks } = computeNiceUpperBound(maxVal, 4);

    const tMin = combined.length ? new Date(combined[0].timestampUtc).getTime() : 0;
    const tMax = combined.length
      ? new Date(combined[combined.length - 1].timestampUtc).getTime()
      : 1;
    const tSpan = Math.max(1, tMax - tMin);

    const xOf = (isoStr) => margin.left + ((new Date(isoStr).getTime() - tMin) / tSpan) * innerW;
    const yOf = (val) => margin.top + innerH - (val / upper) * innerH;

    const historyWithCoords = historyPts.map((p, idx) => ({
      ...p,
      idx,
      x: xOf(p.timestampUtc),
      y: p.value !== null ? yOf(p.value) : null,
    }));

    const validSegments = splitSeriesSegments(historyWithCoords);

    return {
      allPoints: combined.map((p, idx) => ({
        ...p,
        idx,
        x: xOf(p.timestampUtc),
        y: p.value !== null ? yOf(p.value) : null,
      })),
      segments: validSegments,
      yScale: yOf,
      xScale: xOf,
      ticks: yTicks,
      targetIndex: targetIdx,
      lastHistoryIndex: historyPts.length - 1,
    };
  }, [result, innerW, innerH, margin.left, margin.top]);

  const xLabelIndices = useMemo(() => {
    const n = allPoints.length;
    if (n <= 1) return n === 1 ? [0] : [];
    const desired = chartWidth < 560 ? 4 : 6;
    const step = Math.max(1, Math.floor((n - 1) / desired));
    const list = [];
    for (let i = 0; i < n; i += step) list.push(i);
    if (list[list.length - 1] !== n - 1) list.push(n - 1);
    return list;
  }, [allPoints.length, chartWidth]);

  const activePoint = hoverIndex !== null ? allPoints[hoverIndex] : null;
  const lastHistPt =
    lastHistoryIndex >= 0 && allPoints[lastHistoryIndex]?.value !== null
      ? allPoints[lastHistoryIndex]
      : null;
  const predPt = targetIndex >= 0 ? allPoints[targetIndex] : null;
  const camsY = result.referenceCams !== null ? yScale(result.referenceCams) : null;
  const camsX = result.targetTime ? xScale(result.targetTime) : null;

  return (
    <section className="aq-section-card" aria-label="Biểu đồ PM2.5 lịch sử và dự báo">
      <div className="aq-section-head">
        <div>
          <h2 className="aq-section-title">Diễn biến PM2.5 lịch sử 7 ngày &amp; dự báo t + 24h</h2>
          <p className="aq-section-subtitle">
            Chuỗi 3 giờ tại {location.name} (hiển thị theo giờ địa phương {location.timezone}).
          </p>
        </div>
        <div className="fc-chart-legend" aria-label="Chú giải biểu đồ">
          <span className="fc-legend-item">
            <span className="fc-legend-line" />
            <span>Lịch sử đến t</span>
          </span>
          <span className="fc-legend-item">
            <span className="fc-legend-dot" />
            <span>Dự báo t+24h</span>
          </span>
          {result.referenceCams !== null ? (
            <span className="fc-legend-item">
              <span className="fc-legend-diamond" />
              <span>CAMS tham chiếu</span>
            </span>
          ) : null}
        </div>
      </div>

      <div className="fc-chart-wrap" ref={containerRef}>
        {activePoint ? (
          <div className="fc-tooltip">
            <div className="fc-tooltip__time">
              {formatLocalDateTime(activePoint.timestampUtc, location.timezone)} ·{" "}
              {activePoint.kind === "prediction" ? "Dự báo t+24h" : "Lịch sử"}
            </div>
            <div className="fc-tooltip__val">{formatPm25(activePoint.value)} µg/m³</div>
            {activePoint.kind === "prediction" && result.referenceCams !== null ? (
              <div className="fc-tooltip__time">
                CAMS tham chiếu: {formatPm25(result.referenceCams)} µg/m³
              </div>
            ) : null}
          </div>
        ) : null}

        <svg
          className="fc-chart-svg"
          width={chartWidth}
          height={chartHeight}
          viewBox={`0 0 ${chartWidth} ${chartHeight}`}
          role="img"
          aria-label={`Biểu đồ nồng độ PM2.5 lịch sử và điểm dự báo sau 24 giờ tại ${location.name}`}
          onMouseLeave={() => setHoverIndex(null)}
        >
          <defs>
            <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#0284c7" stopOpacity="0.24" />
              <stop offset="100%" stopColor="#14b8a6" stopOpacity="0.02" />
            </linearGradient>
          </defs>

          {/* Grid & Y ticks */}
          {ticks.map((tick) => {
            const y = yScale(tick);
            return (
              <g key={tick}>
                <line
                  x1={margin.left}
                  y1={y}
                  x2={chartWidth - margin.right}
                  y2={y}
                  stroke="#e2ecf5"
                  strokeDasharray={tick === 0 ? undefined : "4 4"}
                />
                <text
                  x={margin.left - 8}
                  y={y + 4}
                  textAnchor="end"
                  fontSize="11"
                  fill="#64748b"
                  className="tabular-nums"
                >
                  {tick}
                </text>
              </g>
            );
          })}

          {/* Area & Line segments (tach doan neu thieu du lieu) */}
          {segments.map((seg, sIdx) => {
            const linePath = seg
              .map((p, i) => `${i === 0 ? "M" : "L"}${p.x.toFixed(1)},${p.y.toFixed(1)}`)
              .join(" ");
            const baseY = margin.top + innerH;
            const areaPath = `${linePath} L${seg[seg.length - 1].x.toFixed(1)},${baseY.toFixed(1)} L${seg[0].x.toFixed(1)},${baseY.toFixed(1)} Z`;
            return (
              <g key={`seg-${sIdx}`}>
                {seg.length > 1 ? <path d={areaPath} fill={`url(#${gradientId})`} /> : null}
                <path
                  d={linePath}
                  fill="none"
                  stroke="#0284c7"
                  strokeWidth="2.4"
                  strokeLinejoin="round"
                  strokeLinecap="round"
                />
              </g>
            );
          })}

          {/* Duong moc thoi diem t */}
          {lastHistPt ? (
            <g>
              <line
                x1={lastHistPt.x}
                y1={margin.top}
                x2={lastHistPt.x}
                y2={margin.top + innerH}
                stroke="#94a3b8"
                strokeDasharray="3 4"
              />
              <text
                x={lastHistPt.x}
                y={margin.top - 7}
                textAnchor="middle"
                fontSize="10.5"
                fontWeight="700"
                fill="#475569"
              >
                t
              </text>
            </g>
          ) : null}

          {/* Duong noi net dut tu t toi t+24h */}
          {lastHistPt && predPt ? (
            <line
              x1={lastHistPt.x}
              y1={lastHistPt.y}
              x2={predPt.x}
              y2={predPt.y}
              stroke="#0d9488"
              strokeWidth="2.2"
              strokeDasharray="5 4"
            />
          ) : null}

          {/* Diem hien tai t */}
          {lastHistPt ? (
            <circle cx={lastHistPt.x} cy={lastHistPt.y} r="4.5" fill="#0284c7" stroke="#fff" strokeWidth="2" />
          ) : null}

          {/* Diem du bao t+24h */}
          {predPt ? (
            <circle cx={predPt.x} cy={predPt.y} r="6.5" fill="#14b8a6" stroke="#ffffff" strokeWidth="2.5" />
          ) : null}

          {/* Diem CAMS tham chieu (hinh thoi) */}
          {camsX !== null && camsY !== null ? (
            <polygon
              points={`${camsX},${camsY - 6.5} ${camsX + 6.5},${camsY} ${camsX},${camsY + 6.5} ${camsX - 6.5},${camsY}`}
              fill="#d97706"
              stroke="#ffffff"
              strokeWidth="1.5"
            />
          ) : null}

          {/* Active hover highlight */}
          {activePoint && activePoint.y !== null ? (
            <circle
              cx={activePoint.x}
              cy={activePoint.y}
              r="5.5"
              fill={activePoint.kind === "prediction" ? "#14b8a6" : "#0284c7"}
              stroke="#ffffff"
              strokeWidth="2"
              opacity="0.95"
            />
          ) : null}

          {/* X Axis labels */}
          {xLabelIndices.map((idx) => {
            const pt = allPoints[idx];
            if (!pt) return null;
            return (
              <text
                key={`xl-${idx}`}
                x={pt.x}
                y={chartHeight - 14}
                textAnchor={idx === 0 ? "start" : idx === allPoints.length - 1 ? "end" : "middle"}
                fontSize="10.5"
                fill="#64748b"
                className="tabular-nums"
              >
                {formatShortLocalHour(pt.timestampUtc, location.timezone)}
              </text>
            );
          })}

          {/* Invisible hit targets for hover/keyboard */}
          {allPoints.map((pt) =>
            pt.value !== null ? (
              <circle
                key={`hit-${pt.id}`}
                cx={pt.x}
                cy={pt.y}
                r="10"
                fill="transparent"
                onMouseEnter={() => setHoverIndex(pt.idx)}
                onFocus={() => setHoverIndex(pt.idx)}
                onBlur={() => setHoverIndex(null)}
                tabIndex={0}
                aria-label={`${formatLocalDateTime(pt.timestampUtc, location.timezone)}: ${formatPm25(pt.value)} µg/m³`}
              />
            ) : null
          )}
        </svg>
      </div>

      <div className="aq-chart-note">
        <button
          type="button"
          className="aq-btn aq-btn--ghost aq-btn--sm"
          aria-expanded={showTable}
          onClick={() => setShowTable((prev) => !prev)}
        >
          <span>{showTable ? "Ẩn bảng chi tiết" : "Xem bảng chi tiết"}</span>
          <IconChevronDown size={15} className={`fc-toggle-icon ${showTable ? "is-open" : ""}`} />
        </button>
        <IconInfo size={14} />
        <span>
          Tổng cộng {result.history.length} mốc lịch sử 3 giờ trước t
          {result.isMock ? " (dữ liệu mô phỏng để xem trước giao diện)." : "."}
        </span>
      </div>

      {showTable ? (
        <div className="aq-table-wrap">
          <table className="aq-table">
            <thead>
              <tr>
                <th>Loại mốc</th>
                <th>Thời gian địa phương ({location.timezone})</th>
                <th>Thời gian UTC</th>
                <th className="aq-num">PM2.5 (µg/m³)</th>
              </tr>
            </thead>
            <tbody>
              {[...allPoints].reverse().map((pt) => (
                <tr key={`row-${pt.id}`} className={pt.kind === "prediction" ? "is-highlighted" : ""}>
                  <td>{pt.kind === "prediction" ? "Dự báo t+24h" : "Lịch sử"}</td>
                  <td className="tabular-nums">{formatLocalDateTime(pt.timestampUtc, location.timezone)}</td>
                  <td className="tabular-nums">{formatUtcDateTime(pt.timestampUtc)}</td>
                  <td className="aq-num">{formatPm25(pt.value)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
    </section>
  );
}
