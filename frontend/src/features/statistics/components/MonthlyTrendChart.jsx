import { useState } from "react";
import { LOCATIONS_META } from "../../../shared/constants.js";
import { computeNiceUpperBound } from "../../../shared/chartUtils.js";
import { formatNumber } from "../../../shared/formatters.js";
import { useContainerWidth } from "../../../shared/useContainerWidth.js";

export function MonthlyTrendChart({ data }) {
  const [containerRef, containerWidth] = useContainerWidth(960);
  const [hiddenCities, setHiddenCities] = useState({});
  const [hoverMonth, setHoverMonth] = useState(null);

  const { monthly, scope } = data;
  const decimals = scope.decimals ?? 2;
  const selectedId = scope.location_id;

  const visibleLocations = LOCATIONS_META.filter((loc) =>
    selectedId !== "ALL" ? loc.id === selectedId : !hiddenCities[loc.id]
  );

  const width = Math.max(320, containerWidth);
  const height = width < 560 ? 255 : 285;
  const margin = { top: 20, right: 24, bottom: 38, left: 50 };
  const innerW = Math.max(140, width - margin.left - margin.right);
  const innerH = Math.max(100, height - margin.top - margin.bottom);

  const allVals = [];
  for (const row of monthly) {
    for (const loc of visibleLocations) {
      const v = row.values?.[loc.id];
      if (Number.isFinite(Number(v))) allVals.push(Number(v));
    }
  }
  const { upper, ticks } = computeNiceUpperBound(allVals.length ? Math.max(...allVals) * 1.12 : 20, 4);

  const xOf = (month) => margin.left + ((month - 1) / 11) * innerW;
  const yOf = (val) => margin.top + innerH - (val / upper) * innerH;

  const toggleCity = (id) => {
    setHiddenCities((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const activeMonthRow = hoverMonth ? monthly.find((m) => m.month === hoverMonth) : null;

  return (
    <section className="aq-section-card" aria-label="Biểu đồ biến động trung bình theo tháng">
      <div className="aq-section-head">
        <div>
          <h2 className="aq-section-title">
            Biến động trung bình theo tháng (T1 – T12 · {scope.short_label})
          </h2>
          <p className="aq-section-subtitle">
            Làm rõ tính mùa vụ đối pha giữa Bắc bán cầu (Hà Nội, Cairo) và Nam bán cầu (Sydney).
            {selectedId === "ALL" ? " Nhấn tên thành phố để bật/tắt đường." : ""}
          </p>
        </div>

        {selectedId === "ALL" ? (
          <div className="st-legend-pills" aria-label="Bật tắt đường thành phố">
            {LOCATIONS_META.map((loc) => {
              const isOff = Boolean(hiddenCities[loc.id]);
              return (
                <button
                  key={loc.id}
                  type="button"
                  className={`st-legend-btn ${isOff ? "is-off" : ""}`}
                  aria-pressed={!isOff}
                  onClick={() => toggleCity(loc.id)}
                >
                  <span className="st-legend-swatch" style={{ backgroundColor: loc.color }} />
                  <span>{loc.name}</span>
                </button>
              );
            })}
          </div>
        ) : null}
      </div>

      <div className="st-chart-wrap" ref={containerRef}>
        {activeMonthRow ? (
          <div className="st-tooltip">
            <div className="st-tooltip__title">Tháng {activeMonthRow.month} ({scope.short_label})</div>
            {visibleLocations.map((loc) => (
              <div key={loc.id} className="st-tooltip__row">
                <span>{loc.name}</span>
                <strong>
                  {formatNumber(activeMonthRow.values?.[loc.id], decimals)} {scope.unit}
                </strong>
              </div>
            ))}
          </div>
        ) : null}

        <svg
          className="st-chart-svg"
          width={width}
          height={height}
          viewBox={`0 0 ${width} ${height}`}
          role="img"
          aria-label={`Biểu đồ đường trung bình theo 12 tháng của ${scope.short_label}`}
          onMouseLeave={() => setHoverMonth(null)}
        >
          {ticks.map((tick) => {
            const y = yOf(tick);
            return (
              <g key={tick}>
                <line
                  x1={margin.left}
                  y1={y}
                  x2={width - margin.right}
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

          {hoverMonth ? (
            <line
              x1={xOf(hoverMonth)}
              y1={margin.top}
              x2={xOf(hoverMonth)}
              y2={margin.top + innerH}
              stroke="#94a3b8"
              strokeDasharray="3 4"
            />
          ) : null}

          {visibleLocations.map((loc) => {
            const path = monthly
              .map((row, idx) => {
                const v = Number(row.values?.[loc.id] ?? 0);
                return `${idx === 0 ? "M" : "L"}${xOf(row.month).toFixed(1)},${yOf(v).toFixed(1)}`;
              })
              .join(" ");

            return (
              <g key={loc.id}>
                <path
                  d={path}
                  fill="none"
                  stroke={loc.color}
                  strokeWidth={selectedId === loc.id ? "3" : "2.2"}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                {monthly.map((row) => {
                  const v = Number(row.values?.[loc.id] ?? 0);
                  const isActive = hoverMonth === row.month;
                  return (
                    <circle
                      key={`${loc.id}-${row.month}`}
                      cx={xOf(row.month)}
                      cy={yOf(v)}
                      r={isActive ? "4.8" : "2.8"}
                      fill={loc.color}
                      stroke="#ffffff"
                      strokeWidth="1.5"
                    />
                  );
                })}
              </g>
            );
          })}

          {monthly.map((row) => (
            <g key={`m-axis-${row.month}`}>
              <text
                x={xOf(row.month)}
                y={height - 12}
                textAnchor="middle"
                fontSize="11"
                fill={hoverMonth === row.month ? "#0284c7" : "#64748b"}
                fontWeight={hoverMonth === row.month ? "700" : "500"}
              >
                T{row.month}
              </text>
              <rect
                x={xOf(row.month) - innerW / 24}
                y={margin.top}
                width={innerW / 12}
                height={innerH}
                fill="transparent"
                onMouseEnter={() => setHoverMonth(row.month)}
                onFocus={() => setHoverMonth(row.month)}
                onBlur={() => setHoverMonth(null)}
                tabIndex={0}
                aria-label={`Tháng ${row.month}`}
              />
            </g>
          ))}
        </svg>
      </div>
    </section>
  );
}
