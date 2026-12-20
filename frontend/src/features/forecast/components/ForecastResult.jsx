import {
  formatInTimezoneDisplay,
  formatLocalMockWindow,
  formatPm25,
  formatSignedDiff,
} from "../forecastUtils.js";

function WindForecastIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M3.5 9.5h11a2.75 2.75 0 1 0-2.6-3.6" />
      <path d="M3.5 14h14a2.5 2.5 0 1 1-2.4 3.2" />
      <path d="M3.5 18.5h6.5" />
    </svg>
  );
}

function ClockIcon() {
  return (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="12" r="9" />
      <polyline points="12 7 12 12 15.5 14" />
    </svg>
  );
}

function CompareIcon() {
  return (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M7 16V4m0 0-3 3m3-3 3 3" />
      <path d="M17 8v12m0 0 3-3m-3 3-3-3" />
    </svg>
  );
}

function ShieldIcon() {
  return (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 3 5 6v5.5c0 4.5 3 8.2 7 9.5 4-1.3 7-5 7-9.5V6l-7-3Z" />
      <polyline points="9 12 11 14 15 10" />
    </svg>
  );
}

function TrendBadge({ forecastValue, referenceValue }) {
  if (
    typeof forecastValue !== "number" ||
    !Number.isFinite(forecastValue) ||
    typeof referenceValue !== "number" ||
    !Number.isFinite(referenceValue)
  ) {
    return null;
  }

  const diff = forecastValue - referenceValue;
  const formatted = formatSignedDiff(forecastValue, referenceValue);

  if (Math.abs(diff) < 0.005) {
    return (
      <span className="fc-trend-pill fc-trend-pill--flat tabular-nums">
        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <line x1="5" y1="12" x2="19" y2="12" />
          <polyline points="13 6 19 12 13 18" />
        </svg>
        Không đổi
      </span>
    );
  }

  if (diff > 0) {
    return (
      <span className="fc-trend-pill fc-trend-pill--up tabular-nums">
        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <line x1="7" y1="17" x2="17" y2="7" />
          <polyline points="8 7 17 7 17 16" />
        </svg>
        Tăng {formatted} µg/m³
      </span>
    );
  }

  return (
    <span className="fc-trend-pill fc-trend-pill--down tabular-nums">
      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <line x1="7" y1="7" x2="17" y2="17" />
        <polyline points="17 8 17 17 8 17" />
      </svg>
      Giảm {formatted} µg/m³
    </span>
  );
}

export default function ForecastResult({
  locationTimezone,
  referenceTimestampUtc,
  targetTimestampUtc,
  observationAtT,
  historyCount,
  historyLoading,
  historyError,
  prediction,
  predictionLoading,
  predictionError,
  referenceRecord,
  referenceLoading,
  referenceError,
  onRetryHistory,
  onRetryPrediction,
  onRetryReference,
}) {
  const forecastValue = prediction?.pm2_5_ug_m3;
  const observationValue = observationAtT?.pm2_5;
  const referenceValue = referenceRecord?.pm2_5;
  const diffFromCams = formatSignedDiff(forecastValue, referenceValue);

  const startUtc = prediction?.timestamp_utc || referenceTimestampUtc;
  const displayTargetUtc = prediction?.prediction_timestamp_utc || targetTimestampUtc;

  const missingHistoryAtSelection =
    !historyLoading &&
    !historyError &&
    Boolean(referenceTimestampUtc) &&
    (historyCount === 0 || !observationAtT);

  const mockWindowLocal = formatLocalMockWindow(locationTimezone);

  return (
    <>
      {missingHistoryAtSelection && (
        <div className="fc-no-data-note" role="status">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <circle cx="12" cy="12" r="10" />
            <line x1="12" y1="8" x2="12" y2="12" />
            <line x1="12" y1="16" x2="12.01" y2="16" />
          </svg>
          <span>
            Chưa có dữ liệu cho thời điểm tham chiếu đã chọn. Dữ liệu mô phỏng
            hiện có trong khung{" "}
            <strong className="tabular-nums">{mockWindowLocal}</strong>.
          </span>
        </div>
      )}

      {/* Divided primary cards: Forecast Hero (Sky -> Mint) + Reference Moment */}
      <section className="fc-cards-primary" aria-label="Kết quả dự báo PM2.5">
        <article className="fc-info-card fc-info-card--hero">
          <div className="fc-card-head">
            <div className="fc-card-head-left">
              <span className="fc-icon-badge fc-icon-badge--white">
                <WindForecastIcon />
              </span>
              <h2 className="fc-card-title">Dự báo PM2.5 sau 24 giờ</h2>
            </div>
            <TrendBadge
              forecastValue={forecastValue}
              referenceValue={observationValue}
            />
          </div>

          <div>
            {predictionLoading ? (
              <div className="fc-inline-loading" role="status">
                <span className="fc-spinner" aria-hidden="true" />
                Đang tính toán dự báo...
              </div>
            ) : predictionError ? (
              <div>
                <p className="fc-card-empty">Không thể tải dự báo</p>
                <button
                  type="button"
                  className="fc-retry-btn"
                  style={{ marginTop: "0.4rem" }}
                  onClick={onRetryPrediction}
                >
                  Thử lại
                </button>
              </div>
            ) : prediction ? (
              <div className="fc-value-row">
                <span className="fc-hero-value tabular-nums">
                  {formatPm25(prediction.pm2_5_ug_m3)}
                </span>
                <span className="fc-hero-unit">µg/m³</span>
              </div>
            ) : (
              <p className="fc-card-empty">Chưa có dữ liệu</p>
            )}
          </div>

          <div className="fc-card-foot">
            <time
              className="fc-card-time tabular-nums"
              dateTime={displayTargetUtc || undefined}
            >
              {formatInTimezoneDisplay(displayTargetUtc, locationTimezone)}
            </time>
            <span>Dự báo 24 giờ kể từ mốc tham chiếu</span>
          </div>
        </article>

        <article className="fc-info-card">
          <div className="fc-card-head">
            <div className="fc-card-head-left">
              <span className="fc-icon-badge fc-icon-badge--sky">
                <ClockIcon />
              </span>
              <h2 className="fc-card-title">Thời điểm tham chiếu</h2>
            </div>
          </div>

          <div>
            {historyLoading ? (
              <div className="fc-inline-loading" role="status">
                <span className="fc-spinner" aria-hidden="true" />
                Đang tải...
              </div>
            ) : historyError ? (
              <div>
                <p className="fc-card-empty">Không thể tải dữ liệu</p>
                <button
                  type="button"
                  className="fc-retry-btn"
                  style={{ marginTop: "0.4rem" }}
                  onClick={onRetryHistory}
                >
                  Thử lại
                </button>
              </div>
            ) : observationAtT ? (
              <div className="fc-value-row">
                <span className="fc-ref-value tabular-nums">
                  {formatPm25(observationAtT.pm2_5)}
                </span>
                <span className="fc-ref-unit">µg/m³</span>
              </div>
            ) : (
              <p className="fc-card-empty">Chưa có dữ liệu</p>
            )}
          </div>

          <div className="fc-card-foot">
            <time
              className="fc-card-time tabular-nums"
              dateTime={startUtc || undefined}
            >
              {formatInTimezoneDisplay(startUtc, locationTimezone)}
            </time>
            {observationAtT && (
              <span className="tabular-nums">
                TB 24 giờ: {formatPm25(observationAtT.pm25_rolling_mean_24h)} µg/m³
              </span>
            )}
          </div>
        </article>
      </section>

      {/* Secondary info cards: CAMS reference & Confidence */}
      <section className="fc-cards-secondary" aria-label="Thông tin đối chiếu và độ tin cậy">
        <div className="fc-mini-card">
          <div className="fc-mini-left">
            <span className="fc-icon-badge fc-icon-badge--mint">
              <CompareIcon />
            </span>
            <div className="fc-mini-text">
              <span className="fc-mini-label">CAMS tham chiếu sau 24 giờ</span>
              {referenceLoading ? (
                <span className="fc-mini-value fc-mini-value--muted">Đang tải...</span>
              ) : referenceError ? (
                <span className="fc-mini-value fc-mini-value--muted">Chưa thể tải</span>
              ) : referenceRecord ? (
                <span className="fc-mini-value tabular-nums">
                  {formatPm25(referenceRecord.pm2_5)} µg/m³
                  {diffFromCams !== null ? ` · lệch ${diffFromCams} µg/m³` : ""}
                </span>
              ) : (
                <span className="fc-mini-value fc-mini-value--muted">Chưa có dữ liệu</span>
              )}
            </div>
          </div>
          {referenceError && (
            <button
              type="button"
              className="fc-retry-btn"
              onClick={onRetryReference}
            >
              Thử lại
            </button>
          )}
        </div>

        <div className="fc-mini-card">
          <div className="fc-mini-left">
            <span className="fc-icon-badge fc-icon-badge--sky">
              <ShieldIcon />
            </span>
            <div className="fc-mini-text">
              <span className="fc-mini-label">Độ tin cậy dự báo</span>
              <span
                className={`fc-mini-value${
                  prediction && typeof prediction.confidence === "number"
                    ? " tabular-nums"
                    : " fc-mini-value--muted"
                }`}
              >
                {prediction && typeof prediction.confidence === "number"
                  ? `${(prediction.confidence * 100).toFixed(1)}%`
                  : "Chưa có dữ liệu"}
              </span>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
