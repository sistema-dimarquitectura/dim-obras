-- DIM Obras · preparación de la base de datos en Supabase
-- Pegar TODO este texto en Supabase → SQL Editor → New query → Run. Se corre una sola vez.

-- 1) Tabla donde la app guarda sus datos
create table if not exists public.docs (
  path text not null,
  name text not null,
  data jsonb not null,
  updated_at timestamptz not null default now(),
  primary key (path, name)
);

-- 2) Seguridad: solo usuarios que iniciaron sesión pueden leer y escribir
alter table public.docs enable row level security;
drop policy if exists "equipo lee" on public.docs;
drop policy if exists "equipo crea" on public.docs;
drop policy if exists "equipo modifica" on public.docs;
drop policy if exists "equipo borra" on public.docs;
create policy "equipo lee"      on public.docs for select to authenticated using (true);
create policy "equipo crea"     on public.docs for insert to authenticated with check (true);
create policy "equipo modifica" on public.docs for update to authenticated using (true) with check (true);
create policy "equipo borra"    on public.docs for delete to authenticated using (true);
revoke all on public.docs from anon;
grant select, insert, update, delete on public.docs to authenticated;

-- 3) Avisar en vivo a los otros dispositivos cuando alguien guarda
do $$ begin
  alter publication supabase_realtime add table public.docs;
exception when duplicate_object then null; end $$;

-- 4) Depósito de fotos (logos, portadas, fotos de obra, fotos del equipo)
insert into storage.buckets (id, name, public)
values ('fotos', 'fotos', true)
on conflict (id) do nothing;
drop policy if exists "equipo sube fotos" on storage.objects;
create policy "equipo sube fotos" on storage.objects
  for insert to authenticated with check (bucket_id = 'fotos');
