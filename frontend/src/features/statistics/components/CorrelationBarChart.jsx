import { formatSigned } from "../../../shared/formatters.js";
import { IconInfo } from "../../../components/ui/Icons.jsx";

export function CorrelationBarChart({ correlations }) {
  const sorted = [...(correlations || [])].sort(
    (a, b) => Number(b.spearman) - Number(a.spearman)
  );

  return (
    <section className="aq-section-card" aria-label="Biểu đồ tương quan Spearman">
      <div className="aq-section-head">
        <div>
          <h2 className="aq-section-title">Tương quan Spearman với PM2.5 (t + 24h)</h2>
          <p className="aq-section-subtitle">
            Số liệu thực từ ma trận EDA trên tập Train (xanh dương: thuận · cam: nghịch).
          </p>
        </div>
        <span className="aq-pill aq-pill--mint">Dữ liệu EDA thật</span>
      </div>

      <div className="st-corr-list">
        {sorted.map((item) => {
          const val = Number(item.spearman);
          const isPos = val >= 0;
          const widthPct = Math.min(48, Math.abs(val) * 48);
          return (
            <div key={item.feature} className="st-corr-row" title={`${item.feature}: ${val}`}>
              <span className="st-corr-label">{item.label}</span>
              <div className="st-corr-track" aria-hidden="true">
                <span className="st-corr-axis" />
                <span
                  className={`st-corr-bar ${isPos ? "st-corr-bar--pos" : "st-corr-bar--neg"}`}
                  style={{
                    left: isPos ? "50%" : `${50 - widthPct}%`,
                    width: `${widthPct}%`,
                  }}
                />
              </div>
              <span className={`st-corr-val ${isPos ? "st-corr-val--pos" : "st-corr-val--neg"}`}>
                {formatSigned(val, 2)}
              </span>
            </div>
          );
        })}
      </div>

      <p className="aq-chart-note">
        <IconInfo size={14} />
        <span>Tương quan không đồng nghĩa với quan hệ nhân quả.</span>
      </p>
    </section>
  );
}
