-- PROJ-4: Korrektur der Prüfregeln aus 20261126120000_abschreibung.sql. Ohne AfA-Modell ergab
-- "afa_model = 'degressiv_5a'" NULL, und eine Prüfregel mit Ergebnis NULL lässt den Wert durch –
-- Baubeginn und Wechseljahr waren dann ohne degressives Modell speicherbar. "is not distinct from"
-- ergibt bei NULL falsch.
alter table public.apartments
  drop constraint apartments_construction_start_nur_degressiv_herstellung,
  drop constraint apartments_linear_switch_nur_degressiv;

alter table public.apartments
  add constraint apartments_construction_start_nur_degressiv_herstellung check (
    construction_start_date is null
    or (afa_model is not distinct from 'degressiv_5a' and acquisition_type = 'herstellung')
  ),
  add constraint apartments_linear_switch_nur_degressiv check (
    linear_switch_year is null or afa_model is not distinct from 'degressiv_5a'
  );
