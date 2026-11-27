import { useEffect, useState } from "react";
import AcPepeHeader from "../../components/AcPepeHeader.jsx";
import { supabase } from "../../supabaseClient.js";
import { GLASS } from "../../lib/theme";

const endpoint = "https://www.annacurro.it/ac-hub-api/ac-pepe-preview.php";
const sections = [
  ["ac_pepe_referti", "Referti", [["data", "Data"], ["titolo", "Titolo"], ["tipo", "Tipo"], ["note", "Note"]]],
  ["ac_pepe_terapie", "Terapie", [["nome", "Nome"], ["dose", "Dose"], ["orari_dosi", "Orari e dosi"], ["attiva", "Attiva"], ["frequenza", "Frequenza"], ["note", "Note"]]],
  ["ac_pepe_respiri", "Respiri", [["data", "Data"], ["bpm", "Respiri/min"], ["durata_secondi", "Durata (s)"], ["nota", "Note"]]],
  ["ac_pepe_peso", "Peso", [["data", "Data"], ["peso_kg", "Peso (kg)"], ["nota", "Note"]]],
  ["ac_pepe_addome", "Addome", [["data", "Data"], ["circonferenza_cm", "Circonferenza (cm)"], ["liquido_ml", "Liquido (ml)"], ["nota", "Note"]]],
  ["ac_pepe_scadenze", "Scadenze", [["data_scadenza", "Data"], ["titolo", "Titolo"], ["ricorrenza", "Ricorrenza"], ["ora_notifica", "Ora"], ["note", "Note"]]],
  ["ac_pepe_somministrazioni", "Somministrazioni", [["data", "Data"], ["terapia_id", "Terapia"], ["orario", "Ora"], ["fatto", "Completata"]]],
];
const pageSize = 25;

async function request(operation, fields = {}, signal) {
  const { data, error } = await supabase.auth.getSession();
  if (error || !data.session?.access_token) throw new Error("Accedi per consultare l’anteprima.");
  const response = await fetch(endpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${data.session.access_token}`,
    },
    body: JSON.stringify({ operation, ...fields }),
    cache: "no-store",
    credentials: "omit",
    redirect: "error",
    signal,
  });
  if (response.status === 401 || response.status === 403) {
    throw new Error("Il tuo account non è autorizzato a consultare questa anteprima.");
  }
  if (!response.ok) throw new Error("La copia Aruba non è disponibile al momento.");
  return response;
}

function display(value) {
  if (value === null || value === undefined || value === "") return "—";
  if (typeof value === "boolean") return value ? "Sì" : "No";
  if (Array.isArray(value)) {
    return value.map((item) => typeof item === "object"
      ? [item.orario, item.dose].filter(Boolean).join(" ")
      : item).join(", ") || "—";
  }
  return String(value);
}

export default function AcPepeArubaPreview() {
  const [catalog, setCatalog] = useState(null);
  const [error, setError] = useState("");
  const [section, setSection] = useState(0);
  const [page, setPage] = useState(0);
  const [downloading, setDownloading] = useState(false);
  const [fileError, setFileError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    request("catalog", {}, controller.signal)
      .then((response) => response.json())
      .then((result) => {
        if (!sections.every(([key]) => Array.isArray(result.catalog?.[key]))) {
          throw new Error("La risposta della copia Aruba è incompleta.");
        }
        setCatalog(result.catalog);
      })
      .catch((problem) => {
        if (!controller.signal.aborted) setError(problem.message);
      });
    return () => controller.abort();
  }, []);

  const [dataset, label, columns] = sections[section];
  const rows = [...(catalog?.[dataset] ?? [])];
  rows.sort((a, b) => String(b.data ?? b.data_scadenza ?? "").localeCompare(String(a.data ?? a.data_scadenza ?? "")));
  const withDocuments = dataset === "ac_pepe_referti" || dataset === "ac_pepe_terapie";
  const therapies = new Map((catalog?.ac_pepe_terapie ?? []).map((therapy) => [therapy.id, therapy.nome]));

  async function download(row) {
    setDownloading(true);
    setFileError("");
    try {
      const response = await request("attachment", { dataset, id: row.id });
      const url = URL.createObjectURL(await response.blob());
      const link = document.createElement("a");
      link.href = url;
      link.download = "ac-pepe.jpg";
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (problem) {
      setFileError(problem.message);
    } finally {
      setDownloading(false);
    }
  }

  return (
    <div className="min-h-screen text-white" style={{ background: "linear-gradient(180deg,#EE6C04,#AB003E)" }}>
      <AcPepeHeader />
      <main className="max-w-5xl mx-auto px-4 py-6">
        <h1 className="text-2xl font-semibold">Anteprima Aruba</h1>
        <p className="my-3">Copia del 27 novembre 2026. Consultazione in sola lettura.</p>
        {error && <p role="alert">{error}</p>}
        {!catalog && !error && <p role="status">Caricamento della copia Aruba…</p>}
        {catalog && (
          <>
            <nav aria-label="Sezioni della copia" className="flex flex-wrap gap-2 my-5">
              {sections.map(([key, title], index) => (
                <button type="button" key={key} aria-pressed={section === index}
                  className={`${GLASS} rounded-xl py-2 px-3 ${section === index ? "ring-2 ring-white" : ""}`}
                  onClick={() => { setSection(index); setPage(0); setFileError(""); }}>
                  {title} ({catalog[key].length})
                </button>
              ))}
            </nav>
            <h2 className="font-semibold my-3">{label}</h2>
            {fileError && <p role="alert">{fileError}</p>}
            {rows.length ? (
              <div className={`${GLASS} rounded-xl overflow-x-auto`}>
                <table className="text-sm w-full text-left">
                  <thead>
                    <tr>
                      {columns.map(([key, title]) => <th className="p-3" scope="col" key={key}>{title}</th>)}
                      {withDocuments && <th className="p-3" scope="col">Documento</th>}
                    </tr>
                  </thead>
                  <tbody>
                    {rows.slice(page * pageSize, (page + 1) * pageSize).map((row) => (
                      <tr className="border-t border-white/20" key={row.id}>
                        {columns.map(([key]) => (
                          <td className="p-3" key={key}>{display(key === "terapia_id" ? therapies.get(row[key]) : row[key])}</td>
                        ))}
                        {withDocuments && (
                          <td className="p-3">
                            {row.attachment && <button className="underline" type="button" disabled={downloading} onClick={() => download(row)}>Scarica</button>}
                            {row.external_url && <a className="underline" href={row.external_url} target="_blank" rel="noreferrer">Apri link</a>}
                            {!row.attachment && !row.external_url && "—"}
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : <p>Nessun record nella copia.</p>}
            {rows.length > pageSize && (
              <div className="flex items-center gap-4 my-4">
                <button type="button" className="underline disabled:opacity-50" disabled={page === 0} onClick={() => setPage(page - 1)}>Indietro</button>
                <span>{page + 1} / {Math.ceil(rows.length / pageSize)}</span>
                <button type="button" className="underline disabled:opacity-50" disabled={(page + 1) * pageSize >= rows.length} onClick={() => setPage(page + 1)}>Avanti</button>
              </div>
            )}
          </>
        )}
      </main>
    </div>
  );
}
