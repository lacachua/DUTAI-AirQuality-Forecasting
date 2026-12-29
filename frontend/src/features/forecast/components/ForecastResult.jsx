import {
  formatLocalDateTime,
  formatPm25,
  formatSigned,
  formatUtcDateTime,
  getPm25Level,
} from "../../../shared/formatters.js";
import { LOCATION_BY_ID } from "../../../shared/constants.js";
import { StatCard } from "../../../components/ui/StatCard.jsx";
import { MiniCard } from "../../../components/ui/MiniCard.jsx";
import {
  IconActivity,
  IconInfo,
  IconSpark,
  IconTrendingUp,
} from "../../../components/ui/Icons.jsx";

export function ForecastResult({ result }) {
  const location = LOCATION_BY_ID[result.locationId] || LOCATION_BY_ID.L01;
  const level = getPm25Level(result.prediction);
  const maxAbsShap = Math.max(
    1,
    ...(result.topFeatures || []).map((f) => Math.abs(f.contribution))
  );

  return (
    <>
      {/* Tang 3: Hang the KPI chinh (1.35fr : 1fr) */}
      <section className="aq-cards-primary" aria-label="Kết quả dự báo chính">
        <StatCard
          variant="hero"
          label={`Dự báo PM2.5 tại t + 24h · ${location.name}`}
          value={formatPm25(result.prediction)}
          unit="µg/m³"
          badge={<span className="aq-pill aq-pill--hero">{level.label}</span>}
          meta={`Mốc dự báo: ${formatLocalDateTime(result.targetTime, location.timezone)} (giờ địa phương)`}
          footer={
            <>
              <span>{formatUtcDateTime(result.targetTime)}</span>
              <span>{result.modelVersion}</span>
            </>
          }
        >
          <div className="fc-meta-chips">
            <span className="fc-chip">Đầu vào t: {formatUtcDateTime(result.inputTime)}</span>
            <span className="fc-chip">Múi giờ: {location.timezone}</span>
          </div>
        </StatCard>

        <StatCard
          label="Đối chiếu dữ liệu CAMS (t + 24h)"
          value={result.referenceCams !== null ? formatPm25(result.referenceCams) : "—"}
          unit={result.referenceCams !== null ? "µg/m³" : ""}
          badge={
            <span className={`aq-pill aq-pill--${result.referenceCams !== null ? "mint" : "sky"}`}>
              {result.referenceCams !== null ? "Tham chiếu" : "Chưa có dữ liệu"}
            </span>
          }
          meta="Chỉ dùng để kiểm chứng kết quả; không đưa vào đầu vào mô hình."
          footer={
            <>
              <span>Mức hiện tại (t): {formatPm25(result.currentPm25)} µg/m³</span>
              <span>Sai số |Ŷ−Y|: {result.modelAbsError !== null ? `${formatPm25(result.modelAbsError)} µg/m³` : "—"}</span>
            </>
          }
        >
          <div className="fc-compare-row">
            <div className="fc-compare-box">
              <p className="fc-compare-box__label">Lệch dự báo (Ŷ − CAMS)</p>
              <p className="fc-compare-box__value">
                {result.errorVsCams !== null ? `${formatSigned(result.errorVsCams)} µg/m³` : "—"}
              </p>
            </div>
            <div className="fc-compare-box">
              <p className="fc-compare-box__label">Sai số Persistence</p>
              <p className="fc-compare-box__value">
                {result.persistenceAbsError !== null ? `${formatPm25(result.persistenceAbsError)} µg/m³` : "—"}
              </p>
            </div>
          </div>
        </StatCard>
      </section>

      {/* Tang 4: 3 mini-card bo tro */}
      <section className="aq-cards-secondary" aria-label="Chỉ số đối chiếu bổ sung">
        <MiniCard
          icon={<IconActivity size={18} />}
          tone="sky"
          label="PM2.5 quan sát tại t"
          value={`${formatPm25(result.currentPm25)} µg/m³`}
          subtitle={formatLocalDateTime(result.inputTime, location.timezone)}
        />
        <MiniCard
          icon={<IconTrendingUp size={18} />}
          tone="mint"
          label="Biến động dự kiến (24h)"
          value={result.delta24h !== null ? `${formatSigned(result.delta24h)} µg/m³` : "—"}
          subtitle={
            result.delta24h === null
              ? "Chưa đủ dữ liệu tại t"
              : result.delta24h > 0
                ? "Xu hướng tăng so với hiện tại"
                : result.delta24h < 0
                  ? "Xu hướng giảm so với hiện tại"
                  : "Ổn định quanh mức hiện tại"
          }
        />
        <MiniCard
          icon={<IconSpark size={18} />}
          tone="sky"
          label="Đánh giá so với Baseline"
          value={
            result.modelAbsError !== null && result.persistenceAbsError !== null
              ? result.modelAbsError <= result.persistenceAbsError
                ? "Tốt hơn Persistence"
                : "Kém hơn Persistence"
              : "Chờ đối chiếu CAMS"
          }
          subtitle={
            result.modelAbsError !== null && result.persistenceAbsError !== null
              ? `Mô hình ${formatPm25(result.modelAbsError)} vs Baseline ${formatPm25(result.persistenceAbsError)} µg/m³`
              : "Không có giá trị CAMS tham chiếu tại mốc này"
          }
        />
      </section>

      {/* Khoi Yeu to anh huong chinh (Top Features - SHAP) */}
      <section className="aq-section-card" aria-label="Yếu tố ảnh hưởng chính (SHAP)">
        <div className="aq-section-head">
          <div>
            <h2 className="aq-section-title">Yếu tố ảnh hưởng chính (Top Features · SHAP)</h2>
            <p className="aq-section-subtitle">
              Tối đa 3 đặc trưng có |SHAP| lớn nhất đóng góp đẩy tăng (+) hoặc kéo giảm (−) dự báo tại {location.name}.
            </p>
          </div>
          <span className="aq-pill aq-pill--sky">{result.topFeatures.length} đặc trưng nổi bật</span>
        </div>

        {result.topFeatures.length === 0 ? (
          <p className="aq-chart-note">
            <IconInfo size={15} />
            <span>Mô hình hiện tại không cung cấp đóng góp SHAP (ví dụ baseline Persistence).</span>
          </p>
        ) : (
          <div className="fc-shap-list">
            {result.topFeatures.map((item) => {
              const ratioPct = Math.min(50, (Math.abs(item.contribution) / maxAbsShap) * 48);
              const isPos = item.contribution >= 0;
              return (
                <div key={item.feature} className="fc-shap-row">
                  <div className="fc-shap-label">
                    <span className="fc-shap-name">{item.label}</span>
                    <span className="fc-shap-sub">
                      {item.feature}
                      {item.featureValue !== null
                        ? ` · ${formatPm25(item.featureValue)}${item.unit ? ` ${item.unit}` : ""}`
                        : ""}
                    </span>
                  </div>
                  <div className="fc-shap-track" aria-hidden="true">
                    <span className="fc-shap-axis" />
                    <span
                      className={`fc-shap-bar ${isPos ? "fc-shap-bar--pos" : "fc-shap-bar--neg"}`}
                      style={{
                        left: isPos ? "50%" : `${50 - ratioPct}%`,
                        width: `${ratioPct}%`,
                      }}
                    />
                  </div>
                  <span
                    className={`fc-shap-val ${isPos ? "fc-shap-val--pos" : "fc-shap-val--neg"}`}
                  >
                    {formatSigned(item.contribution)} µg/m³
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </>
  );
}
