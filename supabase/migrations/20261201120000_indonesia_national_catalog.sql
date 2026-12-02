-- Optional 1-Indonesia divisions index and national Overture/Wikidata POI catalog.
-- Read-only public SELECT for anon/authenticated; writes require service_role.
begin;

create table if not exists public.indonesia_divisions (
  id text primary key,
  name text not null,
  aliases jsonb not null default '[]'::jsonb,
  subtype text not null check (subtype in ('region', 'county', 'locality')),
  region_name text,
  destination_id text not null check (destination_id ~ '^osm--?\d+_-?\d+$'),
  lat double precision not null check (lat between -11.5 and 6.5),
  lng double precision not null check (lng between 94.0 and 142.0)
);

create index if not exists idx_indonesia_divisions_name_lower
  on public.indonesia_divisions (lower(name));

alter table public.indonesia_divisions enable row level security;
revoke all on public.indonesia_divisions from public, anon, authenticated;
grant select on public.indonesia_divisions to anon, authenticated;
drop policy if exists indonesia_divisions_public_read on public.indonesia_divisions;
create policy indonesia_divisions_public_read on public.indonesia_divisions
  for select to anon, authenticated using (true);

create table if not exists public.indonesia_places (
  place_id text primary key check (place_id ~ '^[a-zA-Z0-9][a-zA-Z0-9_-]{0,99}$'),
  destination_id text not null,
  lat double precision not null check (lat between -11.5 and 6.5),
  lng double precision not null check (lng between 94.0 and 142.0),
  kind text not null check (kind in ('attraction', 'food', 'local_business', 'lodging')),
  place jsonb not null check (jsonb_typeof(place) = 'object')
);

create index if not exists idx_indonesia_places_coords
  on public.indonesia_places (lat, lng);

create index if not exists idx_indonesia_places_kind
  on public.indonesia_places (kind);

alter table public.indonesia_places enable row level security;
revoke all on public.indonesia_places from public, anon, authenticated;
grant select on public.indonesia_places to anon, authenticated;
drop policy if exists indonesia_places_public_read on public.indonesia_places;
create policy indonesia_places_public_read on public.indonesia_places
  for select to anon, authenticated using (true);

notify pgrst, 'reload schema';
commit;
