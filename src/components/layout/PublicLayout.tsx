import { Outlet, useLocation } from "react-router-dom";
import Navbar from "./Navbar";
import Footer from "./Footer";
import PageRouteAndGlobalVideos from "./PageRouteAndGlobalVideos";
import { useEffect } from "react";
import { AnalyticsConsentProvider } from "@/contexts/AnalyticsConsentContext";
import AnalyticsProvider from "@/components/analytics/AnalyticsProvider";
import CookieConsentBanner from "@/components/analytics/CookieConsentBanner";
import QuickScrollNavigator from "@/components/common/QuickScrollNavigator";

export default function PublicLayout() {
  const location = useLocation();

  useEffect(() => {
    if (location.hash) {
      const targetId = location.hash.replace(/^#/, "");
      const timer = window.setTimeout(() => {
        const el =
          document.getElementById(targetId) ||
          document.querySelector(`[data-analytics-section="${targetId}"]`);
        if (el) {
          el.scrollIntoView({ behavior: "smooth", block: "start" });
        }
      }, 180);
      return () => window.clearTimeout(timer);
    }
    window.scrollTo({ top: 0, left: 0, behavior: "instant" as ScrollBehavior });
  }, [location.pathname, location.hash]);

  return (
    <AnalyticsConsentProvider>
      <AnalyticsProvider>
        <div className="min-h-screen flex flex-col">
          <Navbar />
          <main className="flex-1 w-full max-w-full overflow-x-hidden pt-[calc(4rem+env(safe-area-inset-top,0px))]">
            <Outlet />
            <PageRouteAndGlobalVideos />
          </main>
          <Footer />
        </div>
      </AnalyticsProvider>
      <QuickScrollNavigator />
      <CookieConsentBanner />
    </AnalyticsConsentProvider>
  );
}
