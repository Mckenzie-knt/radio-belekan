-- Migration : multi-stations Mali + configuration radio enrichie
-- A executer dans Supabase Dashboard > SQL Editor
-- Date : 2026-11-28

-- 1) Table des stations (multi-radios sans republier sur le Play Store)
create table if not exists public.stations (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  region text,                          -- Bamako, Sikasso, Segou, Kayes...
  frequency_fm text,
  stream_url text not null,
  stream_url_low text,                  -- flux AAC+ 32/48 kbps pour 2G/3G
  logo_url text,
  whatsapp_number text,                 -- dedicaces / direct studio
  theme_color text,
  is_active boolean not null default true,
  sort_order int not null default 0,
  created_at timestamptz not null default now()
);

-- 2) Cles de configuration additionnelles pour radio_config
-- (la table radio_config existe deja : cles cle/valeur)
-- Exemples a inserer selon vos besoins :
insert into public.radio_config (key, value) values
  ('whatsapp_number', '22370000000')     -- numero WhatsApp du studio (format international sans +)
on conflict (key) do nothing;

-- 3) Securite : lecture publique, ecriture reservee aux admins (service_role)
alter table public.stations enable row level security;

drop policy if exists "stations lisibles par tous" on public.stations;
create policy "stations lisibles par tous"
  on public.stations for select
  to anon, authenticated
  using (is_active = true);

-- 4) Index
create index if not exists stations_active_idx on public.stations (is_active, sort_order);

-- 5) Station initiale : Radio Belekan de Kati
insert into public.stations (name, region, frequency_fm, stream_url, sort_order)
values (
  'Radio Belekan de Kati',
  'Kati',
  null,
  'https://stream.zeno.fm/khzf1fg4muhvv',
  0
)
on conflict do nothing;
