import {
  formatInTimezoneDisplay,
  formatLocationShort,
} from "../forecastUtils.js";

function PinIcon() {
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0Z" />
      <circle cx="12" cy="10" r="2.8" />
    </svg>
  );
}

function CalendarIcon() {
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="3" y="4" width="18" height="18" rx="3" />
      <line x1="8" y1="2" x2="8" y2="6" />
      <line x1="16" y1="2" x2="16" y2="6" />
      <line x1="3" y1="10" x2="21" y2="10" />
    </svg>
  );
}

function ClockIcon() {
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="12" r="9" />
      <polyline points="12 7 12 12 15.5 14" />
    </svg>
  );
}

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
    <section className="fc-filter-card" aria-label="Chọn thành phố và thời điểm tham chiếu">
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
              <PinIcon />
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
              <CalendarIcon />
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
              <ClockIcon />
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
    </section>
  );
}
