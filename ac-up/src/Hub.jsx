import AppMark, { appBrands } from "./components/AppMark.jsx";
import { Link } from "react-router-dom";
import { GLASS } from "./lib/theme";
import { useAuth } from "./lib/AuthContext.jsx";
import { PROPRIETARIO_ID } from "./lib/ownership.js";

// Card di lancio per ogni app dell'hub.
function AppCard({ to, title, subtitle, app }) {
  const inverted = app === "sapora" || app === "pepe";
  const cardInk = app === "pepe" ? appBrands.pepe.action : "#000";
  return (
    <Link
      to={to}
      style={inverted ? { background: appBrands[app].color, color: cardInk } : undefined}
      className={`${GLASS} group relative flex flex-col justify-between p-4 rounded-3xl transition-transform duration-200 hover:-translate-y-1 active:scale-[0.98]`}
    >
      <div className="flex items-start justify-between">
        <AppMark app={app} size={64} inverted={inverted} />
        <span className="flex items-center gap-1 text-xs font-mono uppercase tracking-wider opacity-80 group-hover:opacity-100 transition-opacity">
          Apri
          <span className="text-lg font-bold">→</span>
        </span>
      </div>
      <div className="mt-4">
        <h2 className="text-2xl font-semibold">{title}</h2>
        <p className={app === "pepe" ? "text-sm font-semibold mt-1" : "text-sm opacity-70 mt-1"}>{subtitle}</p>
      </div>
    </Link>
  );
}

export default function Hub() {
  const { session } = useAuth();
  // Finché non sappiamo chi è (sessione non ancora caricata), mostriamo tutto:
  // le rotte protette controllano comunque l'accesso reale una volta dentro.
  const isProprietario = session === undefined || session === null || session?.user?.id === PROPRIETARIO_ID;

  return (
    <div className="bg-gradient-to-b from-[#14b8a6] via-[#f2f2f0] to-[#f2b705] min-h-screen flex flex-col items-center px-5 py-3">
      <header className="text-center mb-2">
        <img
          src="/icons/ac-hub-full-logo-transparent.png"
          alt="AC Hub"
          className="w-20 mx-auto"
        />
      </header>

      <div className="w-full max-w-md flex flex-col gap-4">
        {isProprietario && (
          <AppCard
            to="/ac-home"
            title="AC Home"
            subtitle="Spese casa, auto e scooter"
            app="home"
          />
        )}
        <AppCard
          to="/ac-pepe"
          title="AcPepe"
          subtitle="Salute e terapie di Pepe"
          app="pepe"
        />
        {/* Soldi in coppia: visibile a entrambe (Anna e Vanna) */}
        <AppCard
          to="/ac-home/coppia"
          title="Soldi in coppia"
          subtitle="Conto comune, quote e bilancio del mese"
          app="coppia"
        />
        {isProprietario && (
          <AppCard
            to="/ac-up"
            title="AC Sapora"
            subtitle="Nutrizione e piano pasti"
            app="sapora"
          />
        )}
      </div>
    </div>
  );
}
