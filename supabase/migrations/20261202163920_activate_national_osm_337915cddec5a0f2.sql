-- Switch public reads only after the full reviewed snapshot is present.
begin;
do $$
begin
  if (
    select count(*) from public.tripin_national_place_catalog
    where dataset_version = 'national_osm_337915cddec5a0f2'
  ) <> 4094 or (
    select count(distinct destination_id) from public.tripin_national_place_catalog
    where dataset_version = 'national_osm_337915cddec5a0f2'
  ) <> 15 then
    raise exception 'National snapshot is incomplete; expected 4094 places in 15 areas';
  end if;
end $$;

drop policy tripin_national_catalog_public_read on public.tripin_national_place_catalog;
create policy tripin_national_catalog_public_read on public.tripin_national_place_catalog
  for select to anon, authenticated
  using (dataset_version = 'national_osm_337915cddec5a0f2');

create or replace view public.tripin_places_api with (security_invoker = true) as
  select place, place_id from public.tripin_place_catalog
  where dataset_version = 'yogyakarta-v0_4_0'
  union all
  select place, place_id from public.tripin_national_place_catalog
  where dataset_version = 'national_osm_337915cddec5a0f2';
revoke all on public.tripin_places_api from public, anon, authenticated;
grant select on public.tripin_places_api to anon, authenticated;
notify pgrst, 'reload schema';
commit;
