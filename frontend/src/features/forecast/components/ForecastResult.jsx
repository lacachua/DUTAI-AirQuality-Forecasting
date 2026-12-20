import {
  formatInTimezoneDisplay,
  formatLocalMockWindow,
  formatPm25,
  formatSignedDiff,
} from "../forecastUtils.js";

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

  const deltaFromStart = formatSignedDiff(forecastValue, observationValue);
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
          Chưa có dữ liệu cho thời điểm tham chiếu đã chọn. Dữ liệu mô phỏng hiện
          có trong khung <strong className="tabular-nums">{mockWindowLocal}</strong>.
        </div>
      )}

      {/* Single chronological stage — zero duplicate forecast values or timestamps */}
      <div className="fc-stage" aria-label="Kết quả dự báo PM2.5">
        <div className="fc-ref-node">
          <span className="fc-node-label">Thời điểm tham chiếu</span>

          {historyLoading ? (
            <div className="fc-inline-loading" role="status">
              <span className="fc-spinner" aria-hidden="true" />
              Đang tải...
            </div>
          ) : historyError ? (
            <div className="fc-node-error">
              <span className="fc-node-empty">Không thể tải dữ liệu</span>
              <button
                type="button"
                className="fc-retry-btn"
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
            <span className="fc-node-empty">Chưa có dữ liệu</span>
          )}

          <time
            className="fc-ref-time tabular-nums"
            dateTime={startUtc || undefined}
          >
            {formatInTimezoneDisplay(startUtc, locationTimezone)}
          </time>
        </div>

        <div className="fc-connector" aria-hidden="true">
          <span className="fc-connector-duration">Sau 24 giờ</span>
          <div className="fc-connector-line-wrap">
            <span className="fc-connector-dot" />
            <span className="fc-connector-line" />
            <span className="fc-connector-dot fc-connector-dot--target" />
          </div>
          {deltaFromStart !== null && (
            <span className="fc-connector-delta tabular-nums">
              {deltaFromStart === "0.00"
                ? "Không đổi"
                : `${deltaFromStart} µg/m³`}
            </span>
          )}
        </div>

        <div className="fc-forecast-node">
          <p className="fc-forecast-label">Dự báo PM2.5 sau 24 giờ</p>

          {predictionLoading ? (
            <div className="fc-inline-loading" role="status">
              <span className="fc-spinner" aria-hidden="true" />
              Đang tính toán dự báo...
            </div>
          ) : predictionError ? (
            <div className="fc-node-error">
              <p className="fc-forecast-empty">Không thể tải dự báo</p>
              <button
                type="button"
                className="fc-retry-btn"
                onClick={onRetryPrediction}
              >
                Thử lại
              </button>
            </div>
          ) : prediction ? (
            <div className="fc-value-row">
              <span className="fc-forecast-value tabular-nums">
                {formatPm25(prediction.pm2_5_ug_m3)}
              </span>
              <span className="fc-forecast-unit">µg/m³</span>
            </div>
          ) : (
            <p className="fc-forecast-empty">Chưa có dữ liệu</p>
          )}

          <time
            className="fc-forecast-time tabular-nums"
            dateTime={displayTargetUtc || undefined}
          >
            {formatInTimezoneDisplay(displayTargetUtc, locationTimezone)}
          </time>
        </div>
      </div>

      {/* Quiet secondary metadata row */}
      <div className="fc-hero-meta">
        <span className="fc-meta-item">
          CAMS tham chiếu sau 24 giờ:{" "}
          {referenceLoading ? (
            "Đang tải..."
          ) : referenceError ? (
            <>
              Chưa thể tải{" "}
              <button
                type="button"
                className="fc-retry-btn"
                style={{ marginLeft: "0.35rem", padding: "0.15rem 0.6rem" }}
                onClick={onRetryReference}
              >
                Thử lại
              </button>
            </>
          ) : referenceRecord ? (
            <>
              <strong className="tabular-nums">
                {formatPm25(referenceRecord.pm2_5)} µg/m³
              </strong>
              {diffFromCams !== null && (
                <span className="fc-meta-diff tabular-nums">
                  {" "}
                  · chênh lệch {diffFromCams} µg/m³
                </span>
              )}
            </>
          ) : (
            <strong>Chưa có dữ liệu</strong>
          )}
        </span>

        <span className="fc-meta-item tabular-nums">
          Độ tin cậy:{" "}
          <strong>
            {prediction && typeof prediction.confidence === "number"
              ? `${(prediction.confidence * 100).toFixed(1)}%`
              : "Chưa có dữ liệu"}
          </strong>
        </span>
      </div>
    </>
  );
}
