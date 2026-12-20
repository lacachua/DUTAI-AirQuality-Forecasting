import { useState } from "react";

import AppLayout from "./components/layout/AppLayout.jsx";
import Forecast from "./pages/Forecast.jsx";
import "./styles.css";

function StatisticsPlaceholder() {
  return (
    <section className="app-placeholder-card" aria-label="Trang thống kê">
      <p className="app-placeholder-eyebrow">Thống kê dữ liệu</p>
      <h2 className="app-placeholder-title">Thống kê &amp; Phân tích chất lượng không khí</h2>
      <p className="app-placeholder-text">
        Nội dung thống kê lịch sử và phân tích các yếu tố ảnh hưởng đang được
        hoàn thiện và sẽ được cập nhật tại mục này.
      </p>
    </section>
  );
}

export default function App() {
  const [activePage, setActivePage] = useState("forecast");

  return (
    <AppLayout activePage={activePage} onNavigate={setActivePage}>
      {activePage === "forecast" ? <Forecast /> : <StatisticsPlaceholder />}
    </AppLayout>
  );
}
