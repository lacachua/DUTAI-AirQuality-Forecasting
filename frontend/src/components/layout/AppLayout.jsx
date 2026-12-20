import "./AppLayout.css";

const NAV_ITEMS = [
  { id: "forecast", label: "Dự báo" },
  { id: "statistics", label: "Thống kê" },
];

function BrandMark() {
  return (
    <span className="app-brand-mark" aria-hidden="true">
      <svg
        width="18"
        height="18"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M3.5 9.5h11a2.75 2.75 0 1 0-2.6-3.6" />
        <path d="M3.5 14h14a2.5 2.5 0 1 1-2.4 3.2" />
        <path d="M3.5 18.5h6.5" />
      </svg>
    </span>
  );
}

export default function AppLayout({ activePage, onNavigate, children }) {
  return (
    <div className="app-shell">
      <header className="app-header">
        <div className="app-header-inner">
          <div className="app-brand">
            <BrandMark />
            <span className="app-brand-name">
              Air<span className="app-brand-accent">Quality</span>
            </span>
          </div>

          <nav className="app-nav" aria-label="Điều hướng chính">
            {NAV_ITEMS.map((item) => {
              const isActive = activePage === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  className={`app-nav-link${isActive ? " is-active" : ""}`}
                  aria-current={isActive ? "page" : undefined}
                  onClick={() => onNavigate(item.id)}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>
        </div>
      </header>

      <main className="app-main">{children}</main>

      <footer className="app-footer">
        <div className="app-footer-inner">
          <div className="app-footer-brand">
            <span className="app-footer-name">
              Air<span className="app-brand-accent">Quality</span>
            </span>
            <span className="app-footer-sep" aria-hidden="true">·</span>
            <span>Dự báo chất lượng không khí</span>
          </div>
          <span className="app-footer-copy">© 2026 AirQuality</span>
        </div>
      </footer>
    </div>
  );
}
