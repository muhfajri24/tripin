-- Public, read-only national snapshot. The existing Yogyakarta archive is untouched.
begin;
create table public.tripin_national_place_catalog (
  dataset_version text not null check (dataset_version ~ '^[a-zA-Z0-9][a-zA-Z0-9_-]{0,99}$'),
  place jsonb not null check (jsonb_typeof(place) = 'object'),
  place_id text generated always as (place->>'id') stored not null,
  destination_id text generated always as (place->>'destinationId') stored not null,
  kind text generated always as (place->>'kind') stored not null,
  primary key (dataset_version, place_id),
  check (place_id ~ '^osm-(node|way|relation)-[0-9]{1,15}$'),
  check (destination_id ~ '^osm--?[0-9]+_-?[0-9]+$'),
  check (kind in ('attraction', 'food', 'local_business', 'lodging')),
  check (place ?& array['id','name','coordinates','categories','visitDurationMin','openingWindows','prices','identityEvidence','locationEvidence','openingEvidence','durationEvidence','isLocalBusiness','localBusinessEvidence'])
);
comment on table public.tripin_national_place_catalog is 'Public OSM tourism metadata only; no visitor data. Place contract is checked by the backend.';
create index tripin_national_destination_idx on public.tripin_national_place_catalog (dataset_version, destination_id);
alter table public.tripin_national_place_catalog enable row level security;
revoke all on public.tripin_national_place_catalog from public, anon, authenticated;
grant select on public.tripin_national_place_catalog to anon, authenticated;
create policy tripin_national_catalog_public_read on public.tripin_national_place_catalog
  for select to anon, authenticated using (dataset_version = 'national_osm_762f81bd8984fa5f');
create or replace view public.tripin_places_api with (security_invoker = true) as
  select place, place_id from public.tripin_place_catalog
  where dataset_version = 'yogyakarta-v0_4_0'
  union all
  select place, place_id from public.tripin_national_place_catalog
  where dataset_version = 'national_osm_762f81bd8984fa5f';
revoke all on public.tripin_places_api from public, anon, authenticated;
grant select on public.tripin_places_api to anon, authenticated;
notify pgrst, 'reload schema';
commit;
