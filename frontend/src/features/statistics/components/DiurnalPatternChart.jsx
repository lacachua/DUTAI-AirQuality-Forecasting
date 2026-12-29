import { useState } from "react";
import { LOCATION_BY_ID, UTC_HOURS } from "../../../shared/constants.js";
import { computeNiceUpperBound, interpolateHexColor } from "../../../shared/chartUtils.js";
import { formatNumber } from "../../../shared/formatters.js";
import { useContainerWidth } from "../../../shared/useContainerWidth.js";

export function DiurnalPatternChart({ data }) {
  const [containerRef, containerWidth] = useContainerWidth(480);
  const [mode, setMode] = useState("line"); // "line" | "heatmap"
  const [hoverHour, setHoverHour] = useState(null);
  const [hoverCell, setHoverCell] = useState(null);

  const { diurnal, heatmap, heatmap_city_id: heatmapCityId, scope } = data;
  const decimals = scope.decimals ?? 2;
  const isSingleCity = scope.location_id !== "ALL";
  const effectiveMode = isSingleCity ? mode : "line";
  const heatmapCity = LOCATION_BY_ID[heatmapCityId] || LOCATION_BY_ID.L01;

  const width = Math.max(280, containerWidth);
  const height = 265;

  // Compute line scale
  const margin = { top: 20, right: 18, bottom: 38, left: 46 };
  const innerW = Math.max(120, width - margin.left - margin.right);
  const innerH = Math.max(90, height - margin.top - margin.bottom);

  const dVals = (diurnal || []).map((d) => Number(d.mean || 0));
  const { upper, ticks } = computeNiceUpperBound(dVals.length ? Math.max(...dVals) * 1.15 : 20, 4);
  const xOf = (idx) => margin.left + (idx / Math.max(1, UTC_HOURS.length - 1)) * innerW;
  const yOf = (val) => margin.top + innerH - (val / upper) * innerH;

  // Compute heatmap bounds
  const cellValues = (heatmap || []).flatMap((r) => r.cells.map((c) => c.value));
  const hmMin = cellValues.length ? Math.min(...cellValues) : 0;
  const hmMax = cellValues.length ? Math.max(...cellValues) : 1;
  const hmSpan = Math.max(0.01, hmMax - hmMin);

  const hmMargin = { top: 14, right: 12, bottom: 30, left: 40 };
  const hmInnerW = Math.max(120, width - hmMargin.left - hmMargin.right);
  const hmInnerH = Math.max(120, height - hmMargin.top - hmMargin.bottom);
  const cellW = hmInnerW / 12;
  const cellH = hmInnerH / UTC_HOURS.length;

  const activeDiurnal = hoverHour !== null ? diurnal.find((d) => d.hour_local === hoverHour) : null;

  return (
    <section className="aq-section-card" aria-label="Biểu đồ chu kỳ theo giờ địa phương">
      <div className="aq-section-head">
        <div>
          <h2 className="aq-section-title">
            {effectiveMode === "heatmap"
              ? `Heatmap Giờ × Tháng (${heatmapCity.name})`
              : `Chu kỳ theo giờ địa phương (${isSingleCity ? heatmapCity.name : "TB 5 TP"})`}
          </h2>
          <p className="aq-section-subtitle">
            8 khung giờ địa phương gom theo bước 3h (00h–21h) để đồng bộ kể cả vùng có DST.
          </p>
        </div>

        {isSingleCity ? (
          <div className="st-segmented" role="group" aria-label="Chế độ xem chu kỳ">
            <button
              type="button"
              className={`st-segmented__btn ${effectiveMode === "line" ? "is-active" : ""}`}
              onClick={() => setMode("line")}
            >
              Đường giờ
            </button>
            <button
              type="button"
              className={`st-segmented__btn ${effectiveMode === "heatmap" ? "is-active" : ""}`}
              onClick={() => setMode("heatmap")}
            >
              Heatmap
            </button>
          </div>
        ) : null}
      </div>

      <div className="st-chart-wrap" ref={containerRef}>
        {effectiveMode === "line" && activeDiurnal ? (
          <div className="st-tooltip">
            <div className="st-tooltip__title">
              Khung {String(activeDiurnal.hour_local).padStart(2, "0")}h địa phương
            </div>
            <div className="st-tooltip__row">
              <span>{scope.short_label}</span>
              <strong>
                {formatNumber(activeDiurnal.mean, decimals)} {scope.unit}
              </strong>
            </div>
          </div>
        ) : null}

        {effectiveMode === "heatmap" && hoverCell ? (
          <div className="st-tooltip">
            <div className="st-tooltip__title">
              T{hoverCell.month} · {String(hoverCell.hour).padStart(2, "0")}h
            </div>
            <div className="st-tooltip__row">
              <span>{heatmapCity.name}</span>
              <strong>
                {formatNumber(hoverCell.value, decimals)} {scope.unit}
              </strong>
            </div>
          </div>
        ) : null}

        {effectiveMode === "line" ? (
          <svg
            className="st-chart-svg"
            width={width}
            height={height}
            viewBox={`0 0 ${width} ${height}`}
            role="img"
            aria-label="Biểu đồ đường chu kỳ theo giờ địa phương"
            onMouseLeave={() => setHoverHour(null)}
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

            <path
              d={diurnal
                .map((d, i) => `${i === 0 ? "M" : "L"}${xOf(i).toFixed(1)},${yOf(d.mean).toFixed(1)}`)
                .join(" ")}
              fill="none"
              stroke={isSingleCity ? heatmapCity.color : "#0284c7"}
              strokeWidth="2.8"
              strokeLinecap="round"
              strokeLinejoin="round"
            />

            {diurnal.map((d, i) => {
              const isActive = hoverHour === d.hour_local;
              return (
                <g
                  key={d.hour_local}
                  onMouseEnter={() => setHoverHour(d.hour_local)}
                  onFocus={() => setHoverHour(d.hour_local)}
                  onBlur={() => setHoverHour(null)}
                  tabIndex={0}
                  aria-label={`${String(d.hour_local).padStart(2, "0")}h: ${formatNumber(d.mean, decimals)} ${scope.unit}`}
                >
                  <circle
                    cx={xOf(i)}
                    cy={yOf(d.mean)}
                    r={isActive ? "6" : "4"}
                    fill="#ffffff"
                    stroke={isSingleCity ? heatmapCity.color : "#0284c7"}
                    strokeWidth="2.4"
                  />
                  <text
                    x={xOf(i)}
                    y={height - 12}
                    textAnchor="middle"
                    fontSize="11"
                    fill={isActive ? "#0284c7" : "#64748b"}
                    fontWeight={isActive ? "700" : "500"}
                  >
                    {String(d.hour_local).padStart(2, "0")}h
                  </text>
                </g>
              );
            })}
          </svg>
        ) : (
          <svg
            className="st-chart-svg"
            width={width}
            height={height}
            viewBox={`0 0 ${width} ${height}`}
            role="img"
            aria-label={`Bản đồ nhiệt giờ theo tháng của ${heatmapCity.name}`}
            onMouseLeave={() => setHoverCell(null)}
          >
            {heatmap.map((row, rIdx) => (
              <g key={`hm-row-${row.hour_local}`}>
                <text
                  x={hmMargin.left - 6}
                  y={hmMargin.top + rIdx * cellH + cellH / 2 + 4}
                  textAnchor="end"
                  fontSize="10.5"
                  fill="#64748b"
                  className="tabular-nums"
                >
                  {String(row.hour_local).padStart(2, "0")}h
                </text>
                {row.cells.map((cell, cIdx) => {
                  const t = (cell.value - hmMin) / hmSpan;
                  const fill = interpolateHexColor("#e0f2fe", "#0369a1", t);
                  const isActive =
                    hoverCell?.hour === row.hour_local && hoverCell?.month === cell.month;
                  return (
                    <rect
                      key={`hm-${row.hour_local}-${cell.month}`}
                      x={hmMargin.left + cIdx * cellW + 1}
                      y={hmMargin.top + rIdx * cellH + 1}
                      width={Math.max(4, cellW - 2)}
                      height={Math.max(4, cellH - 2)}
                      rx="3"
                      fill={fill}
                      stroke={isActive ? "#0f172a" : "none"}
                      strokeWidth="1.5"
                      onMouseEnter={() =>
                        setHoverCell({ hour: row.hour_local, month: cell.month, value: cell.value })
                      }
                    />
                  );
                })}
              </g>
            ))}

            {Array.from({ length: 12 }, (_, idx) => (
              <text
                key={`hm-m-${idx + 1}`}
                x={hmMargin.left + idx * cellW + cellW / 2}
                y={height - 10}
                textAnchor="middle"
                fontSize="10.5"
                fill="#64748b"
              >
                T{idx + 1}
              </text>
            ))}
          </svg>
        )}
      </div>
    </section>
  );
}
