begin;
alter table public.tripin_national_place_catalog
  drop constraint tripin_national_place_catalog_place_id_check;
alter table public.tripin_national_place_catalog
  add constraint tripin_national_place_catalog_place_id_check
  check (
    place_id ~ '^osm-(node|way|relation)-[0-9]{1,15}$'
    or place_id ~ '^osm-curated-[a-z0-9-]{1,90}$'
  );
commit;
