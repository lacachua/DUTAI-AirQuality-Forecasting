import { LOCATION_BY_ID } from "../../../shared/constants.js";
import { formatInteger, formatNumber } from "../../../shared/formatters.js";
import { StatCard } from "../../../components/ui/StatCard.jsx";
import { MiniCard } from "../../../components/ui/MiniCard.jsx";
import {
  IconActivity,
  IconCalendar,
  IconDroplet,
  IconTrendingUp,
  IconWind,
} from "../../../components/ui/Icons.jsx";
import {
  findCityExtremes,
  findMonthlyExtremes,
  getScopeTitle,
  getSkewPercent,
} from "../statisticsUtils.js";

export function StatisticsKpis({ data }) {
  const { scope, summary, by_city: byCity, monthly, city_extras: extras } = data;
  const decimals = scope.decimals ?? 2;
  const isAll = scope.location_id === "ALL";
  const skewPct = getSkewPercent(summary.mean, summary.median);
  const { highest, lowest } = findCityExtremes(byCity);
  const { peak, trough } = findMonthlyExtremes(monthly, scope.location_id);

  const heroBadgeText = isAll
    ? highest
      ? `Cao nhất: ${highest.name}`
      : "Tổng hợp 5 TP"
    : skewPct !== null
      ? skewPct > 0
        ? `Lệch phải (+${skewPct}%)`
        : skewPct < 0
          ? `Lệch trái (${skewPct}%)`
          : "Cân đối"
      : getScopeTitle(scope.location_id);

  const activeCityExtra = !isAll ? extras?.[scope.location_id] : null;
  const cairoRatio = extras?.L04?.pm10_pm25_ratio ?? 2.05;

  return (
    <>
      {/* Tang 3: KPI chinh (1.35fr : 1fr) */}
      <section className="aq-cards-primary" aria-label="Chỉ số thống kê chính">
        <StatCard
          variant="hero"
          label={`Trung bình (Mean) · ${scope.short_label} · ${getScopeTitle(scope.location_id)}`}
          value={formatNumber(summary.mean, decimals)}
          unit={scope.unit}
          badge={<span className="aq-pill aq-pill--hero">{heroBadgeText}</span>}
          meta={`Khoảng thời gian: ${scope.date_range}`}
          footer={
            <>
              <span>Số bản ghi: {formatInteger(summary.count)}</span>
              <span>Độ lệch chuẩn (Std): {formatNumber(summary.std, decimals)} {scope.unit}</span>
            </>
          }
        />

        <StatCard
          label={`Trung vị (Median) ${isAll ? "ước lượng gộp" : ""}`}
          value={formatNumber(summary.median, decimals)}
          unit={scope.unit}
          badge={
            <span className={`aq-pill aq-pill--${data.source.has_exact_audit_summary ? "mint" : "amber"}`}>
              {data.source.has_exact_audit_summary ? "Từ audit thật" : "Mô phỏng split"}
            </span>
          }
          meta="Phân phối ô nhiễm lệch phải tự nhiên — giữ lại các cực trị thay vì cắt IQR."
          footer={
            <>
              <span>Thiếu (NaN): 0,00%</span>
              <span>Chuẩn lưới 3 giờ UTC</span>
            </>
          }
        >
          <div className="st-kpi-grid">
            <div className="st-kpi-box">
              <p className="st-kpi-box__label">Thấp nhất (Min)</p>
              <p className="st-kpi-box__val">
                {formatNumber(summary.min, decimals)} {scope.unit}
              </p>
            </div>
            <div className="st-kpi-box">
              <p className="st-kpi-box__label">Cao nhất (Max)</p>
              <p className="st-kpi-box__val">
                {formatNumber(summary.max, decimals)} {scope.unit}
              </p>
            </div>
          </div>
        </StatCard>
      </section>

      {/* Tang 4: 3 mini-card bo tro */}
      <section className="aq-cards-secondary" aria-label="Điểm nổi bật thống kê">
        {isAll ? (
          <>
            <MiniCard
              icon={<IconTrendingUp size={18} />}
              tone="sky"
              label="Thành phố có Mean cao nhất"
              value={highest ? `${highest.name} — ${formatNumber(highest.mean, decimals)}` : "—"}
              subtitle={
                highest
                  ? `Đỉnh Max: ${formatNumber(highest.max, decimals)} ${scope.unit} (Std ${formatNumber(highest.std, decimals)})`
                  : ""
              }
            />
            <MiniCard
              icon={<IconWind size={18} />}
              tone="mint"
              label="Thành phố có Mean thấp nhất"
              value={lowest ? `${lowest.name} — ${formatNumber(lowest.mean, decimals)}` : "—"}
              subtitle={
                lowest
                  ? `Trung vị: ${formatNumber(lowest.median, decimals)} ${scope.unit} · Gió TB ${formatNumber(extras?.[lowest.location_id]?.wind_mean, 2)} m/s`
                  : ""
              }
            />
            <MiniCard
              icon={<IconActivity size={18} />}
              tone="sky"
              label="Đặc trưng nổi bật chéo TP"
              value={`Cairo PM10/PM2.5 = ${formatNumber(cairoRatio, 2)}`}
              subtitle={`Đà Nẵng O₃ TB ${formatNumber(extras?.L02?.ozone_mean, 1)} µg/m³ · Hà Nội CO TB ${formatNumber(extras?.L01?.co_mean, 1)} µg/m³`}
            />
          </>
        ) : (
          <>
            <MiniCard
              icon={<IconCalendar size={18} />}
              tone="sky"
              label="Tháng cao nhất / thấp nhất (ước lượng)"
              value={peak && trough ? `T${peak.month} cao · T${trough.month} thấp` : "—"}
              subtitle={
                peak && trough
                  ? `${formatNumber(peak.value, decimals)} vs ${formatNumber(trough.value, decimals)} ${scope.unit}`
                  : ""
              }
            />
            <MiniCard
              icon={<IconWind size={18} />}
              tone="mint"
              label="Tốc độ gió TB (toàn bộ)"
              value={`${formatNumber(activeCityExtra?.wind_mean, 2)} m/s`}
              subtitle={`Múi giờ: ${LOCATION_BY_ID[scope.location_id]?.timezone || "UTC"}`}
            />
            <MiniCard
              icon={<IconDroplet size={18} />}
              tone="sky"
              label="Độ ẩm & lượng mưa TB"
              value={`${formatNumber(activeCityExtra?.humidity_mean, 1)}% · ${formatNumber(activeCityExtra?.precip_mean, 2)} mm/3h`}
              subtitle={`Tỷ lệ PM10/PM2.5: ${formatNumber(activeCityExtra?.pm10_pm25_ratio, 2)}`}
            />
          </>
        )}
      </section>
    </>
  );
}
