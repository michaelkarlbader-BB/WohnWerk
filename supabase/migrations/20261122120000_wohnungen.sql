-- PROJ-3 Wohnungen (T1)
-- Vier Tabellen: Wohnung, Miteigentümer, Hausgeld-Vorauszahlung, Jahresabrechnung.
-- Zugriffsmodell ADR-001: jede Zeile trägt den Eigentümer, Zugriff nur für ihn, bei
-- eingerichteter 2FA nur mit zweiter Stufe. Kind-Tabellen verweisen über (Wohnung, Eigentümer)
-- auf die Wohnung, damit kein Eintrag an eine fremde Wohnung gehängt werden kann.
-- Beträge in ganzen Cent (bigint). Gespeichert wird eine Wohnung immer als Ganzes über
-- public.save_apartment (eine Transaktion, Versionsprüfung, Aufrufer-Rechte).

-- ---------------------------------------------------------------------------
-- Wohnung
-- ---------------------------------------------------------------------------
create table public.apartments (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  version integer not null default 1 constraint apartments_version_gueltig check (version >= 1),

  -- Allgemein
  name text not null
    constraint apartments_name_gueltig check (char_length(name) between 1 and 50 and name = btrim(name)),
  street text not null
    constraint apartments_street_gueltig check (char_length(street) between 1 and 100 and street = btrim(street)),
  postal_code text not null
    constraint apartments_postal_code_gueltig check (postal_code ~ '^[0-9]{5}$'),
  city text not null
    constraint apartments_city_gueltig check (char_length(city) between 1 and 60 and city = btrim(city)),
  floor text constraint apartments_floor_gueltig check (char_length(floor) between 1 and 50),
  living_area numeric(6, 2)
    constraint apartments_living_area_gueltig check (living_area > 0 and living_area <= 1000),
  rooms numeric(3, 1) constraint apartments_rooms_gueltig check (rooms > 0 and rooms <= 20),
  ownership_fraction text
    constraint apartments_ownership_fraction_gueltig check (char_length(ownership_fraction) between 1 and 30),
  division_plan_no text
    constraint apartments_division_plan_no_gueltig check (char_length(division_plan_no) between 1 and 20),
  parking_storage text
    constraint apartments_parking_storage_gueltig check (char_length(parking_storage) between 1 and 200),
  note text constraint apartments_note_gueltig check (char_length(note) between 1 and 2000),

  -- WEG
  complex_name text constraint apartments_complex_name_gueltig check (char_length(complex_name) between 1 and 100),
  manager_company text
    constraint apartments_manager_company_gueltig check (char_length(manager_company) between 1 and 100),
  manager_contact text
    constraint apartments_manager_contact_gueltig check (char_length(manager_contact) between 1 and 100),
  manager_phone text
    constraint apartments_manager_phone_gueltig check (
      char_length(manager_phone) between 1 and 30 and manager_phone ~ '^[0-9 +()/-]+$'
    ),
  manager_email text
    constraint apartments_manager_email_gueltig check (
      char_length(manager_email) between 3 and 254 and manager_email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'
    ),
  land_court text constraint apartments_land_court_gueltig check (char_length(land_court) between 1 and 60),
  land_register_sheet text
    constraint apartments_land_register_sheet_gueltig check (char_length(land_register_sheet) between 1 and 30),

  -- Kauf & AfA
  purchase_date date,
  handover_date date,
  purchase_price_cents bigint
    constraint apartments_purchase_price_gueltig check (purchase_price_cents between 0 and 99999999999),
  land_share_type text constraint apartments_land_share_type_gueltig check (land_share_type in ('euro', 'prozent')),
  land_share_cents bigint
    constraint apartments_land_share_cents_gueltig check (land_share_cents between 0 and 99999999999),
  land_share_percent numeric(5, 2)
    constraint apartments_land_share_percent_gueltig check (land_share_percent >= 0 and land_share_percent < 100),
  incidental_costs_cents bigint
    constraint apartments_incidental_costs_gueltig check (incidental_costs_cents between 0 and 99999999999),
  -- Obergrenze "aktuelles Jahr + 3" prüft das Schema; hier nur ein fester Rahmen (Prüfregeln müssen unveränderlich sein).
  construction_year integer
    constraint apartments_construction_year_gueltig check (construction_year between 1800 and 2200),
  afa_model text
    constraint apartments_afa_model_gueltig check (afa_model in ('linear_2', 'linear_2_5', 'linear_3', 'degressiv_5a')),
  special_afa_7b boolean not null default false,

  -- Verkauf
  sale_date date,
  sale_price_cents bigint
    constraint apartments_sale_price_gueltig check (sale_price_cents between 0 and 99999999999),

  -- Eigentum
  ownership_type text not null default 'allein'
    constraint apartments_ownership_type_gueltig check (ownership_type in ('allein', 'mit')),
  own_share_percent numeric(5, 2),

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  -- Ziel der zusammengesetzten Verweise der Kind-Tabellen
  constraint apartments_id_owner_key unique (id, owner_id),

  constraint apartments_handover_nach_kauf check (
    handover_date is null or purchase_date is null or handover_date >= purchase_date
  ),
  constraint apartments_verkauf_nach_uebergang check (
    sale_date is null or sale_date >= coalesce(handover_date, purchase_date, sale_date)
  ),
  constraint apartments_verkaufspreis_nur_mit_datum check (sale_price_cents is null or sale_date is not null),
  constraint apartments_grundanteil_passend check (
    (land_share_type is null and land_share_cents is null and land_share_percent is null)
    or (land_share_type = 'euro' and land_share_cents is not null and land_share_percent is null)
    or (land_share_type = 'prozent' and land_share_percent is not null and land_share_cents is null)
  ),
  constraint apartments_grundanteil_unter_kaufpreis check (
    land_share_cents is null or purchase_price_cents is null or land_share_cents < purchase_price_cents
  ),
  constraint apartments_eigener_anteil_passend check (
    (ownership_type = 'allein' and own_share_percent is null)
    or (ownership_type = 'mit' and own_share_percent > 0 and own_share_percent < 100)
  )
);

comment on table public.apartments is 'Wohnungen (PROJ-3). Speichern nur als Ganzes über public.save_apartment.';

-- AC-9: Bezeichnung je Konto eindeutig, ohne Groß-/Kleinschreibung (getrimmt gespeichert).
create unique index apartments_owner_name_key on public.apartments (owner_id, lower(name));

-- ---------------------------------------------------------------------------
-- Miteigentümer
-- ---------------------------------------------------------------------------
create table public.apartment_co_owners (
  id uuid primary key default gen_random_uuid(),
  apartment_id uuid not null,
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null
    constraint apartment_co_owners_name_gueltig check (char_length(name) between 1 and 100 and name = btrim(name)),
  share_percent numeric(5, 2) not null
    constraint apartment_co_owners_share_gueltig check (share_percent > 0 and share_percent < 100),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint apartment_co_owners_apartment_fkey foreign key (apartment_id, owner_id)
    references public.apartments (id, owner_id) on delete cascade
);

create index apartment_co_owners_apartment_idx on public.apartment_co_owners (apartment_id, owner_id);
create index apartment_co_owners_owner_idx on public.apartment_co_owners (owner_id);

-- ---------------------------------------------------------------------------
-- Hausgeld-Vorauszahlung
-- ---------------------------------------------------------------------------
create table public.apartment_fee_advances (
  id uuid primary key default gen_random_uuid(),
  apartment_id uuid not null,
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  valid_from date not null,
  monthly_cents bigint not null
    constraint apartment_fee_advances_monthly_gueltig check (monthly_cents between 0 and 99999999999),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint apartment_fee_advances_apartment_fkey foreign key (apartment_id, owner_id)
    references public.apartments (id, owner_id) on delete cascade,
  -- AC-27: ein Eintrag je Gültig-ab und Wohnung
  constraint apartment_fee_advances_valid_from_key unique (apartment_id, valid_from)
);

create index apartment_fee_advances_apartment_idx on public.apartment_fee_advances (apartment_id, owner_id);
create index apartment_fee_advances_owner_idx on public.apartment_fee_advances (owner_id);

-- ---------------------------------------------------------------------------
-- Jahresabrechnung
-- ---------------------------------------------------------------------------
create table public.apartment_fee_settlements (
  id uuid primary key default gen_random_uuid(),
  apartment_id uuid not null,
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  -- Obergrenze "aktuelles Jahr + 1" prüft das Schema.
  settlement_year integer not null
    constraint apartment_fee_settlements_year_gueltig check (settlement_year between 1990 and 2200),
  result text not null
    constraint apartment_fee_settlements_result_gueltig check (result in ('nachzahlung', 'rueckzahlung')),
  amount_cents bigint not null
    constraint apartment_fee_settlements_amount_gueltig check (amount_cents between 0 and 99999999999),
  payment_date date,
  reserve_cents bigint
    constraint apartment_fee_settlements_reserve_gueltig check (reserve_cents between 0 and 99999999999),
  allocable_cents bigint
    constraint apartment_fee_settlements_allocable_gueltig check (allocable_cents between 0 and 99999999999),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint apartment_fee_settlements_apartment_fkey foreign key (apartment_id, owner_id)
    references public.apartments (id, owner_id) on delete cascade,
  -- AC-27: eine Abrechnung je Jahr und Wohnung
  constraint apartment_fee_settlements_year_key unique (apartment_id, settlement_year)
);

create index apartment_fee_settlements_apartment_idx on public.apartment_fee_settlements (apartment_id, owner_id);
create index apartment_fee_settlements_owner_idx on public.apartment_fee_settlements (owner_id);

-- ---------------------------------------------------------------------------
-- Zeitstempel, Rechte, Zugriffsregeln (alle vier Tabellen gleich)
-- ---------------------------------------------------------------------------
do $$
declare
  t text;
begin
  foreach t in array array['apartments', 'apartment_co_owners', 'apartment_fee_advances', 'apartment_fee_settlements']
  loop
    execute format(
      'create trigger %1$s_set_updated_at before update on public.%1$I
         for each row execute function private.set_updated_at()', t);

    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on table public.%I from anon, authenticated', t);
    execute format('grant select, insert, update, delete on table public.%I to authenticated', t);

    execute format(
      'create policy "%1$s: eigene lesen" on public.%1$I for select to authenticated
         using ((select auth.uid()) = owner_id)', t);
    execute format(
      'create policy "%1$s: eigene anlegen" on public.%1$I for insert to authenticated
         with check ((select auth.uid()) = owner_id)', t);
    execute format(
      'create policy "%1$s: eigene aendern" on public.%1$I for update to authenticated
         using ((select auth.uid()) = owner_id) with check ((select auth.uid()) = owner_id)', t);
    execute format(
      'create policy "%1$s: eigene loeschen" on public.%1$I for delete to authenticated
         using ((select auth.uid()) = owner_id)', t);
    execute format(
      'create policy "%1$s: zweite Stufe bei eingerichteter 2FA" on public.%1$I as restrictive
         for all to authenticated
         using ((select private.zweite_stufe_erfuellt()))
         with check ((select private.zweite_stufe_erfuellt()))', t);
  end loop;
end;
$$;

-- ---------------------------------------------------------------------------
-- Wohnung als Ganzes speichern (AC-16, AC-24, AC-27, AC-30, AC-34, EC-1, EC-2, EC-6)
-- ---------------------------------------------------------------------------
-- p_neu:   true = anlegen (ID vergibt der Browser), false = ändern
-- p_version: beim Ändern die Version, die der Nutzer geöffnet hat
-- p_daten: Felder der Wohnung, Schlüssel = Spaltennamen; fehlend oder null = kein Wert
-- p_miteigentuemer / p_vorauszahlungen / p_abrechnungen: vollständige Listen (JSON-Arrays)
-- Ergebnis: {"ergebnis": "ok", "version": n} oder {"ergebnis": "<code>"} mit
--   konflikt | nicht_gefunden | bezeichnung_vergeben | eintrag_doppelt | anteile_ungleich_100 | ungueltig
-- Läuft mit den Rechten des Aufrufers: die Zugriffsregeln gelten auch hier.
create function public.save_apartment(
  p_neu boolean,
  p_id uuid,
  p_version integer,
  p_daten jsonb,
  p_miteigentuemer jsonb,
  p_vorauszahlungen jsonb,
  p_abrechnungen jsonb
)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_w public.apartments;
  v_version integer;
  v_summe numeric;
  v_constraint text;
begin
  if v_uid is null then
    raise exception 'nicht_angemeldet' using errcode = '28000';
  end if;

  if p_id is null or jsonb_typeof(p_daten) is distinct from 'object'
     or jsonb_typeof(coalesce(p_miteigentuemer, '[]'::jsonb)) <> 'array'
     or jsonb_typeof(coalesce(p_vorauszahlungen, '[]'::jsonb)) <> 'array'
     or jsonb_typeof(coalesce(p_abrechnungen, '[]'::jsonb)) <> 'array' then
    return jsonb_build_object('ergebnis', 'ungueltig');
  end if;

  begin
    -- Felder aus p_daten (Schlüssel = Spaltennamen). Leere Texte verletzen die Prüfregeln:
    -- "kein Wert" kommt als null (AC-34). Eigentümer, Version, Zeitstempel nie vom Aufrufer.
    v_w := jsonb_populate_record(null::public.apartments, p_daten);
    v_w.special_afa_7b := coalesce(v_w.special_afa_7b, false);
    v_w.ownership_type := coalesce(v_w.ownership_type, 'allein');

    if p_neu then
      -- EC-2: dieselbe Anlage noch einmal (Doppelklick, wiederholte Anfrage) → Erfolg ohne Änderung.
      select a.version into v_version from public.apartments a where a.id = p_id;
      if found then
        if v_version = 1 then
          return jsonb_build_object('ergebnis', 'ok', 'version', 1);
        end if;
        return jsonb_build_object('ergebnis', 'konflikt');
      end if;

      -- Eine unsichtbare fremde Zeile mit dieser ID endet als Schlüsselverletzung → ungueltig.
      insert into public.apartments (
        id, owner_id, version,
        name, street, postal_code, city, floor, living_area, rooms, ownership_fraction,
        division_plan_no, parking_storage, note,
        complex_name, manager_company, manager_contact, manager_phone, manager_email,
        land_court, land_register_sheet,
        purchase_date, handover_date, purchase_price_cents, land_share_type, land_share_cents,
        land_share_percent, incidental_costs_cents, construction_year, afa_model, special_afa_7b,
        sale_date, sale_price_cents, ownership_type, own_share_percent
      ) values (
        p_id, v_uid, 1,
        v_w.name, v_w.street, v_w.postal_code, v_w.city, v_w.floor, v_w.living_area, v_w.rooms,
        v_w.ownership_fraction, v_w.division_plan_no, v_w.parking_storage, v_w.note,
        v_w.complex_name, v_w.manager_company, v_w.manager_contact, v_w.manager_phone,
        v_w.manager_email, v_w.land_court, v_w.land_register_sheet,
        v_w.purchase_date, v_w.handover_date, v_w.purchase_price_cents, v_w.land_share_type,
        v_w.land_share_cents, v_w.land_share_percent, v_w.incidental_costs_cents,
        v_w.construction_year, v_w.afa_model, v_w.special_afa_7b,
        v_w.sale_date, v_w.sale_price_cents, v_w.ownership_type, v_w.own_share_percent
      );
      v_version := 1;
    else
      -- AC-30 / EC-1: Zeile sperren, dann Version vergleichen. Weg (oder fremd) → nicht gefunden;
      -- es entsteht nie eine neue Wohnung.
      select a.version into v_version from public.apartments a where a.id = p_id for update;
      if not found then
        return jsonb_build_object('ergebnis', 'nicht_gefunden');
      end if;
      if v_version is distinct from p_version then
        return jsonb_build_object('ergebnis', 'konflikt');
      end if;

      update public.apartments a set
        version = a.version + 1,
        name = v_w.name, street = v_w.street, postal_code = v_w.postal_code, city = v_w.city,
        floor = v_w.floor, living_area = v_w.living_area, rooms = v_w.rooms,
        ownership_fraction = v_w.ownership_fraction, division_plan_no = v_w.division_plan_no,
        parking_storage = v_w.parking_storage, note = v_w.note,
        complex_name = v_w.complex_name, manager_company = v_w.manager_company,
        manager_contact = v_w.manager_contact, manager_phone = v_w.manager_phone,
        manager_email = v_w.manager_email, land_court = v_w.land_court,
        land_register_sheet = v_w.land_register_sheet,
        purchase_date = v_w.purchase_date, handover_date = v_w.handover_date,
        purchase_price_cents = v_w.purchase_price_cents, land_share_type = v_w.land_share_type,
        land_share_cents = v_w.land_share_cents, land_share_percent = v_w.land_share_percent,
        incidental_costs_cents = v_w.incidental_costs_cents,
        construction_year = v_w.construction_year, afa_model = v_w.afa_model,
        special_afa_7b = v_w.special_afa_7b,
        sale_date = v_w.sale_date, sale_price_cents = v_w.sale_price_cents,
        ownership_type = v_w.ownership_type, own_share_percent = v_w.own_share_percent
      where a.id = p_id
      returning a.version into v_version;
    end if;

    -- Einträge: die Listen sind vollständig. Entfernte verschwinden (AC-34), der Rest wird neu geschrieben.
    delete from public.apartment_co_owners c where c.apartment_id = p_id;
    delete from public.apartment_fee_advances f where f.apartment_id = p_id;
    delete from public.apartment_fee_settlements s where s.apartment_id = p_id;

    -- EC-6: bei Alleineigentum gibt es keine Miteigentümer (die Oberfläche hat vorher gefragt).
    if v_w.ownership_type = 'mit' then
      insert into public.apartment_co_owners (id, apartment_id, owner_id, name, share_percent)
      select coalesce(r.id, gen_random_uuid()), p_id, v_uid, r.name, r.share_percent
      from jsonb_populate_recordset(null::public.apartment_co_owners, coalesce(p_miteigentuemer, '[]'::jsonb)) r;

      -- AC-24: eigener Anteil + Miteigentümer = genau 100 %.
      select coalesce(sum(c.share_percent), 0) into v_summe
      from public.apartment_co_owners c where c.apartment_id = p_id;
      if v_w.own_share_percent + v_summe <> 100 then
        raise exception 'anteile_ungleich_100';
      end if;
    end if;

    insert into public.apartment_fee_advances (id, apartment_id, owner_id, valid_from, monthly_cents)
    select coalesce(r.id, gen_random_uuid()), p_id, v_uid, r.valid_from, r.monthly_cents
    from jsonb_populate_recordset(null::public.apartment_fee_advances, coalesce(p_vorauszahlungen, '[]'::jsonb)) r;

    insert into public.apartment_fee_settlements (
      id, apartment_id, owner_id, settlement_year, result, amount_cents, payment_date,
      reserve_cents, allocable_cents
    )
    select
      coalesce(r.id, gen_random_uuid()), p_id, v_uid, r.settlement_year, r.result, r.amount_cents,
      r.payment_date, r.reserve_cents, r.allocable_cents
    from jsonb_populate_recordset(null::public.apartment_fee_settlements, coalesce(p_abrechnungen, '[]'::jsonb)) r;

    return jsonb_build_object('ergebnis', 'ok', 'version', v_version);

  -- Jede Ablehnung macht alle Änderungen dieses Blocks rückgängig.
  exception
    when unique_violation then
      get stacked diagnostics v_constraint = constraint_name;
      if v_constraint = 'apartments_owner_name_key' then
        return jsonb_build_object('ergebnis', 'bezeichnung_vergeben');
      elsif v_constraint in ('apartment_fee_advances_valid_from_key', 'apartment_fee_settlements_year_key') then
        return jsonb_build_object('ergebnis', 'eintrag_doppelt');
      end if;
      return jsonb_build_object('ergebnis', 'ungueltig');
    when integrity_constraint_violation or data_exception or insufficient_privilege then
      return jsonb_build_object('ergebnis', 'ungueltig');
    when raise_exception then
      if sqlerrm = 'anteile_ungleich_100' then
        return jsonb_build_object('ergebnis', 'anteile_ungleich_100');
      end if;
      raise;
  end;
end;
$$;

revoke all on function public.save_apartment(boolean, uuid, integer, jsonb, jsonb, jsonb, jsonb) from public, anon;
grant execute on function public.save_apartment(boolean, uuid, integer, jsonb, jsonb, jsonb, jsonb) to authenticated;
