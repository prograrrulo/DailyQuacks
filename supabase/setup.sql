-- DailyQuacks: tabla de favoritos por cuenta.
-- Ejecútalo una vez en Supabase > SQL Editor > New query > Run.

create table if not exists public.favoritos (
  user_id    uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  juegos     text[] not null default '{}',
  updated_at timestamptz not null default now()
);

-- Solo las personas con sesión iniciada pueden usar la tabla (las de sin cuenta, no).
grant select, insert, update on public.favoritos to authenticated;
revoke all on public.favoritos from anon;

-- Cada persona solo puede ver y cambiar su propia fila.
alter table public.favoritos enable row level security;

drop policy if exists "ver mis favoritos" on public.favoritos;
create policy "ver mis favoritos" on public.favoritos
  for select to authenticated using (auth.uid() = user_id);

drop policy if exists "crear mis favoritos" on public.favoritos;
create policy "crear mis favoritos" on public.favoritos
  for insert to authenticated with check (auth.uid() = user_id);

drop policy if exists "cambiar mis favoritos" on public.favoritos;
create policy "cambiar mis favoritos" on public.favoritos
  for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
