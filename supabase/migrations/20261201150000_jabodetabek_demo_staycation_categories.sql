-- Synchronize Jabodetabek demo catalog with 7-parameter TASTE_OPTIONS categories
-- (including staycation) and consistent address formatting. Unknown operational
-- metadata (coordinates, opening_hours, ticket_price_idr) remain null.
begin;

do $$
declare
  constraint_name text;
begin
  for constraint_name in
    select conname
    from pg_constraint
    where conrelid = 'public.tripin_demo_places'::regclass
      and contype = 'c'
      and pg_get_constraintdef(oid) ilike '%kind%'
  loop
    execute format('alter table public.tripin_demo_places drop constraint %I', constraint_name);
  end loop;
end $$;

alter table public.tripin_demo_places
  add constraint tripin_demo_places_kind_check
  check (kind in ('attraction', 'food', 'lodging', 'staycation'));

alter table public.tripin_demo_places
  add column if not exists categories text[] not null default array['attraction']::text[];

alter table public.tripin_demo_places
  drop constraint if exists tripin_demo_places_categories_check;

alter table public.tripin_demo_places
  add constraint tripin_demo_places_categories_check
  check (
    cardinality(categories) >= 1
    and categories <@ array[
      'nature', 'culture', 'food', 'staycation', 'craft', 'beach', 'attraction'
    ]::text[]
  );

update public.tripin_demo_places
set categories = case
  when id = 'jbd-jakarta-tmii' then array['culture', 'attraction']::text[]
  when id = 'jbd-bogor-kebun-raya' then array['nature', 'staycation', 'attraction']::text[]
  when id = 'jbd-depok-situ-pengasinan' then array['nature', 'staycation']::text[]
  when id = 'jbd-tangerang-taman-gajah' then array['nature', 'attraction']::text[]
  when id = 'jbd-bekasi-hutan-kota' then array['nature', 'staycation']::text[]
  when kind = 'food' then array['food']::text[]
  when kind = 'lodging' then array['staycation']::text[]
  else array['attraction']::text[]
end
where demo_version = 'jabodetabek-demo-v1';

update public.tripin_demo_places
set address = case id
  when 'jbd-depok-situ-pengasinan' then 'Jl. Utomo No. 27, Pengasinan, Sawangan, Kota Depok'
  when 'jbd-bekasi-hutan-kota' then 'Jl. A. Yani No. 2, Kayuringin Jaya, Bekasi Selatan, Kota Bekasi'
  when 'jbd-bogor-raasaa' then 'Taman Astrid, Kebun Raya Bogor, Kota Bogor'
  when 'jbd-depok-betawi-ngoempoel' then 'Jl. Tanah Baru No. 74, Beji, Kota Depok'
  when 'jbd-depok-margo-hotel' then 'Jl. Margonda No. 358, Beji, Kota Depok'
  when 'jbd-tangerang-novotel' then 'Tangcity Superblock, Jl. Jend. Sudirman No. 1, Kota Tangerang'
  when 'jbd-bekasi-omah-anglo' then 'Jl. Jatiluhur Raya No. DB9, Jakasampurna, Bekasi Barat, Kota Bekasi'
  else address
end
where demo_version = 'jabodetabek-demo-v1';

create index if not exists tripin_demo_places_categories_idx
  on public.tripin_demo_places using gin (categories);

notify pgrst, 'reload schema';
commit;
