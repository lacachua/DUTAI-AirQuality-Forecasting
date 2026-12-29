import { useId, useState } from "react";
import { LOCATION_BY_ID } from "../../../shared/constants.js";
import { computeNiceUpperBound } from "../../../shared/chartUtils.js";
import { formatNumber } from "../../../shared/formatters.js";
import { useContainerWidth } from "../../../shared/useContainerWidth.js";

export function CityComparisonChart({ data }) {
  const gradId = useId().replace(/:/g, "");
  const [containerRef, containerWidth] = useContainerWidth(960);
  const [hoveredId, setHoveredId] = useState(null);

  const { by_city: byCity, scope } = data;
  const decimals = scope.decimals ?? 2;
  const selectedId = scope.location_id;

  const width = Math.max(320, containerWidth);
  const height = width < 560 ? 270 : 285;
  const margin = { top: 24, right: 24, bottom: 48, left: 54 };
  const innerW = Math.max(140, width - margin.left - margin.right);
  const innerH = Math.max(100, height - margin.top - margin.bottom);

  const maxVal = Math.max(
    1,
    ...byCity.map((r) => Math.max(Number(r.mean || 0), Number(r.median || 0)))
  );
  const { upper, ticks } = computeNiceUpperBound(maxVal * 1.15, 4);
  const yOf = (v) => margin.top + innerH - (v / upper) * innerH;

  const bandW = innerW / Math.max(1, byCity.length);
  const barW = Math.min(54, Math.max(22, bandW * 0.44));
  const activeRow = hoveredId ? byCity.find((r) => r.location_id === hoveredId) : null;

  return (
    <section className="aq-section-card" aria-label="Biểu đồ so sánh 5 thành phố">
      <div className="aq-section-head">
        <div>
          <h2 className="aq-section-title">
            So sánh Mean &amp; Median giữa 5 thành phố ({scope.short_label})
          </h2>
          <p className="aq-section-subtitle">
            Cột thể hiện giá trị Trung bình (Mean); vạch ngang đậm đánh dấu Trung vị (Median) giúp nhận diện độ lệch phải.
          </p>
        </div>
        <span className="aq-pill aq-pill--sky">Đơn vị: {scope.unit}</span>
      </div>

      <div className="st-chart-wrap" ref={containerRef}>
        {activeRow ? (
          <div className="st-tooltip">
            <div className="st-tooltip__title">
              {activeRow.location_id} — {activeRow.name}
            </div>
            <div className="st-tooltip__row">
              <span>Mean</span>
              <strong>
                {formatNumber(activeRow.mean, decimals)} {scope.unit}
              </strong>
            </div>
            <div className="st-tooltip__row">
              <span>Median</span>
              <strong>
                {formatNumber(activeRow.median, decimals)} {scope.unit}
              </strong>
            </div>
            <div className="st-tooltip__row">
              <span>Min – Max</span>
              <span>
                {formatNumber(activeRow.min, decimals)} – {formatNumber(activeRow.max, decimals)}
              </span>
            </div>
            <div className="st-tooltip__row">
              <span>Std</span>
              <span>{formatNumber(activeRow.std, decimals)}</span>
            </div>
          </div>
        ) : null}

        <svg
          className="st-chart-svg"
          width={width}
          height={height}
          viewBox={`0 0 ${width} ${height}`}
          role="img"
          aria-label={`Biểu đồ cột so sánh ${scope.short_label} giữa 5 thành phố`}
          onMouseLeave={() => setHoveredId(null)}
        >
          <defs>
            <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#0284c7" />
              <stop offset="100%" stopColor="#14b8a6" />
            </linearGradient>
          </defs>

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

          {byCity.map((row, idx) => {
            const cx = margin.left + bandW * idx + bandW / 2;
            const x = cx - barW / 2;
            const yMean = yOf(Math.max(0, row.mean));
            const barH = Math.max(2, margin.top + innerH - yMean);
            const yMedian = yOf(Math.max(0, row.median));
            const isDimmed = selectedId !== "ALL" && selectedId !== row.location_id;
            const cityColor = LOCATION_BY_ID[row.location_id]?.color || "#0284c7";
            const fill =
              isDimmed
                ? "#cbd5e1"
                : selectedId === row.location_id
                  ? `url(#${gradId})`
                  : cityColor;

            return (
              <g
                key={row.location_id}
                onMouseEnter={() => setHoveredId(row.location_id)}
                onFocus={() => setHoveredId(row.location_id)}
                onBlur={() => setHoveredId(null)}
                tabIndex={0}
                aria-label={`${row.name}: Mean ${formatNumber(row.mean, decimals)}, Median ${formatNumber(row.median, decimals)} ${scope.unit}`}
              >
                <rect
                  x={x}
                  y={yMean}
                  width={barW}
                  height={barH}
                  rx="8"
                  fill={fill}
                  opacity={hoveredId && hoveredId !== row.location_id ? 0.58 : 0.94}
                />
                {/* Median marker */}
                <line
                  x1={x - 5}
                  y1={yMedian}
                  x2={x + barW + 5}
                  y2={yMedian}
                  stroke={isDimmed ? "#64748b" : "#0f172a"}
                  strokeWidth="2.4"
                  strokeLinecap="round"
                />
                {/* Value label above bar */}
                <text
                  x={cx}
                  y={yMean - 7}
                  textAnchor="middle"
                  fontSize="11"
                  fontWeight="700"
                  fill={isDimmed ? "#64748b" : "#0f172a"}
                  className="tabular-nums"
                >
                  {formatNumber(row.mean, decimals)}
                </text>
                {/* City label */}
                <text
                  x={cx}
                  y={height - 22}
                  textAnchor="middle"
                  fontSize="12"
                  fontWeight={selectedId === row.location_id ? "700" : "600"}
                  fill={isDimmed ? "#64748b" : "#1e293b"}
                >
                  {row.name}
                </text>
                <text
                  x={cx}
                  y={height - 8}
                  textAnchor="middle"
                  fontSize="10"
                  fill="#94a3b8"
                >
                  {row.location_id}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
    </section>
  );
}
