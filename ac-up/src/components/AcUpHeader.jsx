import AppMark from "./AppMark.jsx";
import { Link } from "react-router-dom";
import { Home as HomeIcon, User } from "lucide-react";

// Header condiviso per tutte le pagine di AC Sapora:
// pittogramma + "AC Sapora" a sinistra, a destra: icona AC Home, icona AcPepe, Home, Profilo.
export default function AcUpHeader() {
  return (
    <div className="sapora-header flex items-center justify-between mb-4">
      <div className="flex items-center gap-2">
        <AppMark app="sapora" size={32} />
        <h1 className="font-display text-2xl" style={{ color: "#fff" }}>AC Sapora</h1>
      </div>

      <div className="flex items-center gap-4">
        <Link to="/ac-home" title="Vai a AC Home" aria-label="Vai a AC Home">
          <AppMark app="home" size={28} />
        </Link>
        <Link to="/ac-pepe" title="Vai a AcPepe" aria-label="Vai a AcPepe">
          <AppMark app="pepe" size={28} />
        </Link>
        <Link to="/ac-up" title="Home" className="text-white">
          <HomeIcon size={22} />
        </Link>
        <Link to="/profilo" title="Profilo" className="text-white">
          <User size={22} />
        </Link>
      </div>
    </div>
  );
}
