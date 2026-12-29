import { useCallback, useEffect, useState } from "react";
import { AppLayout } from "./components/layout/AppLayout.jsx";
import Forecast from "./pages/Forecast.jsx";
import Statistics from "./pages/Statistics.jsx";

function parseHashTab() {
  if (typeof window === "undefined") return "forecast";
  const hash = window.location.hash.replace(/^#\/?/, "").toLowerCase();
  if (hash === "statistics" || hash === "thong-ke") return "statistics";
  return "forecast";
}

export default function App() {
  const [activeTab, setActiveTab] = useState(parseHashTab);

  useEffect(() => {
    const onHashChange = () => setActiveTab(parseHashTab());
    window.addEventListener("hashchange", onHashChange);
    return () => window.removeEventListener("hashchange", onHashChange);
  }, []);

  const handleTabChange = useCallback((nextTab) => {
    const normalized = nextTab === "statistics" ? "statistics" : "forecast";
    setActiveTab(normalized);
    if (typeof window !== "undefined") {
      const nextHash = `#${normalized}`;
      if (window.location.hash !== nextHash) {
        window.history.replaceState(null, "", nextHash);
      }
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }, []);

  return (
    <AppLayout activeTab={activeTab} onTabChange={handleTabChange}>
      {activeTab === "statistics" ? <Statistics /> : <Forecast />}
    </AppLayout>
  );
}
