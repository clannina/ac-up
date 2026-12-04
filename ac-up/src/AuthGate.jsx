import { useEffect } from "react";
import { Outlet, useLocation, Navigate } from "react-router-dom";
import { appBrands } from "./components/AppMark.jsx";
import NavBar from "./components/NavBar.jsx";
import AcHomeNavBar from "./components/AcHomeNavBar.jsx";
import AcPepeNavBar from "./components/AcPepeNavBar.jsx";
import Login from "./pages/Login.jsx";
import { useAuth } from "./lib/AuthContext.jsx";
import { T } from "./lib/theme";
import { PROPRIETARIO_ID } from "./lib/ownership.js";
// Gate condiviso: stessa sessione/login per AC Sapora, AC Home e AcPepe.
export default function AuthGate() {
  const { session, authError } = useAuth();
  const location = useLocation();
  const isAcUp = location.pathname === "/ac-up" || ["/menu", "/ricette", "/spesa", "/salute", "/profilo"].includes(location.pathname);
  const isAcHome = location.pathname.startsWith("/ac-home");
  const isAcPepe = location.pathname.startsWith("/ac-pepe");
  // "Soldi in coppia" è l'unica pagina di AC Home condivisa con Vanna.
  const isCoppia = location.pathname.startsWith("/ac-home/coppia");
  useEffect(() => {
    if (!isAcUp) return;

    const manifest = document.querySelector('link[rel="manifest"]');
    const appleIcon = document.querySelector('link[rel="apple-touch-icon"]');
    const appleTitle = document.querySelector('meta[name="apple-mobile-web-app-title"]');
    document.title = "AC Sapora";
    manifest?.setAttribute("href", "/sapora.webmanifest");
    appleIcon?.setAttribute("href", "/icons/ac-up-apple-touch-icon.png");
    appleTitle?.setAttribute("content", "AC Sapora");

    return () => {
      document.title = "AC Hub";
      manifest?.setAttribute("href", "/manifest.json");
      appleIcon?.setAttribute("href", "/icons/ac-hub-apple-touch-icon.png");
      appleTitle?.setAttribute("content", "AC Hub");
    };
  }, [isAcUp]);

  if (session === undefined && !authError) {
    return (
      <div className="min-h-screen flex items-center justify-center" style={{ background: T.paper, color: T.stone }}>
        Caricamento...
      </div>
    );
  }
  if (!session) {
    return <Login />;
  }
  // AC Sapora e AC Home restano riservati al proprietario: chiunque altro
  // (es. una persona con cui condividi solo AcPepe) viene rimandato lì.
  // Eccezione: la pagina "Soldi in coppia", aperta anche a Vanna (senza la barra di AC Home).
  const isProprietario = session.user?.id === PROPRIETARIO_ID;
  if ((isAcUp || (isAcHome && !isCoppia)) && !isProprietario) {
    return <Navigate to="/ac-pepe" replace />;
  }
  const app = isAcUp ? "sapora" : isCoppia ? "coppia" : isAcHome ? "home" : "pepe";
  const { color, action, gradient, backdrop } = appBrands[app];
  return (
    <div className={`min-h-screen ${isAcUp ? "pb-20" : ""}`} style={{
      "--app-primary": action,
      "--app-accent": gradient ?? color,
      "--app-background": backdrop ?? `linear-gradient(145deg, color-mix(in srgb, ${action} 85%, ${color}), color-mix(in srgb, ${action} 70%, #171022))`,
      background: "var(--app-background)",
    }}>
      <Outlet />
      {isAcUp && <NavBar />}
      {isAcHome && isProprietario && <AcHomeNavBar />}
      {isAcPepe && <AcPepeNavBar />}
    </div>
  );
}
