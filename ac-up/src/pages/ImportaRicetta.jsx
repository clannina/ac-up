import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { ArrowLeft, Link2, Save, Trash2, ExternalLink, Pencil } from "lucide-react";
import { Page, SectionTitle, PrimaryButton, GlassCard } from "../components/ui";
import { useAuth } from "../lib/AuthContext";

const EMPTY = { id: "", title: "", source: "", caption: "", ingredients: "", steps: "", collection: "" };

function cleanLink(value) {
  try {
    const url = new URL(value.trim());
    return url.protocol === "https:" && !url.username && !url.password ? url.href : "";
  } catch { return ""; }
}

function readShare(hash) {
  const values = new URLSearchParams(hash.replace(/^#/, ""));
  const caption = (values.get("text") || "").slice(0, 8000);
  const links = caption.match(/https:\/\/[^\s]+/g) || [];
  const source = cleanLink(values.get("url") || "") || links.map(cleanLink).find(Boolean) || "";
  return { ...EMPTY, title: (values.get("title") || "").slice(0, 200), source, caption };
}

const inputClass = "w-full bg-white rounded-xl p-3 text-slate-800 outline-none focus:ring-2 focus:ring-teal-500";
const labelClass = "text-white font-semibold text-sm block mb-1";

export default function ImportaRicetta() {
  const { session } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const storageKey = "sapora.importDrafts." + session.user.id;
  const [form,setForm] = useState(()=>readShare(location.hash));
  const [entries,setEntries] = useState([]);
  const [status,setStatus] = useState("");
  useEffect(()=>{
    try {
      const data = JSON.parse(localStorage.getItem(storageKey) || "[]");
      setEntries(Array.isArray(data) ? data : []);
    } catch { setStatus("Archivio locale non leggibile."); }
  },[storageKey]);
  useEffect(()=>{
    if (!location.hash) return;
    if (new URLSearchParams(location.hash.slice(1)).has("errore")) setStatus("Condivisione non ricevuta. Incolla il link manualmente.");
    else { setForm(readShare(location.hash)); setStatus("Condivisione ricevuta. Controlla e completa la ricetta."); }
    navigate({pathname:location.pathname},{replace:true});
  },[location.hash,location.pathname,navigate]);
  const change = (key,value)=>setForm(prev=>({...prev,[key]:value}));
  const persist = (next)=>{
    try { localStorage.setItem(storageKey,JSON.stringify(next)); setEntries(next); return true; }
    catch { setStatus("Memoria locale non disponibile. Nessun dato salvato."); return false; }
  };
  const submit=(e)=>{
    e.preventDefault();
    const source=cleanLink(form.source);
    if(form.source.trim() && !source) {setStatus("Inserisci un link HTTPS valido.");return;}
    if(!form.title.trim() && !source && !form.caption.trim()){setStatus("Inserisci un titolo, un link o del testo.");return;}
    const entry={...form, title:form.title.trim() || "Ricetta da completare", source, id:form.id || crypto.randomUUID()};
    const next=[entry,...entries.filter(item=>item.id!==entry.id)];
    if(persist(next)){setForm({...EMPTY});setStatus("Bozza salvata sul dispositivo.");}
  };
  const remove=(id)=>{
    if(!window.confirm("Eliminare questa bozza?"))return;
    if(persist(entries.filter(e=>e.id!==id))){if(form.id===id)setForm({...EMPTY});setStatus("Bozza eliminata.");}
  };
  return <Page maxWidth="max-w-3xl">
    <Link to="/ricette" className="inline-flex items-center gap-2 text-white/90 mb-6"><ArrowLeft size={18}/> Ricettario</Link>
    <SectionTitle className="text-3xl">Acquisisci ricetta</SectionTitle>
    <p className="text-white/85 my-3">Condividi un link dal telefono oppure incolla qui il collegamento e il testo della ricetta.</p>
    <GlassCard className="mb-6">
      <div className="flex items-center gap-2 mb-4 text-white"><Link2 size={20}/><h3 className="font-bold text-lg">Bozza personale</h3></div>
      <form className="space-y-4" onSubmit={submit}>
        <label className="block"><span className={labelClass}>Fonte originale</span><input type="url" maxLength={2000} className={inputClass} value={form.source} placeholder="https://…" onChange={e=>change("source",e.target.value)}/></label>
        <label className="block"><span className={labelClass}>Titolo</span><input maxLength={200} className={inputClass} value={form.title} onChange={e=>change("title",e.target.value)} placeholder="Nome della ricetta"/></label>
        <label className="block"><span className={labelClass}>Raccolta</span><input maxLength={120} className={inputClass} value={form.collection} onChange={e=>change("collection",e.target.value)} placeholder="Es. Primi, dolci, da provare"/></label>
        <label className="block"><span className={labelClass}>Testo ricevuto o copiato</span><textarea rows={4} maxLength={8000} className={inputClass} value={form.caption} onChange={e=>change("caption",e.target.value)}/></label>
        <label className="block"><span className={labelClass}>Ingredienti</span><textarea rows={4} maxLength={8000} className={inputClass} value={form.ingredients} onChange={e=>change("ingredients",e.target.value)} placeholder="Una voce per riga"/></label>
        <label className="block"><span className={labelClass}>Procedimento</span><textarea rows={4} maxLength={12000} className={inputClass} value={form.steps} onChange={e=>change("steps",e.target.value)} placeholder="Un passaggio per riga"/></label>
        <PrimaryButton type="submit" className="w-full flex items-center justify-center gap-2"><Save size={18}/> {form.id?"Aggiorna bozza":"Salva bozza"}</PrimaryButton>
        {form.id && <button type="button" className="text-white underline" onClick={()=>setForm({...EMPTY})}>Annulla modifica</button>}
      </form>
      {status && <p role="status" className="mt-4 text-white text-sm">{status}</p>}
      <p className="mt-4 text-white/75 text-xs">In questa versione la fonte e il testo vengono ricevuti senza analizzare automaticamente il post. Le bozze sono locali e non sono ancora collegate al planner o sincronizzate in cloud.</p>
    </GlassCard>
    <SectionTitle className="mb-3">Bozze salvate ({entries.length})</SectionTitle>
    <div className="space-y-3">{entries.map(entry=><GlassCard key={entry.id} className="text-white">
      <h3 className="font-bold text-lg break-words">{entry.title}</h3>
      {entry.collection && <p className="text-white/75 text-xs">{entry.collection}</p>}
      <div className="flex flex-wrap gap-3 mt-4">
        <button className="flex gap-2 items-center bg-white/15 rounded-lg p-2" onClick={()=>{setForm({...EMPTY,...entry});window.scrollTo({top:0,behavior:"smooth"});}}><Pencil size={16}/> Modifica</button>
        {cleanLink(entry.source || "") && <a className="flex gap-2 items-center bg-white/15 rounded-lg p-2" href={cleanLink(entry.source)} target="_blank" rel="noopener noreferrer"><ExternalLink size={16}/> Fonte</a>}
        <button className="flex gap-2 items-center bg-white/15 rounded-lg p-2" onClick={()=>remove(entry.id)}><Trash2 size={16}/> Elimina</button>
      </div>
    </GlassCard>)}</div>
  </Page>;
}
