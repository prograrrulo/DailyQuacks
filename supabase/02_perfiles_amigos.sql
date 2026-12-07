-- DailyQuacks: perfiles (nickname y foto), amistades y buscador de personas.
-- Ejecútalo una vez en Supabase > SQL Editor > New query > Run (después de setup.sql).

-- ============ Perfiles ============
create table if not exists public.perfiles (
  id          uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  nickname    text not null check (nickname ~ '^[A-Za-z0-9_.ñÑ]{3,20}$'),
  avatar_url  text,
  updated_at  timestamptz not null default now()
);
-- Nickname único sin distinguir mayúsculas (Pato y pato son el mismo).
create unique index if not exists perfiles_nickname_unico on public.perfiles (lower(nickname));

alter table public.perfiles enable row level security;
grant select, insert, update on public.perfiles to authenticated;
revoke all on public.perfiles from anon;

-- Cualquiera con cuenta puede ver nicknames y fotos (no hay correos en esta tabla).
drop policy if exists "ver perfiles" on public.perfiles;
create policy "ver perfiles" on public.perfiles
  for select to authenticated using (true);
drop policy if exists "crear mi perfil" on public.perfiles;
create policy "crear mi perfil" on public.perfiles
  for insert to authenticated with check (auth.uid() = id);
drop policy if exists "cambiar mi perfil" on public.perfiles;
create policy "cambiar mi perfil" on public.perfiles
  for update to authenticated using (auth.uid() = id) with check (auth.uid() = id);

-- ============ Amistades ============
-- Una fila por pareja: quien envía la solicitud y quien la recibe. 'pendiente' hasta que se acepta.
create table if not exists public.amistades (
  solicitante  uuid not null default auth.uid() references auth.users (id) on delete cascade,
  destinatario uuid not null references auth.users (id) on delete cascade,
  estado       text not null default 'pendiente' check (estado in ('pendiente', 'aceptada')),
  created_at   timestamptz not null default now(),
  primary key (solicitante, destinatario),
  check (solicitante <> destinatario)
);
-- Evita que A→B y B→A existan a la vez.
create unique index if not exists amistades_pareja_unica
  on public.amistades (least(solicitante, destinatario), greatest(solicitante, destinatario));

alter table public.amistades enable row level security;
grant select, insert, update, delete on public.amistades to authenticated;
revoke all on public.amistades from anon;

drop policy if exists "ver mis amistades" on public.amistades;
create policy "ver mis amistades" on public.amistades
  for select to authenticated using (auth.uid() in (solicitante, destinatario));
drop policy if exists "enviar solicitud" on public.amistades;
create policy "enviar solicitud" on public.amistades
  for insert to authenticated with check (auth.uid() = solicitante and estado = 'pendiente');
-- Solo quien recibe la solicitud puede aceptarla.
drop policy if exists "aceptar solicitud" on public.amistades;
create policy "aceptar solicitud" on public.amistades
  for update to authenticated using (auth.uid() = destinatario) with check (auth.uid() = destinatario and estado = 'aceptada');
-- Cualquiera de los dos puede cancelar, rechazar o dejar de ser amigos.
drop policy if exists "borrar amistad" on public.amistades;
create policy "borrar amistad" on public.amistades
  for delete to authenticated using (auth.uid() in (solicitante, destinatario));

-- ¿Son amigos a y b? (security definer para usarla dentro de otras reglas sin bucles)
create or replace function public.son_amigos(a uuid, b uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.amistades
    where estado = 'aceptada'
      and ((solicitante = a and destinatario = b) or (solicitante = b and destinatario = a))
  );
$$;
revoke execute on function public.son_amigos(uuid, uuid) from public, anon;
grant execute on function public.son_amigos(uuid, uuid) to authenticated;

-- Tus amigos pueden ver tus juegos favoritos.
drop policy if exists "ver mis favoritos" on public.favoritos;
create policy "ver mis favoritos" on public.favoritos
  for select to authenticated using (auth.uid() = user_id or public.son_amigos(auth.uid(), user_id));

-- ============ Buscador de personas ============
-- Busca por correo exacto o por el principio del nickname. Nunca devuelve correos.
create or replace function public.buscar_usuarios(q text)
returns table (id uuid, nickname text, avatar_url text)
language sql stable security definer set search_path = public as $$
  select p.id, p.nickname, p.avatar_url
  from public.perfiles p
  join auth.users u on u.id = p.id
  where auth.uid() is not null
    and p.id <> auth.uid()
    and length(trim(q)) >= 2
    and (lower(u.email) = lower(trim(q))
         or lower(p.nickname) like replace(lower(trim(q)), '%', '') || '%')
  order by lower(p.nickname)
  limit 20;
$$;
revoke execute on function public.buscar_usuarios(text) from public, anon;
grant execute on function public.buscar_usuarios(text) to authenticated;

-- ============ Fotos de perfil ============
-- Carpeta pública "avatars": cada persona solo puede subir y borrar dentro de su propia carpeta (su id).
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatars', 'avatars', true, 1048576, array['image/webp', 'image/jpeg', 'image/png'])
on conflict (id) do nothing;

drop policy if exists "avatars: ver la mia" on storage.objects;
create policy "avatars: ver la mia" on storage.objects
  for select to authenticated using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "avatars: subir la mia" on storage.objects;
create policy "avatars: subir la mia" on storage.objects
  for insert to authenticated with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "avatars: cambiar la mia" on storage.objects;
create policy "avatars: cambiar la mia" on storage.objects
  for update to authenticated using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "avatars: borrar la mia" on storage.objects;
create policy "avatars: borrar la mia" on storage.objects
  for delete to authenticated using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
