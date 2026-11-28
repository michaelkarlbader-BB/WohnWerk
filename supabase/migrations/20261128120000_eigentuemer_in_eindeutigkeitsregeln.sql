-- PROJ-6 BUG-1/BUG-2 (mit den zwei Hausgeld-Regeln aus PROJ-3): Eigentümer in die Ausschluss- und
-- Eindeutigkeitsregeln aufnehmen.
--
-- Problem: Diese Regeln verglichen nur Wohnung bzw. Vertrag (ohne owner_id) und werden sofort
-- geprüft, der Verweis über (ID, Eigentümer) erst am Ende der Anweisung. Ein fremdes Konto bekam so
-- bei einer belegten Zeit / einem vorhandenen Eintrag eine andere Fehlermeldung (23P01 / 23505) als
-- bei einer freien (23503) – ein Belegungs- bzw. Existenz-Orakel über fremde Daten (SEC-03, AC-35,
-- AC-36, design.md "kein Existenz-Orakel").
--
-- Lösung: owner_id wird Teil jeder Regel. Die Zugriffsregeln erzwingen owner_id = Aufrufer, also
-- vergleicht jede Regel nur noch mit eigenen Zeilen; der fremde Fall endet am Verweis (23503) wie
-- eine unbekannte ID. Fachlich ändert sich nichts: Wohnung bzw. Vertrag bestimmen den Eigentümer
-- eindeutig (zusammengesetzte Verweise), die Regeln gelten also wie bisher je Wohnung bzw. Vertrag.
-- Die Namen bleiben gleich – save_apartment (PROJ-3 AC-27) und save_lease erkennen sie am Namen.
-- Die ausgelieferte Migration 20261127130000_mietvertraege.sql bleibt unverändert (Dev hat sie).

-- Überschneidungssperre der Vermietungszeiträume (BUG-1)
alter table public.leases
  drop constraint leases_keine_ueberschneidung,
  add constraint leases_keine_ueberschneidung exclude using gist (
    apartment_id with =,
    owner_id with =,
    daterange(coalesce(let_from, start_date), coalesce(let_until, end_date), '[]') with &&
  );

-- Je Vertrag höchstens eine Kaltmiete, eine Betriebs- und eine Heizkostenzeile (BUG-2)
drop index public.lease_rent_items_einmal_je_art;
create unique index lease_rent_items_einmal_je_art on public.lease_rent_items (lease_id, owner_id, kind)
  where kind <> 'zuschlag';

-- Jeder Mieter höchstens einmal je Vertrag (BUG-2)
alter table public.lease_tenants
  drop constraint lease_tenants_pkey,
  add constraint lease_tenants_pkey primary key (lease_id, tenant_id, owner_id);

-- Hausgeld: ein Eintrag je Gültig-ab und Wohnung, eine Abrechnung je Jahr und Wohnung (PROJ-3 AC-27)
alter table public.apartment_fee_advances
  drop constraint apartment_fee_advances_valid_from_key,
  add constraint apartment_fee_advances_valid_from_key unique (apartment_id, owner_id, valid_from);

alter table public.apartment_fee_settlements
  drop constraint apartment_fee_settlements_year_key,
  add constraint apartment_fee_settlements_year_key unique (apartment_id, owner_id, settlement_year);

-- ---------------------------------------------------------------------------
-- save_lease: unverändert gegenüber 20261127130000_mietvertraege.sql bis auf das Konfliktziel der
-- Mieterzuordnungen, das dem neuen Primärschlüssel (lease_id, tenant_id, owner_id) folgen muss.
-- ---------------------------------------------------------------------------
create or replace function public.save_lease(
  p_neu boolean,
  p_id uuid,
  p_version integer,
  p_daten jsonb,
  p_mieter jsonb,
  p_bestandteile jsonb
)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_l public.leases;
  v_version integer;
  v_anlegen boolean;
  v_mieter uuid[];
  v_fehlende uuid[];
  v_treffer jsonb;
  v_constraint text;
begin
  if v_uid is null then
    raise exception 'nicht_angemeldet' using errcode = '28000';
  end if;

  if p_id is null
     or jsonb_typeof(p_daten) is distinct from 'object'
     or jsonb_typeof(p_mieter) is distinct from 'array'
     or jsonb_typeof(p_bestandteile) is distinct from 'array' then
    return jsonb_build_object('ergebnis', 'ungueltig');
  end if;

  begin
    -- Felder aus p_daten. Leere Texte verletzen die Prüfregeln: "kein Wert" kommt als null (AC-38).
    -- Eigentümer, Version und Zeitstempel kommen nie vom Aufrufer.
    v_l := jsonb_populate_record(null::public.leases, p_daten);
    v_l.lease_type := coalesce(v_l.lease_type, 'standard');

    -- Ungültige UUIDs enden als data_exception → ungueltig.
    select coalesce(array_agg(x.e::uuid order by x.o), '{}')
      into v_mieter
      from jsonb_array_elements_text(p_mieter) with ordinality as x(e, o);

    -- Mindestens ein Mieter, keiner doppelt (AC-8, AC-11); genau eine Kaltmiete (AC-8, AC-13).
    if cardinality(v_mieter) = 0
       or cardinality(v_mieter) <> (select count(distinct m) from unnest(v_mieter) m) then
      return jsonb_build_object('ergebnis', 'ungueltig');
    end if;
    if (select count(*) from jsonb_array_elements(p_bestandteile) b where b ->> 'kind' = 'kaltmiete') <> 1 then
      return jsonb_build_object('ergebnis', 'ungueltig');
    end if;

    if p_neu then
      -- EC-2: dieselbe Anlage noch einmal (Doppelklick, Wiederholung nach verlorener Antwort).
      -- Unverändert seit dem Anlegen (Version 1) → Eingaben der Wiederholung als Änderung
      -- speichern, es bleibt ein Vertrag (Regel aus PROJ-3 BUG-2). Inzwischen geändert → Konflikt.
      select l.version into v_version from public.leases l where l.id = p_id for update;
      v_anlegen := not found;
      if not v_anlegen and v_version is distinct from 1 then
        return jsonb_build_object('ergebnis', 'konflikt');
      end if;
    else
      -- AC-33 / EC-1: Zeile sperren, dann Version vergleichen. Weg (oder fremd) → nicht gefunden;
      -- es entsteht nie ein neuer Vertrag.
      select l.version into v_version from public.leases l where l.id = p_id for update;
      if not found then
        return jsonb_build_object('ergebnis', 'nicht_gefunden');
      end if;
      if v_version is distinct from p_version then
        return jsonb_build_object('ergebnis', 'konflikt');
      end if;
      v_anlegen := false;
    end if;

    -- EC-5 / AC-36: Wohnung und Mieter müssen für den Aufrufer sichtbar sein; fremd und nicht
    -- vorhanden sind ununterscheidbar.
    perform 1 from public.apartments a where a.id = v_l.apartment_id;
    if not found then
      return jsonb_build_object('ergebnis', 'wohnung_fehlt');
    end if;

    select coalesce(array_agg(m), '{}') into v_fehlende
      from unnest(v_mieter) m
      where not exists (select 1 from public.tenants t where t.id = m);
    if cardinality(v_fehlende) > 0 then
      return jsonb_build_object('ergebnis', 'mieter_fehlt', 'mieter', to_jsonb(v_fehlende));
    end if;

    -- AC-24: überschneidender eigener Vertrag derselben Wohnung (außer diesem). Die Sperre an der
    -- Tabelle entscheidet zusätzlich im Wettlauf (Behandlung unten).
    v_treffer := private.mietvertrag_ueberschneidung(
      v_l.apartment_id, p_id, coalesce(v_l.let_from, v_l.start_date), coalesce(v_l.let_until, v_l.end_date)
    );
    if v_treffer is not null then
      return v_treffer;
    end if;

    if v_anlegen then
      -- Eine unsichtbare fremde Zeile mit dieser ID endet als Schlüsselverletzung → ungueltig.
      insert into public.leases (
        id, owner_id, version, apartment_id,
        start_date, end_date, let_from, let_until,
        lease_type, index_base_month, index_base_value,
        deposit_cents, deposit_type, deposit_received_on, deposit_account,
        deposit_returned_on, deposit_returned_cents, note
      ) values (
        p_id, v_uid, 1, v_l.apartment_id,
        v_l.start_date, v_l.end_date, v_l.let_from, v_l.let_until,
        v_l.lease_type, v_l.index_base_month, v_l.index_base_value,
        v_l.deposit_cents, v_l.deposit_type, v_l.deposit_received_on, v_l.deposit_account,
        v_l.deposit_returned_on, v_l.deposit_returned_cents, v_l.note
      );
      v_version := 1;
    else
      -- Immer alle Felder schreiben: geleerte Angaben sind danach weg (AC-38, EC-9).
      update public.leases l set
        version = l.version + 1,
        apartment_id = v_l.apartment_id,
        start_date = v_l.start_date, end_date = v_l.end_date,
        let_from = v_l.let_from, let_until = v_l.let_until,
        lease_type = v_l.lease_type,
        index_base_month = v_l.index_base_month, index_base_value = v_l.index_base_value,
        deposit_cents = v_l.deposit_cents, deposit_type = v_l.deposit_type,
        deposit_received_on = v_l.deposit_received_on, deposit_account = v_l.deposit_account,
        deposit_returned_on = v_l.deposit_returned_on, deposit_returned_cents = v_l.deposit_returned_cents,
        note = v_l.note
      where l.id = p_id
      returning l.version into v_version;
    end if;

    -- Bestandteile: vollständige Liste, wird ersetzt; mitgeschickte IDs bleiben erhalten (für PROJ-7).
    delete from public.lease_rent_items r where r.lease_id = p_id;
    insert into public.lease_rent_items (id, lease_id, owner_id, kind, label, monthly_cents, flat_rate, position)
    select
      coalesce(r.id, gen_random_uuid()), p_id, v_uid, r.kind, r.label, r.monthly_cents,
      coalesce(r.flat_rate, false), coalesce(r.position, 0)
    from jsonb_populate_recordset(null::public.lease_rent_items, p_bestandteile) r;

    -- Mieterzuordnungen abgleichen: entfernte löschen (AC-38), neue anlegen, Reihenfolge setzen.
    -- Unveränderte Zeilen bleiben stehen und lösen keine erneute Verweisprüfung aus.
    delete from public.lease_tenants lt where lt.lease_id = p_id and lt.tenant_id <> all (v_mieter);
    insert into public.lease_tenants (lease_id, tenant_id, owner_id, position)
    select p_id, u.m, v_uid, (u.o - 1)::integer
    from unnest(v_mieter) with ordinality as u(m, o)
    on conflict (lease_id, tenant_id, owner_id) do update
      set position = excluded.position
      where public.lease_tenants.position is distinct from excluded.position;

    return jsonb_build_object('ergebnis', 'ok', 'version', v_version);

  -- Jede Ablehnung macht alle Änderungen dieses Blocks rückgängig.
  exception
    when exclusion_violation then
      -- EC-4: Wettlauf – ein anderer Vorgang hat inzwischen einen überschneidenden Vertrag
      -- gespeichert. Erneut suchen, damit die Meldung den anderen Vertrag nennt.
      v_treffer := private.mietvertrag_ueberschneidung(
        v_l.apartment_id, p_id, coalesce(v_l.let_from, v_l.start_date), coalesce(v_l.let_until, v_l.end_date)
      );
      return coalesce(v_treffer, jsonb_build_object('ergebnis', 'ungueltig'));
    when foreign_key_violation then
      -- EC-6: Wohnung bzw. Mieter wurde gerade gelöscht.
      get stacked diagnostics v_constraint = constraint_name;
      if v_constraint = 'leases_apartment_fkey' then
        return jsonb_build_object('ergebnis', 'wohnung_fehlt');
      elsif v_constraint = 'lease_tenants_tenant_fkey' then
        select coalesce(array_agg(m), '{}') into v_fehlende
          from unnest(v_mieter) m
          where not exists (select 1 from public.tenants t where t.id = m);
        return jsonb_build_object('ergebnis', 'mieter_fehlt', 'mieter', to_jsonb(v_fehlende));
      end if;
      return jsonb_build_object('ergebnis', 'ungueltig');
    when integrity_constraint_violation or data_exception or insufficient_privilege then
      return jsonb_build_object('ergebnis', 'ungueltig');
  end;
end;
$$;
