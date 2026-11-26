-- PROJ-4 Abschreibungsplan: sechs zusätzliche Angaben an der Wohnung (design.md → Datenmodell).
-- Der Plan selbst wird nie gespeichert. Prüfregeln sind die zweite Linie hinter dem Schema; Regeln,
-- die vom aktuellen Jahr oder vom AfA-Beginn abhängen, prüft nur das Schema (Prüfregeln müssen
-- unveränderlich sein). Zugriff, 2FA und Löschen gelten unverändert über apartments (ADR-001).

alter table public.apartments
  add column acquisition_type text not null default 'kauf'
    constraint apartments_acquisition_type_gueltig check (acquisition_type in ('kauf', 'herstellung')),
  add column completion_date date
    constraint apartments_completion_date_gueltig check (
      extract(year from completion_date) between 1800 and 2200
    ),
  add column building_basis_cents bigint
    constraint apartments_building_basis_gueltig check (building_basis_cents between 1 and 99999999999),
  add column building_application_date date
    constraint apartments_building_application_date_gueltig check (
      extract(year from building_application_date) between 1800 and 2200
    ),
  add column construction_start_date date
    constraint apartments_construction_start_date_gueltig check (
      extract(year from construction_start_date) between 1800 and 2200
    ),
  add column linear_switch_year integer
    constraint apartments_linear_switch_year_gueltig check (linear_switch_year between 1800 and 2200);

-- Bedingte Felder nur unter ihrer Bedingung (AC-4) und Datum-Reihenfolgen (AC-3), soweit gesetzt.
alter table public.apartments
  add constraint apartments_completion_nur_herstellung check (
    completion_date is null or acquisition_type = 'herstellung'
  ),
  add constraint apartments_building_application_nur_7b check (
    building_application_date is null or special_afa_7b
  ),
  add constraint apartments_construction_start_nur_degressiv_herstellung check (
    construction_start_date is null or (afa_model = 'degressiv_5a' and acquisition_type = 'herstellung')
  ),
  add constraint apartments_linear_switch_nur_degressiv check (
    linear_switch_year is null or afa_model = 'degressiv_5a'
  ),
  add constraint apartments_bauantrag_vor_baubeginn check (
    building_application_date is null or construction_start_date is null
    or building_application_date <= construction_start_date
  ),
  add constraint apartments_baubeginn_vor_fertigstellung check (
    construction_start_date is null or completion_date is null or construction_start_date <= completion_date
  ),
  add constraint apartments_bauantrag_vor_fertigstellung check (
    building_application_date is null or completion_date is null or building_application_date <= completion_date
  );

-- save_apartment: Spaltenlisten um die sechs Spalten erweitert, sonst unverändert gegenüber
-- 20261123120000_wohnung_wiederholung.sql (gleiche Signatur, Aufrufer-Rechte).
create or replace function public.save_apartment(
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
  v_anlegen boolean;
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
    v_w.acquisition_type := coalesce(v_w.acquisition_type, 'kauf');

    if p_neu then
      -- EC-2 / BUG-2: dieselbe Anlage noch einmal (Doppelklick, Wiederholung nach verlorener
      -- Antwort). Unverändert seit dem Anlegen (Version 1) → die Eingaben der Wiederholung werden
      -- als Änderung gespeichert, es bleibt eine Wohnung. Inzwischen geändert → Konflikt.
      select a.version into v_version from public.apartments a where a.id = p_id for update;
      v_anlegen := not found;
      if not v_anlegen and v_version is distinct from 1 then
        return jsonb_build_object('ergebnis', 'konflikt');
      end if;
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
      v_anlegen := false;
    end if;

    if v_anlegen then
      -- Eine unsichtbare fremde Zeile mit dieser ID endet als Schlüsselverletzung → ungueltig.
      insert into public.apartments (
        id, owner_id, version,
        name, street, postal_code, city, floor, living_area, rooms, ownership_fraction,
        division_plan_no, parking_storage, note,
        complex_name, manager_company, manager_contact, manager_phone, manager_email,
        land_court, land_register_sheet,
        purchase_date, handover_date, purchase_price_cents, land_share_type, land_share_cents,
        land_share_percent, incidental_costs_cents, construction_year, afa_model, special_afa_7b,
        sale_date, sale_price_cents, ownership_type, own_share_percent,
        acquisition_type, completion_date, building_basis_cents, building_application_date,
        construction_start_date, linear_switch_year
      ) values (
        p_id, v_uid, 1,
        v_w.name, v_w.street, v_w.postal_code, v_w.city, v_w.floor, v_w.living_area, v_w.rooms,
        v_w.ownership_fraction, v_w.division_plan_no, v_w.parking_storage, v_w.note,
        v_w.complex_name, v_w.manager_company, v_w.manager_contact, v_w.manager_phone,
        v_w.manager_email, v_w.land_court, v_w.land_register_sheet,
        v_w.purchase_date, v_w.handover_date, v_w.purchase_price_cents, v_w.land_share_type,
        v_w.land_share_cents, v_w.land_share_percent, v_w.incidental_costs_cents,
        v_w.construction_year, v_w.afa_model, v_w.special_afa_7b,
        v_w.sale_date, v_w.sale_price_cents, v_w.ownership_type, v_w.own_share_percent,
        v_w.acquisition_type, v_w.completion_date, v_w.building_basis_cents,
        v_w.building_application_date, v_w.construction_start_date, v_w.linear_switch_year
      );
      v_version := 1;
    else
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
        ownership_type = v_w.ownership_type, own_share_percent = v_w.own_share_percent,
        acquisition_type = v_w.acquisition_type, completion_date = v_w.completion_date,
        building_basis_cents = v_w.building_basis_cents,
        building_application_date = v_w.building_application_date,
        construction_start_date = v_w.construction_start_date,
        linear_switch_year = v_w.linear_switch_year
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
