import AppMark from "./AppMark.jsx";
import { Link } from "react-router-dom";
import { Home as HomeIcon, User } from "lucide-react";

// Header condiviso per tutte le pagine di AC Home:
// pittogramma + "AC Home" a sinistra, scorciatoie (AC Sapora, AcPepe, Home, Profilo) a destra.
export default function AcHomeHeader({ app = "home", title = "AC Home" } = {}) {
  return (
    <div className="flex items-center justify-between mb-4">
      <div className="flex items-center gap-2">
        <AppMark app={app} />
        <h1 className="font-display text-2xl" style={{ color: "#fff" }}>{title}</h1>
      </div>

      <div className="flex items-center gap-4">
        <Link to="/ac-up" title="Vai a AC Sapora" aria-label="Vai a AC Sapora">
          <AppMark app="sapora" size={28} />
        </Link>
        <Link to="/ac-pepe" title="Vai a AcPepe" aria-label="Vai a AcPepe">
          <AppMark app="pepe" size={28} />
        </Link>
        <Link to="/ac-home" title="Home" className="text-white">
          <HomeIcon size={22} />
        </Link>
        <Link to="/ac-home/profilo" title="Profilo" className="text-white">
          <User size={22} />
        </Link>
      </div>
    </div>
  );
}
