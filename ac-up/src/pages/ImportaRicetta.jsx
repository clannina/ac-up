import { useEffect, useState, useRef } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { ArrowLeft, Link2, Save, Trash2, ExternalLink, Pencil } from "lucide-react";
import { Page, SectionTitle, PrimaryButton, GlassCard } from "../components/ui";
import { useAuth } from "../lib/AuthContext";
import { supabase } from "../supabaseClient";
import { parseIngredientLines, formatAmount, splitRecipeCaption } from "../lib/personalRecipes";

const EMPTY = { id: "", title: "", source: "", caption: "", ingredients: "", steps: "", collection: "", servings: 1, duration: "", cloudId: null };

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
  const [pending,setPending]=useState(false);
  const request=useRef(null);
  useEffect(()=>()=>request.current?.abort(),[]);
  const [entries,setEntries] = useState([]);
  const [status,setStatus] = useState("");
  const [busy,setBusy] = useState(false);
  useEffect(()=>{
    try {
      const data = JSON.parse(localStorage.getItem(storageKey) || "[]");
      setEntries(Array.isArray(data) ? data : []);
    } catch { setStatus("Archivio locale non leggibile."); }
  },[storageKey]);
  useEffect(()=>{
    if (!location.hash) return;
    if (new URLSearchParams(location.hash.slice(1)).has("errore")) setStatus("Condivisione non ricevuta. Incolla il link manualmente.");
    else {
      const draft=readShare(location.hash);
      const parts=splitRecipeCaption(draft.caption);
      setForm({...draft,...parts});
      if(parts.ingredients||parts.steps)setStatus("Ho separato le sezioni condivise. Controllale prima di salvare.");
      else if(draft.source)void importPost(draft);
      else setStatus("Condivisione ricevuta. Completa la ricetta.");
    }
    navigate({pathname:location.pathname},{replace:true});
  },[location.hash,location.pathname,navigate]);
  useEffect(()=>{
    const id=new URLSearchParams(location.search).get("edit"); if(!id||!/^\d+$/.test(id))return;
    let active=true;setBusy(true);
    (async()=>{try{const {data,error}=await supabase.from("recipes").select("*").eq("id",id).eq("owner_id",session.user.id).single();if(!active)return;if(error){setStatus("Ricetta non disponibile: "+error.message);return;}setForm({...EMPTY,cloudId:data.id,title:data.name,source:data.source_url||"",caption:data.source_caption||"",ingredients:(data.personal_ingredients||[]).map(i=>i.raw||i.name).join("\n"),steps:data.instructions||"",collection:data.collection||"",servings:data.servings||1,duration:data.prep_min??""});}catch{if(active)setStatus("Connessione non disponibile.");}finally{if(active)setBusy(false);}})();return()=>{active=false;};
  },[location.search,session.user.id]);
  const extractCaption=()=>{const parts=splitRecipeCaption(form.caption);if(!parts.ingredients&&!parts.steps){setStatus("Non trovo sezioni Ingredienti o Procedimento nel testo. Inseriscile manualmente.");return;}if((form.ingredients||form.steps)&&!window.confirm("Sostituire le sezioni riconosciute?"))return;setForm(prev=>({...prev,ingredients:parts.ingredients||prev.ingredients,steps:parts.steps||prev.steps}));setStatus("Sezioni riconosciute: controlla quantità e passaggi prima di salvare.");};
  const change = (key,value)=>setForm(prev=>({...prev,[key]:value}));
  async function importPost(draft){
    request.current?.abort();
    const controller=new AbortController();
    request.current=controller;
    setPending(true);
    setStatus("Leggo la descrizione pubblica…");
    try {
      const result=await fetch("/api/import-social",{method:"POST",signal:controller.signal,
        headers:{"Content-Type":"application/json",Authorization:"Bearer "+session.access_token},
        body:JSON.stringify({url:draft.source})});
      if(!result.ok)throw Error();
      const data=await result.json();
      const parts=splitRecipeCaption(data.caption);
      if(controller.signal.aborted)return;
      if(!parts.ingredients&&!parts.steps)throw Error();
      setForm(prev=>prev.source!==draft.source?prev:{...prev,
        title:prev.title||data.title||"",
        caption:prev.caption===draft.caption&&(!prev.caption||prev.caption.trim()===prev.source)?data.caption:prev.caption,
        ingredients:prev.ingredients||parts.ingredients,steps:prev.steps||parts.steps});
      setStatus("Controlla le sezioni trovate nella descrizione. Il post potrebbe essere abbreviato.");
    } catch {
      if(!controller.signal.aborted)setStatus("Non riesco a leggere la ricetta dal link. Incolla la descrizione e premi Estrai, oppure salva la bozza.");
    } finally {if(!controller.signal.aborted)setPending(false);}
  }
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
  const saveCloud=async()=>{
    if(busy)return;
    const source=cleanLink(form.source);
    if(form.source.trim()&&!source){setStatus("Inserisci un link HTTPS valido.");return;}
    if(!form.title.trim()||!form.ingredients.trim()||!form.steps.trim()){setStatus("Per salvare una ricetta completa inserisci titolo, ingredienti e procedimento. Puoi salvare una bozza nel frattempo.");return;}
    const servings=Number(form.servings);
    const duration=form.duration===""?null:Number(form.duration);
    if(!Number.isInteger(servings)||servings<1||servings>24||duration!==null&&(!Number.isInteger(duration)||duration<1||duration>1440)){setStatus("Verifica porzioni e durata.");return;}
    setBusy(true);setStatus("");
    try {
      const row={name:form.title.trim(),owner_id:session.user.id,food_group:"personali",category:"personali",collection:form.collection.trim()||null,servings,prep_min:duration,source_url:source||null,source_caption:form.caption||null,personal_ingredients:parseIngredientLines(form.ingredients),instructions:form.steps.trim()};
      const {owner_id,food_group,...editable}=row;
      const {error}=form.cloudId ? await supabase.from("recipes").update(editable).eq("owner_id",session.user.id).eq("id",form.cloudId).select("id").single() : await supabase.from("recipes").insert(row).select("id").single();
      if(error) {setStatus("Ricetta non salvata: "+error.message+" — puoi conservare una bozza locale.");return;}
      if(form.id)persist(entries.filter(entry=>entry.id!==form.id));
      setForm({...EMPTY});setStatus("Ricetta salvata nel tuo ricettario privato. Ora puoi aggiungerla al menù.");if(form.cloudId)navigate("/ricette/importa",{replace:true});
    } catch {setStatus("Connessione non disponibile. Conserva una bozza e riprova.");} finally {setBusy(false);}
  };
  const remove=(id)=>{
    if(!window.confirm("Eliminare questa bozza?"))return;
    if(persist(entries.filter(e=>e.id!==id))){if(form.id===id)setForm({...EMPTY});setStatus("Bozza eliminata.");}
  };
  return <Page maxWidth="max-w-3xl">
    <Link to="/ricette" className="inline-flex items-center gap-2 text-white/90 mb-6"><ArrowLeft size={18}/> AC Sapora Ricettario</Link>
    <SectionTitle className="text-3xl">Acquisisci ricetta</SectionTitle>
    <p className="text-white/85 my-3">Condividi un link dal telefono oppure incolla qui il collegamento e il testo della ricetta.</p>
    <GlassCard className="mb-6">
      <div className="flex items-center gap-2 mb-4 text-white"><Link2 size={20}/><h3 className="font-bold text-lg">Bozza personale</h3></div>
      <form className="space-y-4" onSubmit={submit}>
        <label className="block"><span className={labelClass}>Fonte originale</span><input type="url" maxLength={2000} className={inputClass} value={form.source} placeholder="https://…" onChange={e=>{request.current?.abort();setPending(false);change("source",e.target.value);}}/></label>
        <button type="button" disabled={pending||busy||!cleanLink(form.source)} onClick={()=>importPost(form)} className="bg-white text-slate-800 font-semibold rounded-xl px-4 py-3 disabled:opacity-50">{pending?"Lettura in corso…":"Leggi da Facebook o Instagram"}</button>
        {status && <p role="status" className="text-sm text-white">{status}</p>}
        <label className="block"><span className={labelClass}>Titolo</span><input maxLength={200} className={inputClass} value={form.title} onChange={e=>change("title",e.target.value)} placeholder="Nome della ricetta"/></label>
        <div className="grid grid-cols-2 gap-3"><label className="block"><span className={labelClass}>Porzioni originali</span><input type="number" min="1" max="24" className={inputClass} value={form.servings} onChange={e=>change("servings",e.target.value)}/></label><label className="block"><span className={labelClass}>Tempo (minuti)</span><input type="number" min="1" max="1440" className={inputClass} value={form.duration} onChange={e=>change("duration",e.target.value)}/></label></div>
        <label className="block"><span className={labelClass}>Raccolta</span><input maxLength={120} className={inputClass} value={form.collection} onChange={e=>change("collection",e.target.value)} placeholder="Es. Primi, dolci, da provare"/></label>
        <label className="block"><span className={labelClass}>Testo ricevuto o copiato</span><textarea rows={4} maxLength={8000} className={inputClass} value={form.caption} onChange={e=>change("caption",e.target.value)}/></label>
        <button type="button" disabled={!form.caption.trim()} onClick={extractCaption} className="text-sm bg-white/15 rounded-xl py-2 px-4 font-semibold text-white disabled:opacity-40">Estrai ingredienti e procedimento dal testo</button>
        <label className="block"><span className={labelClass}>Ingredienti</span><textarea rows={4} maxLength={8000} className={inputClass} value={form.ingredients} onChange={e=>change("ingredients",e.target.value)} placeholder="Una voce per riga, es. 150 g farina"/></label>
        {form.ingredients.trim() && <ul className="text-sm text-white/85 space-y-1">{parseIngredientLines(form.ingredients).map((i,n)=><li key={n}>{i.name} · {formatAmount(i.quantity,i.unit)}</li>)}</ul>}
        <label className="block"><span className={labelClass}>Procedimento</span><textarea rows={4} maxLength={12000} className={inputClass} value={form.steps} onChange={e=>change("steps",e.target.value)} placeholder="Un passaggio per riga"/></label>
        <PrimaryButton type="button" disabled={busy||pending} onClick={saveCloud} className="w-full flex items-center justify-center gap-2"><Save size={18}/>{busy?"Salvataggio…":form.cloudId?"Aggiorna ricetta privata":"Salva nel ricettario privato"}</PrimaryButton>
        <button type="submit" disabled={busy||pending} className="w-full flex items-center justify-center gap-2 rounded-xl bg-white/15 p-3 text-white font-semibold"><Save size={18}/> {form.id?"Aggiorna bozza locale":"Salva bozza locale"}</button>
        {form.id && <button type="button" className="text-white underline" onClick={()=>setForm({...EMPTY})}>Annulla modifica</button>}
      </form>
      {status && <p role="status" className="mt-4 text-white text-sm">{status}</p>}
      <p className="mt-4 text-white/75 text-xs">La lettura usa la descrizione pubblica disponibile, senza trascrivere il video. Le ricette complete possono essere sincronizzate con il ricettario; le bozze rimangono sul dispositivo.</p>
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
