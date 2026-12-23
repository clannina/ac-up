// La settimana di pianificazione: sempre la prossima settimana completa
// (lun-dom), condivisa tra Menu (dove si genera/salva) e Spesa (dove se
// ne leggono gli ingredienti), così puntano sempre alla stessa settimana.
export function nextWeekDates(weekOffset = 0) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const offsetToMonday = (1 - today.getDay() + 7) % 7;
  const monday = new Date(today);
  monday.setDate(monday.getDate() + offsetToMonday + weekOffset * 7);
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(monday);
    d.setDate(d.getDate() + i);
    return d;
  });
}

export function toISODate(d) {
  return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;
}

export function formatShortDate(d) {
  return d.toLocaleDateString("it-IT", { day: "numeric", month: "short" });
}

export function readWeekOffset() { try { const n = Number(sessionStorage.getItem("sapora.weekOffset")); return Number.isInteger(n) && Math.abs(n) <= 52 ? n : 0; } catch { return 0; } }
export function rememberWeekOffset(n) { try { sessionStorage.setItem("sapora.weekOffset", String(n)); } catch {} }
