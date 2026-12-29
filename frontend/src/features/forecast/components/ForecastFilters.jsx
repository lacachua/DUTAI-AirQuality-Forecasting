import { DATASET_META, UTC_HOURS } from "../../../shared/constants.js";
import { formatDateVn } from "../../../shared/formatters.js";
import { IconSpark } from "../../../components/ui/Icons.jsx";

export function ForecastFilters({
  locations,
  filters,
  errors,
  loading,
  onChange,
  onSubmit,
}) {
  return (
    <form
      className="aq-card aq-filter-card"
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit();
      }}
      noValidate
    >
      <div className="aq-filter-grid fc-filter-grid">
        <div className="aq-field">
          <label className="aq-field__label" htmlFor="fc-location">
            Địa điểm quan sát
          </label>
          <select
            id="fc-location"
            className="aq-control"
            value={filters.locationId}
            onChange={(e) => onChange({ locationId: e.target.value })}
            disabled={loading}
          >
            {locations.map((loc) => (
              <option key={loc.id} value={loc.id}>
                {loc.id} — {loc.name} ({loc.country})
              </option>
            ))}
          </select>
          {errors.locationId ? <p className="aq-field__hint fc-field-error">{errors.locationId}</p> : null}
        </div>

        <div className="aq-field">
          <label className="aq-field__label" htmlFor="fc-date">
            Ngày đầu vào (UTC · Tập Test)
          </label>
          <input
            id="fc-date"
            type="date"
            className="aq-control tabular-nums"
            value={filters.date}
            min={DATASET_META.testMinDate}
            max={DATASET_META.testMaxDate}
            onChange={(e) => onChange({ date: e.target.value })}
            disabled={loading}
          />
          {/* {errors.date ? (
            <p className="aq-field__hint fc-date-hint fc-field-error">{errors.date}</p>
          ) : (
            <p className="aq-field__hint fc-date-hint">
              Đang chọn: <strong>{formatDateVn(filters.date)}</strong> (phạm vi{" "}
              {formatDateVn(DATASET_META.testMinDate)} – {formatDateVn(DATASET_META.testMaxDate)})
            </p>
          )} */}
        </div>

        <div className="aq-field">
          <label className="aq-field__label" htmlFor="fc-hour">
            Mốc giờ (UTC)
          </label>
          <select
            id="fc-hour"
            className="aq-control tabular-nums"
            value={String(filters.hourUtc)}
            onChange={(e) => onChange({ hourUtc: Number(e.target.value) })}
            disabled={loading}
          >
            {UTC_HOURS.map((h) => (
              <option key={h} value={h}>
                {String(h).padStart(2, "0")}:00 UTC
              </option>
            ))}
          </select>
          {errors.hourUtc ? <p className="aq-field__hint fc-field-error">{errors.hourUtc}</p> : null}
        </div>

        <button type="submit" className="aq-btn aq-btn--primary" disabled={loading}>
          <IconSpark size={16} />
          <span>{loading ? "Đang dự báo…" : "Xem dự báo t+24h"}</span>
        </button>
      </div>
    </form>
  );
}
