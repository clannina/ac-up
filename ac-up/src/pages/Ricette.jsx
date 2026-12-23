import { useEffect, useMemo, useState } from "react";
import { Search, Clock, ChevronDown, ChevronUp, Heart, CalendarPlus, Plus } from "lucide-react";
import { supabase } from "../supabaseClient";
import { T, GLASS } from "../lib/theme";
import { Page, SectionTitle } from "../components/ui";
import { Link } from "react-router-dom";
import { useAuth } from "../lib/AuthContext";
import { toISODate, nextWeekDates, readWeekOffset } from "../lib/week";
import { cleanLink, formatAmount, portionRatio } from "../lib/personalRecipes";

const FOOD_GROUP_LABELS = {
  carne: "Carne",
  pesce: "Pesce",
  legumi: "Legumi",
  uova_latticini: "Uova & Latticini",
  colazioni: "Colazioni",
  spuntini: "Spuntini",
  merende: "Merende",
  extra: "Sfizi extra",
  personali: "Le mie ricette",
};

function RecipeCard({ recipe, favorite, onFavorite, userId }) {
  const [open, setOpen] = useState(false);
  const [ingredients, setIngredients] = useState(()=>recipe.owner_id && Array.isArray(recipe.personal_ingredients) ? recipe.personal_ingredients : null);
  const [loadingIng, setLoadingIng] = useState(false);
  const [portion,setPortion] = useState(recipe.servings || 1);
  const [date,setDate] = useState(()=>toISODate(nextWeekDates(readWeekOffset())[0]));
  const [meal,setMeal] = useState('Pranzo');
  const [status,setStatus] = useState('');
  const [ingredientError,setIngredientError] = useState('');
  const [busy,setBusy] = useState(false);
  const [cookStep,setCookStep] = useState(null);
  const steps=String(recipe.instructions||"").split(/\r?\n/).map(s=>s.trim()).filter(Boolean);
  const addToPlan = async () => { if (!userId || !date || busy) return; if (!window.confirm('Inserire questa ricetta nel pasto selezionato? Sostituirà un eventuale pasto già pianificato.')) return; setBusy(true); setStatus(''); try { const {error} = await supabase.from('meal_plan').upsert({profile_id:userId,meal_date:date,meal_type:meal,recipe_id:recipe.id,servings_override:portion},{onConflict:'profile_id,meal_date,meal_type'}); setStatus(error ? 'Non salvato: '+error.message : 'Ricetta aggiunta al menù.'); } catch {setStatus('Connessione non disponibile. Riprova.');} finally {setBusy(false);} };

  const toggleOpen = async () => {
    if (!open && ingredients === null) {
      setLoadingIng(true); setIngredientError('');
      const { data, error } = await supabase
        .from("recipe_ingredients")
        .select("grams, ingredients(name)")
        .eq("recipe_id", recipe.id);
      if (error) { setIngredientError('Ingredienti non caricati: '+error.message); } else { setIngredients(data ?? []); }
      setLoadingIng(false);
    }
    setOpen((o) => !o);
  };

  return (
    <div className={`${GLASS} rounded-[28px] p-5 transition hover:bg-white/20`}>
      <div className="flex justify-between items-start">
        <div>
          <h3 className="text-xl font-bold text-white">{recipe.name}</h3>
          <p className="text-sm text-white/70">
            {recipe.collection || FOOD_GROUP_LABELS[recipe.food_group] || recipe.category || ""}
          </p>
        </div>
        <button type="button" onClick={onFavorite} className="ml-2 p-2 rounded-full bg-white/15 text-white" aria-label={favorite ? "Rimuovi dai preferiti" : "Aggiungi ai preferiti"} aria-pressed={favorite}><Heart size={20} fill={favorite ? "currentColor" : "none"}/></button>
        {recipe.kcal != null && (
          <span className="rounded-full px-3 py-1 text-sm font-semibold font-mono-num whitespace-nowrap bg-white" style={{ color: T.forest }}>
            {recipe.kcal} kcal
          </span>
        )}
      </div>

      <div className="mt-4 flex items-center gap-4 text-sm text-white/70">
        {recipe.prep_min != null && (
          <span className="flex items-center gap-1">
            <Clock size={14} /> <span className="font-mono-num">{recipe.prep_min} min</span>
          </span>
        )}
        {recipe.difficulty && <span>{recipe.difficulty}</span>}
        {recipe.servings && <span className="font-mono-num">{recipe.servings} porz.</span>}
      </div>

      <div className="mt-6 flex justify-between items-center text-sm">
        <span className="flex items-center gap-1.5 text-white/80">
          <span className="w-1.5 h-1.5 rounded-full bg-white" />
          <span className="font-mono-num">{recipe.owner_id ? "Ricetta personale" : recipe.protein != null ? `${recipe.protein} g proteine` : "—"}</span>
        </span>
        <button
          onClick={toggleOpen}
          className="rounded-xl px-4 py-2 flex items-center gap-1 transition bg-white font-semibold"
          style={{ color: T.forest }}
        >
          Apri {open ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
        </button>
      </div>

      {open && (
        <div className="mt-4 pt-4" style={{ borderTop: "1px solid rgba(255,255,255,0.2)" }}>
          <div className="flex items-center justify-between mb-3"><h4 className="font-semibold text-white">Ingredienti</h4><label className="text-sm text-white">Porzioni <input aria-label="Numero di porzioni" type="number" min="1" max="24" value={portion} onChange={(e)=>setPortion(Math.max(1,Math.min(24,Math.round(Number(e.target.value))||1)))} className="w-16 ml-2 text-slate-800 bg-white rounded-lg p-2" /></label></div>
          {ingredientError && <p role="alert" className="text-sm text-white">{ingredientError}</p>}
          {loadingIng && <p className="text-sm text-white/70">Carico ingredienti...</p>}
          {!loadingIng && ingredients?.length === 0 && (
            <p className="text-sm text-white/70">Nessun ingrediente registrato per questa ricetta.</p>
          )}
          {!loadingIng && ingredients?.length > 0 && (
            <ul className="text-sm space-y-1 text-white/90">
              {ingredients.map((row, idx) => (
                <li key={idx} className="flex justify-between">
                  <span>{row.name || row.ingredients?.name || "Ingrediente"}</span>
                  <span className="font-mono-num text-white/70">{formatAmount(recipe.owner_id ? (row.quantity==null?null:row.quantity*portionRatio(recipe.servings,portion)) : Number(row.grams)*portionRatio(recipe.servings,portion),recipe.owner_id?row.unit:"g")}</span>
                </li>
              ))}
            </ul>
          )}
          <h4 className="font-semibold text-white mt-5 mb-2">Procedimento</h4><p className="text-sm text-white/90 whitespace-pre-wrap">{recipe.instructions || 'Procedimento non disponibile.'}</p>
          {recipe.owner_id && <Link className="text-sm text-white underline inline-block mt-2 mr-4" to={"/ricette/importa?edit="+recipe.id}>Modifica ricetta</Link>}
          {cleanLink(recipe.source_url) && <a className="text-sm text-white underline inline-block mt-2" href={cleanLink(recipe.source_url)} target="_blank" rel="noopener noreferrer">Apri fonte originale</a>}
          {steps.length>0 && <button className="mt-4 bg-white/15 rounded-xl px-4 py-2 text-white font-semibold" onClick={()=>setCookStep(0)}>Inizia a cucinare</button>}
          {cookStep!==null && <div role="dialog" aria-modal="true" aria-label="Modalità cucina" className="fixed inset-0 z-50 bg-slate-950 text-white flex flex-col p-6 overflow-auto"><div className="flex items-center justify-between"><span>Passaggio {cookStep+1} di {steps.length}</span><button className="p-3" onClick={()=>setCookStep(null)}>Chiudi</button></div><div className="h-2 bg-white/20 rounded-full mt-4"><div className="h-2 bg-teal-300 rounded-full" style={{width:100*(cookStep+1)/steps.length+"%"}}/></div><h2 className="mt-8 text-2xl font-bold">{recipe.name}</h2><p className="text-xl mt-8 leading-relaxed flex-1">{steps[cookStep]}</p><div className="flex gap-3 mt-6"><button disabled={cookStep===0} onClick={()=>setCookStep(s=>s-1)} className="flex-1 rounded-xl p-4 bg-white/15 disabled:opacity-40">Indietro</button><button className="flex-1 bg-teal-300 text-slate-900 rounded-xl p-4 font-bold" onClick={()=>cookStep===steps.length-1?setCookStep(null):setCookStep(s=>s+1)}>{cookStep===steps.length-1?"Termina":"Avanti"}</button></div></div>}
          <div className="mt-5 space-y-3"><h4 className="font-semibold text-white flex items-center gap-2"><CalendarPlus size={18}/> Aggiungi al menù</h4><p className="text-xs text-white/80">Il menù e la spesa useranno le porzioni selezionate.</p><div className="flex flex-wrap gap-2"><input aria-label="Data del pasto" type="date" value={date} onChange={e=>setDate(e.target.value)} className="bg-white rounded-lg text-slate-800 p-2 min-w-0"/><select aria-label="Pasto" value={meal} onChange={e=>setMeal(e.target.value)} className="bg-white rounded-lg text-slate-800 p-2">{['Colazione','Spuntino','Pranzo','Merenda','Cena'].map(m=><option key={m}>{m}</option>)}</select></div><button disabled={busy || !date || !userId} onClick={addToPlan} className="bg-white text-slate-800 rounded-xl px-4 py-2 font-semibold disabled:opacity-50">{busy ? 'Salvataggio…' : 'Aggiungi al menù'}</button>{status && <p role="status" className="text-sm text-white">{status}</p>}</div>
        </div>
      )}
    </div>
  );
}

export default function Ricette() {
  const {session} = useAuth();
  const userId=session?.user?.id;
  const [favorites,setFavorites]=useState([]);
  const [onlyFavorites,setOnlyFavorites]=useState(false);
  useEffect(()=>{try{setFavorites(userId ? JSON.parse(localStorage.getItem('sapora.favorites.'+userId)||'[]') : []);}catch{setFavorites([]);}},[userId]);
  const toggleFavorite=(id)=>{if(!userId)return; const next=favorites.includes(id) ? favorites.filter(x=>x!==id) : [...favorites,id]; try {localStorage.setItem('sapora.favorites.'+userId,JSON.stringify(next));setFavorites(next);}catch{window.alert('Preferiti non salvati: memoria locale non disponibile.');}};
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("tutte");
  const [collection,setCollection] = useState("");
  const [recipes, setRecipes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    let active = true;
    (async () => {
      if (!supabase) {
        if (active) {
          setError("Configurazione Supabase mancante o non valida.");
          setLoading(false);
        }
        return;
      }
      const { data, error } = await supabase.from("recipes").select("*").order("name");
      if (!active) return;
      if (error) setError(error.message);
      else setRecipes(data ?? []);
      setLoading(false);
    })();
    return () => {
      active = false;
    };
  }, []);

  const categories = useMemo(() => {
    const counts = {};
    recipes.forEach((r) => {
      const key = r.food_group ?? "altro";
      counts[key] = (counts[key] ?? 0) + 1;
    });
    const known = Object.keys(FOOD_GROUP_LABELS).filter((k) => counts[k]);
    const extra = Object.keys(counts).filter((k) => !FOOD_GROUP_LABELS[k]);
    return [
      { key: "tutte", label: "Tutte", count: recipes.length },
      ...known.map((k) => ({ key: k, label: FOOD_GROUP_LABELS[k], count: counts[k] })),
      ...extra.map((k) => ({ key: k, label: k, count: counts[k] })),
    ];
  }, [recipes]);

  const filtered = useMemo(
    () =>
      recipes.filter(
        (r) =>
          (!onlyFavorites || favorites.includes(r.id)) &&
          (!collection || r.collection === collection) &&
          (category === "tutte" || r.food_group === category) &&
          r.name.toLowerCase().includes(search.toLowerCase())
      ),
    [recipes, search, category, onlyFavorites, favorites, collection]
  );

  return (
    <Page>
      <div className="mb-8">
        <SectionTitle className="text-3xl">AC Sapora Ricettario</SectionTitle>
        <p className="mt-2 text-white/70">Il tuo ricettario, da consultare e organizzare nel menù.</p>
        <Link to="/ricette/importa" className="inline-flex items-center gap-2 mt-4 bg-white text-slate-800 rounded-xl px-4 py-3 font-semibold"><Plus size={20}/> Acquisisci ricetta</Link>
      </div>

      <div className="relative mb-5">
        <Search className="absolute left-4 top-3 text-white/70" size={18} />
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Cerca una ricetta..."
          className="w-full rounded-xl py-3 pl-11 pr-4 outline-none bg-white/15 text-white placeholder-white/60"
          style={{ border: "1px solid rgba(255,255,255,0.3)" }}
        />
      </div>

      <button onClick={()=>setOnlyFavorites(v=>!v)} aria-pressed={onlyFavorites} className={`mb-4 flex gap-2 items-center rounded-full px-4 py-2 text-sm font-semibold ${onlyFavorites ? "bg-white text-slate-800" : "bg-white/15 text-white"}`}><Heart size={16} fill={onlyFavorites ? "currentColor" : "none"}/> Preferiti ({favorites.length})</button>
      <p className="text-xs text-white/80 mb-4">I preferiti sono salvati su questo dispositivo.</p>
      {recipes.some(r=>r.collection) && <label className="block mb-4 text-white text-sm">Raccolta <select className="ml-2 bg-white text-slate-800 rounded-lg p-2" value={collection} onChange={e=>setCollection(e.target.value)}><option value="">Tutte le raccolte</option>{[...new Set(recipes.map(r=>r.collection).filter(Boolean))].sort().map(c=><option key={c}>{c}</option>)}</select></label>}
      {!loading && !error && categories.length > 1 && (
        <div className="flex gap-2 overflow-x-auto no-scrollbar mb-8 pb-1">
          {categories.map((c) => (
            <button
              key={c.key}
              onClick={() => setCategory(c.key)}
              className="shrink-0 rounded-full px-4 py-2 text-sm font-semibold whitespace-nowrap transition"
              style={
                category === c.key
                  ? { background: "white", color: T.forest }
                  : { background: "rgba(255,255,255,0.15)", border: "1px solid rgba(255,255,255,0.3)", color: "white" }
              }
            >
              {c.label} <span className="opacity-70 font-mono-num">({c.count})</span>
            </button>
          ))}
        </div>
      )}

      {loading && (
        <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-6">
          {[1, 2, 3].map((i) => (
            <div key={i} className={`${GLASS} rounded-[28px] p-5 h-40 animate-pulse`} />
          ))}
        </div>
      )}

      {!loading && error && (
        <div className="rounded-[28px] p-5 bg-white" style={{ color: T.coral, border: `1px solid ${T.coral}` }}>
          Non riesco a caricare le ricette dal database ({error}). Controlla che l'app sia collegata a Supabase.
        </div>
      )}

      {!loading && !error && filtered.length === 0 && (
        <div className={`${GLASS} rounded-[28px] p-10 text-center text-white/70`}>
          Nessuna ricetta trovata.
        </div>
      )}

      {!loading && !error && filtered.length > 0 && (
        <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-6">
          {filtered.map((recipe) => (
            <RecipeCard key={recipe.id} recipe={recipe} favorite={favorites.includes(recipe.id)} onFavorite={()=>toggleFavorite(recipe.id)} userId={userId} />
          ))}
        </div>
      )}
    </Page>
  );
}
