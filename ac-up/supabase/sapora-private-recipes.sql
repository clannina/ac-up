-- Aggiornamento proposto per il database AC UP: eseguire solo dopo collaudo.
-- Mantiene le ricette di catalogo esistenti (owner_id NULL).
begin;
alter table public.recipes
  add column if not exists owner_id uuid references auth.users(id),
  add column if not exists source_url text,
  add column if not exists personal_ingredients jsonb,
  add column if not exists collection text,
  add column if not exists source_caption text;
alter table public.meal_plan
  add column if not exists servings_override integer check (servings_override between 1 and 24);
alter table public.recipes enable row level security;
alter table public.meal_plan enable row level security;
-- Il vincolo precedente globale sul nome rivelerebbe collisioni con ricette private.
-- Sostituzione: unicità separata per ogni proprietario e per il catalogo NULL.
alter table public.recipes drop constraint recipes_name_unique;
alter table public.recipes add constraint recipes_owner_name_unique unique nulls not distinct (owner_id,name);
create index if not exists recipes_owner_idx on public.recipes(owner_id);
-- La policy SELECT permissiva preesistente continua a rendere le ricette pubbliche leggibili.
-- La policy restrittiva impedisce a qualsiasi ruolo client di leggere altre ricette personali.
create policy "sapora personal visibility" on public.recipes as restrictive for select
  using (owner_id is null or owner_id = (select auth.uid()));
create policy "sapora personal insert" on public.recipes for insert to authenticated
  with check (owner_id = (select auth.uid()) and food_group = 'personali');
create policy "sapora personal update" on public.recipes for update to authenticated
  using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()) and food_group = 'personali');
-- Non concediamo DELETE: la ricetta potrebbe essere utilizzata in un piano salvato.
grant insert (name,owner_id,food_group,category,servings,prep_min,instructions,source_url,personal_ingredients,collection,source_caption) on public.recipes to authenticated;
grant update (name,category,servings,prep_min,instructions,source_url,personal_ingredients,collection,source_caption) on public.recipes to authenticated;
-- Nessun utente può scegliere per il suo menù una ricetta di un diverso proprietario.
create policy "sapora meal recipe visible insert" on public.meal_plan as restrictive for insert to authenticated
  with check (recipe_id is null or exists(select 1 from public.recipes r where r.id = recipe_id));
create policy "sapora meal recipe visible update" on public.meal_plan as restrictive for update to authenticated
  with check (recipe_id is null or exists(select 1 from public.recipes r where r.id = recipe_id));
commit;
