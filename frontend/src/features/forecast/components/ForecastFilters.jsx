import {
  formatInTimezoneDisplay,
  formatLocationShort,
} from "../forecastUtils.js";

export default function ForecastFilters({
  locations,
  locationsLoading,
  locationsError,
  filters,
  timeOptions,
  selectedUtcIso,
  submittedCityName,
  submittedTimestampUtc,
  submittedTimezone,
  validationErrors,
  isSubmitting,
  hasPendingChanges,
  onLocationChange,
  onDateChange,
  onUtcChange,
  onSubmit,
  onRetryLocations,
}) {
  return (
    <div className="fc-controls-bar" aria-label="Chọn thành phố và thời điểm tham chiếu">
      {locationsError ? (
        <div className="fc-alert" role="alert">
          <div>
            <p className="fc-alert-title">Không thể tải danh sách thành phố</p>
            <p className="fc-alert-detail">{locationsError}</p>
          </div>
          <button
            type="button"
            className="fc-retry-btn"
            onClick={onRetryLocations}
          >
            Thử lại
          </button>
        </div>
      ) : (
        <form className="fc-filters-form" onSubmit={onSubmit} noValidate>
          <div className="fc-field">
            <label htmlFor="fc-location" className="fc-label">
              Thành phố
            </label>
            <select
              id="fc-location"
              className="fc-select"
              value={filters.locationId}
              onChange={(event) => onLocationChange(event.target.value)}
              disabled={locationsLoading || locations.length === 0}
              aria-invalid={Boolean(validationErrors.locationId)}
            >
              {locationsLoading ? (
                <option value="">Đang tải...</option>
              ) : (
                locations.map((location) => (
                  <option key={location.location_id} value={location.location_id}>
                    {formatLocationShort(location)}
                  </option>
                ))
              )}
            </select>
            {validationErrors.locationId && (
              <p className="fc-field-error" role="alert">
                {validationErrors.locationId}
              </p>
            )}
          </div>

          <div className="fc-field">
            <label htmlFor="fc-date-local" className="fc-label">
              Ngày tham chiếu
            </label>
            <input
              id="fc-date-local"
              type="date"
              className="fc-input tabular-nums"
              value={filters.localDate}
              onChange={(event) => onDateChange(event.target.value)}
              disabled={locationsLoading}
              aria-invalid={Boolean(validationErrors.date)}
            />
            {validationErrors.date && (
              <p className="fc-field-error" role="alert">
                {validationErrors.date}
              </p>
            )}
          </div>

          <div className="fc-field">
            <label htmlFor="fc-time-local" className="fc-label">
              Giờ tham chiếu
            </label>
            <select
              id="fc-time-local"
              className="fc-select tabular-nums"
              value={selectedUtcIso || ""}
              onChange={(event) => onUtcChange(event.target.value)}
              disabled={locationsLoading || timeOptions.length === 0}
              aria-invalid={Boolean(validationErrors.time)}
            >
              {timeOptions.length === 0 ? (
                <option value="">Chọn ngày hợp lệ</option>
              ) : (
                timeOptions.map((option) => (
                  <option key={option.utcIso} value={option.utcIso}>
                    {option.localTime}
                  </option>
                ))
              )}
            </select>
            {validationErrors.time && (
              <p className="fc-field-error" role="alert">
                {validationErrors.time}
              </p>
            )}
          </div>

          <button
            type="submit"
            className="fc-submit-btn"
            disabled={locationsLoading || locations.length === 0 || isSubmitting}
          >
            {isSubmitting ? (
              <>
                <span className="fc-spinner" aria-hidden="true" />
                Đang tải...
              </>
            ) : (
              "Xem dự báo"
            )}
          </button>
        </form>
      )}

      {!locationsError && hasPendingChanges && (
        <p className="fc-dirty-hint" role="status">
          Đang hiển thị kết quả cho{" "}
          <strong>
            {submittedCityName}
            {submittedTimestampUtc
              ? ` · ${formatInTimezoneDisplay(submittedTimestampUtc, submittedTimezone)}`
              : ""}
          </strong>
          . Nhấn &ldquo;Xem dự báo&rdquo; để cập nhật theo lựa chọn mới.
        </p>
      )}
    </div>
  );
}
