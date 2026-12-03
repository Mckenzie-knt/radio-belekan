-- Migration : coordonnees de la page Contact editables depuis l'espace admin
-- A executer dans Supabase Dashboard > SQL Editor
-- Date : 2026-12-03
-- radio_config est deja lisible publiquement et inscriptible/modifiable par les admins
-- (voir migration 20260308131533, policies "Admins can insert/update radio config").

insert into public.radio_config (key, value) values
  ('contact_email', 'contact@radiobelekandekati.com'),
  ('contact_phone', '+223 XX XX XX XX'),
  ('contact_address', 'Kati, Mali'),
  ('contact_hours', 'Notre équipe est disponible du lundi au vendredi, de 8h à 18h (GMT). Nous répondons généralement sous 24 heures.')
on conflict (key) do nothing;
