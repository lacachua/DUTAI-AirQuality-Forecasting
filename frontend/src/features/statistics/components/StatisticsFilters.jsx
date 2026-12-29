import { LOCATIONS_META, SPLIT_OPTIONS, VARIABLES_META } from "../../../shared/constants.js";
import { IconRefresh } from "../../../components/ui/Icons.jsx";

export function StatisticsFilters({ filters, isDefault, onChange, onReset }) {
  return (
    <section className="aq-card aq-filter-card" aria-label="Bộ lọc thống kê">
      <div className="aq-filter-grid st-filter-grid">
        <div className="aq-field">
          <label className="aq-field__label" htmlFor="st-location">
            Phạm vi địa điểm
          </label>
          <select
            id="st-location"
            className="aq-control"
            value={filters.locationId}
            onChange={(e) => onChange({ locationId: e.target.value })}
          >
            <option value="ALL">Tất cả 5 thành phố</option>
            {LOCATIONS_META.map((loc) => (
              <option key={loc.id} value={loc.id}>
                {loc.id} — {loc.name} ({loc.country})
              </option>
            ))}
          </select>
        </div>

        <div className="aq-field">
          <label className="aq-field__label" htmlFor="st-split">
            Giai đoạn dữ liệu
          </label>
          <select
            id="st-split"
            className="aq-control"
            value={filters.split}
            onChange={(e) => onChange({ split: e.target.value })}
          >
            {SPLIT_OPTIONS.map((opt) => (
              <option key={opt.id} value={opt.id}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        <div className="aq-field">
          <label className="aq-field__label" htmlFor="st-variable">
            Chỉ số khảo sát
          </label>
          <select
            id="st-variable"
            className="aq-control"
            value={filters.variable}
            onChange={(e) => onChange({ variable: e.target.value })}
          >
            <optgroup label="Chất lượng không khí">
              {VARIABLES_META.filter((v) => v.group === "pollutant").map((v) => (
                <option key={v.key} value={v.key}>
                  {v.label} ({v.unit})
                </option>
              ))}
            </optgroup>
            <optgroup label="Khí tượng (ERA5)">
              {VARIABLES_META.filter((v) => v.group === "weather").map((v) => (
                <option key={v.key} value={v.key}>
                  {v.label} ({v.unit})
                </option>
              ))}
            </optgroup>
          </select>
        </div>

        <button
          type="button"
          className="aq-btn aq-btn--ghost"
          onClick={onReset}
          disabled={isDefault}
        >
          <IconRefresh size={15} />
          <span>Mặc định</span>
        </button>
      </div>
    </section>
  );
}
