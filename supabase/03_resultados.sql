-- DailyQuacks: resultados de las partidas y clasificación con amigos.
-- Ejecútalo una vez en Supabase > SQL Editor > New query > Run (después de 02_perfiles_amigos.sql).

create table if not exists public.resultados (
  id          bigint generated always as identity primary key,
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  juego       text not null check (length(juego) between 1 and 40),
  fecha       date not null,                       -- día del reto (fecha local de quien juega)
  puntos      numeric check (puntos is null or puntos between 0 and 100000000),
  fallado     boolean not null default false,      -- no lo consiguió (p. ej. una X en Wordle)
  texto       text check (texto is null or length(texto) <= 2000), -- lo que se pegó, tal cual
  con         uuid[] not null default '{}' check (cardinality(con) <= 10), -- amigos con los que jugó
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  unique (user_id, juego, fecha)                   -- un resultado por juego y día
);
create index if not exists resultados_fecha_juego on public.resultados (fecha, juego);
create index if not exists resultados_con on public.resultados using gin (con);

alter table public.resultados enable row level security;
grant select, insert, update, delete on public.resultados to authenticated;
revoke all on public.resultados from anon;

-- ¿Son amigos míos todas las personas de la lista? (lista vacía = sí)
create or replace function public.todos_amigos(lista uuid[])
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce(bool_and(public.son_amigos(auth.uid(), x)), true) from unnest(lista) as x;
$$;
revoke execute on function public.todos_amigos(uuid[]) from public, anon;
grant execute on function public.todos_amigos(uuid[]) to authenticated;

-- Ves tus resultados, los de tus amigos y las partidas en las que te apuntaron.
drop policy if exists "ver resultados" on public.resultados;
create policy "ver resultados" on public.resultados
  for select to authenticated
  using (auth.uid() = user_id or public.son_amigos(auth.uid(), user_id) or auth.uid() = any (con));

-- Solo guardas resultados tuyos, y solo puedes apuntar a amigos tuyos.
drop policy if exists "guardar resultado" on public.resultados;
create policy "guardar resultado" on public.resultados
  for insert to authenticated
  with check (auth.uid() = user_id and public.todos_amigos(con));
drop policy if exists "cambiar resultado" on public.resultados;
create policy "cambiar resultado" on public.resultados
  for update to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id and public.todos_amigos(con));
drop policy if exists "borrar resultado" on public.resultados;
create policy "borrar resultado" on public.resultados
  for delete to authenticated using (auth.uid() = user_id);
