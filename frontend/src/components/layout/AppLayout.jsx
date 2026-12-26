import { IconChartBar, IconWind } from "../ui/Icons.jsx";
import { DATASET_META, USE_MOCK } from "../../shared/constants.js";
import "./AppLayout.css";

const NAV_ITEMS = [
  { id: "forecast", label: "Dự báo", icon: IconWind },
  { id: "statistics", label: "Thống kê", icon: IconChartBar },
];

export function AppLayout({ activeTab, onTabChange, children }) {
  return (
    <div className="app-shell">
      <header className="app-header">
        <div className="app-header__inner">
          <a
            href="#forecast"
            className="app-brand"
            onClick={(e) => {
              e.preventDefault();
              onTabChange("forecast");
            }}
          >
            <span className="app-brand__mark">
              <IconWind size={18} />
            </span>
            <span className="app-brand__text">
              <span className="app-brand__name">AeroSense AI</span>
              <span className="app-brand__sub">DUT AI 3 · PM2.5 Forecasting</span>
            </span>
          </a>

          <nav className="app-nav" role="tablist" aria-label="Điều hướng chính">
            {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
              const isActive = activeTab === id;
              return (
                <button
                  key={id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  className={`app-nav__tab ${isActive ? "is-active" : ""}`}
                  onClick={() => onTabChange(id)}
                >
                  <Icon size={15} />
                  <span>{label}</span>
                </button>
              );
            })}
          </nav>
        </div>
      </header>

      <main className="app-main">{children}</main>

      <footer className="app-footer">
        <div className="app-footer__inner">
          <div className="app-footer__sources">
            <span>Nguồn dữ liệu:</span>
            {DATASET_META.providers.map((provider) => (
              <span key={provider} className="app-footer__tag">
                {provider}
              </span>
            ))}
          </div>
          <span>
            {USE_MOCK ? "Chế độ giao diện mẫu (Mock) · " : ""}
            Dữ liệu mô hình khí quyển lịch sử ({DATASET_META.periodLabel}) — không phải trạm đo thời gian thực.
          </span>
        </div>
      </footer>
    </div>
  );
}
