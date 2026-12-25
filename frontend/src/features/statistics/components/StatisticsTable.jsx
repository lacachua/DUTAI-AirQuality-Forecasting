import { useMemo, useState } from "react";
import { LOCATION_BY_ID } from "../../../shared/constants.js";
import { formatInteger, formatNumber } from "../../../shared/formatters.js";
import { IconChevronDown } from "../../../components/ui/Icons.jsx";
import { sortCityRows } from "../statisticsUtils.js";

const COLUMNS = [
  { key: "name", label: "Thành phố", numeric: false },
  { key: "count", label: "Số dòng", numeric: true, integer: true },
  { key: "min", label: "Min", numeric: true },
  { key: "median", label: "Median", numeric: true },
  { key: "mean", label: "Mean", numeric: true },
  { key: "max", label: "Max", numeric: true },
  { key: "std", label: "Std", numeric: true },
];

export function StatisticsTable({ data }) {
  const [open, setOpen] = useState(true);
  const [sortKey, setSortKey] = useState("mean");
  const [sortDir, setSortDir] = useState("desc");

  const { by_city: byCity, scope } = data;
  const decimals = scope.decimals ?? 2;

  const sortedRows = useMemo(
    () => sortCityRows(byCity, sortKey, sortDir),
    [byCity, sortKey, sortDir]
  );

  const handleSort = (key) => {
    if (sortKey === key) {
      setSortDir((prev) => (prev === "desc" ? "asc" : "desc"));
    } else {
      setSortKey(key);
      setSortDir(key === "name" ? "asc" : "desc");
    }
  };

  return (
    <section className="aq-section-card" aria-label="Bảng thống kê chi tiết theo thành phố">
      <div className="aq-section-head">
        <div>
          <h2 className="aq-section-title">
            Bảng thống kê chi tiết ({scope.short_label} · {scope.unit})
          </h2>
          <p className="aq-section-subtitle">
            Nhấn tiêu đề cột để sắp xếp tăng/giảm.
          </p>
        </div>

        <button
          type="button"
          className="aq-btn aq-btn--ghost aq-btn--sm"
          aria-expanded={open}
          onClick={() => setOpen((prev) => !prev)}
        >
          <span>{open ? "Ẩn bảng chi tiết" : "Xem bảng chi tiết"}</span>
          <IconChevronDown size={15} className={`st-toggle-icon ${open ? "is-open" : ""}`} />
        </button>
      </div>

      {open ? (
        <div className="aq-table-wrap">
          <table className="aq-table">
            <thead>
              <tr>
                {COLUMNS.map((col) => {
                  const isSorted = sortKey === col.key;
                  const ariaSort = isSorted
                    ? sortDir === "asc"
                      ? "ascending"
                      : "descending"
                    : "none";
                  return (
                    <th key={col.key} className={col.numeric ? "aq-num" : ""} aria-sort={ariaSort}>
                      <button
                        type="button"
                        className="aq-sort-btn"
                        onClick={() => handleSort(col.key)}
                      >
                        <span>{col.label}</span>
                        <span className="st-sort-indicator" aria-hidden="true">
                          {isSorted ? (sortDir === "asc" ? "▲" : "▼") : "↕"}
                        </span>
                      </button>
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody>
              {sortedRows.map((row) => {
                const isSelected = scope.location_id === row.location_id;
                const cityColor = LOCATION_BY_ID[row.location_id]?.color || "#0284c7";
                return (
                  <tr key={row.location_id} className={isSelected ? "is-highlighted" : ""}>
                    <td>
                      <span className="st-city-dot" style={{ backgroundColor: cityColor }} />
                      <strong>{row.name}</strong> ({row.location_id})
                    </td>
                    <td className="aq-num">{formatInteger(row.count)}</td>
                    <td className="aq-num">{formatNumber(row.min, decimals)}</td>
                    <td className="aq-num">{formatNumber(row.median, decimals)}</td>
                    <td className="aq-num">
                      <strong>{formatNumber(row.mean, decimals)}</strong>
                    </td>
                    <td className="aq-num">{formatNumber(row.max, decimals)}</td>
                    <td className="aq-num">{formatNumber(row.std, decimals)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : null}
    </section>
  );
}
