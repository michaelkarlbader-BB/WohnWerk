-- PROJ-6 Mietverträge (T1)
-- Drei Tabellen: Mietvertrag (mit Kaution), Mietbestandteil, Vertragspartei (Mieter je Vertrag).
-- Zugriffsmodell ADR-001: jede Zeile trägt den Eigentümer, Zugriff nur für ihn, bei eingerichteter
-- 2FA nur mit zweiter Stufe. Alle Verweise laufen über das Paar (ID, Eigentümer): ein Vertrag an
-- einer fremden Wohnung oder mit einem fremden Mieter ist in der Datenbank unmöglich.
-- Beträge in ganzen Cent (bigint), Indexstand in Zehnteln. Alle Feldregeln stehen zusätzlich als
-- Prüfregeln in den Tabellen (zweite Linie hinter dem Schema, Lehre aus PROJ-3 BUG-8).
--
-- Zwei Garantien der Datenbank:
-- * Überschneidungssperre: je Wohnung überschneiden sich die Vermietungszeiträume zweier Verträge
--   an keinem Tag – auch nicht bei zwei gleichzeitigen Speichervorgängen (AC-24, EC-4).
-- * Löschschutz: Wohnung und Mieter mit Vertrag lassen sich nicht löschen (AC-29, AC-32, EC-6).
--   Die Verweise sind NO ACTION, nicht RESTRICT: die Prüfung läuft am Ende der Anweisung. Die
--   Kontolöschung (ein DELETE auf auth.users) löscht über das Mitlöschen am Eigentümer zuerst
--   alles, die Prüfung findet danach keine Verträge mehr und blockiert nicht (AC-37).
-- Gespeichert wird ein Vertrag immer als Ganzes über public.save_lease (eine Transaktion,
-- Versionsprüfung, Aufrufer-Rechte).

create extension if not exists btree_gist with schema extensions;

-- Ziel des Verweises aus lease_tenants (Mieter + Eigentümer), kein Verhaltensunterschied für PROJ-5.
alter table public.tenants add constraint tenants_id_owner_key unique (id, owner_id);

-- ---------------------------------------------------------------------------
-- Mietvertrag
-- ---------------------------------------------------------------------------
create table public.leases (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  version integer not null default 1 constraint leases_version_gueltig check (version >= 1),

  apartment_id uuid not null,

  -- Laufzeit und eigener Vermietungszeitraum (AC-10, AC-16)
  start_date date not null,
  end_date date,
  let_from date,
  let_until date,

  -- Vertragsart; Index-Felder nur bei Indexmiete (AC-12, AC-22, EC-9)
  lease_type text not null default 'standard'
    constraint leases_lease_type_gueltig check (lease_type in ('standard', 'staffel', 'index')),
  index_base_month date
    constraint leases_index_base_month_gueltig check (index_base_month = date_trunc('month', index_base_month)::date),
  index_base_value integer
    constraint leases_index_base_value_gueltig check (index_base_value between 1 and 99999),

  -- Kaution (AC-15, AC-23)
  deposit_cents bigint
    constraint leases_deposit_cents_gueltig check (deposit_cents between 0 and 99999999),
  deposit_type text
    constraint leases_deposit_type_gueltig check (deposit_type in ('bar', 'kautionskonto', 'buergschaft')),
  deposit_received_on date,
  deposit_account text
    constraint leases_deposit_account_gueltig check (
      char_length(deposit_account) between 1 and 200 and deposit_account = btrim(deposit_account)
    ),
  deposit_returned_on date,
  deposit_returned_cents bigint
    constraint leases_deposit_returned_cents_gueltig check (deposit_returned_cents between 0 and 99999999),

  note text constraint leases_note_gueltig check (char_length(note) between 1 and 1000),

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  -- Ziel der zusammengesetzten Verweise der Kind-Tabellen
  constraint leases_id_owner_key unique (id, owner_id),

  -- Löschschutz der Wohnung (NO ACTION = Prüfung am Ende der Anweisung, siehe Kopf)
  constraint leases_apartment_fkey foreign key (apartment_id, owner_id)
    references public.apartments (id, owner_id),

  -- AC-20: Datumsreihenfolgen
  constraint leases_ende_nach_beginn check (end_date is null or end_date >= start_date),
  constraint leases_vermietet_ab_im_vertrag check (
    let_from is null or (let_from >= start_date and (end_date is null or let_from <= end_date))
  ),
  constraint leases_vermietet_bis_im_vertrag check (
    let_until is null
    or ((end_date is null or let_until <= end_date) and let_until >= coalesce(let_from, start_date))
  ),
  constraint leases_kaution_rueckzahlung_nach_eingang check (
    deposit_returned_on is null or deposit_received_on is null or deposit_returned_on >= deposit_received_on
  ),

  -- AC-22 / EC-9: Index-Paar, nur bei Indexmiete
  constraint leases_index_paar check ((index_base_month is null) = (index_base_value is null)),
  constraint leases_index_nur_bei_indexmiete check (lease_type = 'index' or index_base_month is null),

  -- AC-23: Rückzahlung nur mit Datum und Betrag zusammen
  constraint leases_rueckzahlung_paar check ((deposit_returned_on is null) = (deposit_returned_cents is null)),

  -- AC-24 / EC-4 / EC-8: Überschneidungssperre über den Vermietungszeitraum (beide Tage
  -- einschließlich, kein Ende = unbegrenzt)
  constraint leases_keine_ueberschneidung exclude using gist (
    apartment_id with =,
    daterange(coalesce(let_from, start_date), coalesce(let_until, end_date), '[]') with &&
  )
);

comment on table public.leases is 'Mietverträge (PROJ-6). Speichern nur als Ganzes über public.save_lease.';

create index leases_owner_idx on public.leases (owner_id);
create index leases_apartment_idx on public.leases (apartment_id, owner_id);

-- ---------------------------------------------------------------------------
-- Mietbestandteil – die Miete ab Vermietungsbeginn; spätere Werte bringt PROJ-7
-- ---------------------------------------------------------------------------
create table public.lease_rent_items (
  id uuid primary key default gen_random_uuid(),
  lease_id uuid not null,
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  kind text not null
    constraint lease_rent_items_kind_gueltig check (kind in ('kaltmiete', 'betriebskosten', 'heizkosten', 'zuschlag')),
  label text
    constraint lease_rent_items_label_gueltig check (char_length(label) between 1 and 50 and label = btrim(label)),
  monthly_cents bigint not null
    constraint lease_rent_items_monthly_cents_gueltig check (monthly_cents between 0 and 9999999),
  flat_rate boolean not null default false,
  position integer not null default 0 constraint lease_rent_items_position_gueltig check (position >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint lease_rent_items_lease_fkey foreign key (lease_id, owner_id)
    references public.leases (id, owner_id) on delete cascade,
  -- AC-19: Kaltmiete > 0, alle übrigen ≥ 0
  constraint lease_rent_items_kaltmiete_positiv check (kind <> 'kaltmiete' or monthly_cents > 0),
  -- AC-21: Bezeichnung genau bei Zuschlägen
  constraint lease_rent_items_label_nur_zuschlag check ((kind = 'zuschlag') = (label is not null)),
  -- AC-13: Pauschale nur bei Betriebs- und Heizkosten
  constraint lease_rent_items_pauschale_nur_nebenkosten check (
    not flat_rate or kind in ('betriebskosten', 'heizkosten')
  )
);

-- Je Vertrag höchstens eine Kaltmiete, eine Betriebs- und eine Heizkostenzeile.
create unique index lease_rent_items_einmal_je_art on public.lease_rent_items (lease_id, kind)
  where kind <> 'zuschlag';
create index lease_rent_items_lease_idx on public.lease_rent_items (lease_id, owner_id);
create index lease_rent_items_owner_idx on public.lease_rent_items (owner_id);

-- ---------------------------------------------------------------------------
-- Vertragspartei – Mieter eines Vertrags in der Reihenfolge der Erfassung
-- ---------------------------------------------------------------------------
create table public.lease_tenants (
  lease_id uuid not null,
  tenant_id uuid not null,
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  position integer not null default 0 constraint lease_tenants_position_gueltig check (position >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  -- AC-11: jeder Mieter höchstens einmal je Vertrag
  constraint lease_tenants_pkey primary key (lease_id, tenant_id),
  constraint lease_tenants_lease_fkey foreign key (lease_id, owner_id)
    references public.leases (id, owner_id) on delete cascade,
  -- Löschschutz des Mieters (NO ACTION = Prüfung am Ende der Anweisung, siehe Kopf)
  constraint lease_tenants_tenant_fkey foreign key (tenant_id, owner_id)
    references public.tenants (id, owner_id)
);

create index lease_tenants_lease_idx on public.lease_tenants (lease_id, owner_id);
create index lease_tenants_tenant_idx on public.lease_tenants (tenant_id, owner_id);
create index lease_tenants_owner_idx on public.lease_tenants (owner_id);

-- ---------------------------------------------------------------------------
-- Zeitstempel, Rechte, Zugriffsregeln (alle drei Tabellen gleich, ADR-001)
-- ---------------------------------------------------------------------------
do $$
declare
  t text;
begin
  foreach t in array array['leases', 'lease_rent_items', 'lease_tenants']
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
-- Überschneidenden Vertrag suchen (für die Meldung aus AC-24)
-- ---------------------------------------------------------------------------
-- Liefert {"ergebnis": "ueberschneidung", "mieter": "Müller, Thomas; Müller, Anna",
-- "beginn": "2024-01-01"} für den frühesten Vertrag derselben Wohnung (außer p_ausser), dessen
-- Vermietungszeitraum sich mit [p_von, p_bis] überschneidet – sonst null.
-- Aufrufer-Rechte: sieht nur eigene Verträge und Mieter (AC-36).
create function private.mietvertrag_ueberschneidung(p_wohnung uuid, p_ausser uuid, p_von date, p_bis date)
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  select jsonb_build_object(
    'ergebnis', 'ueberschneidung',
    'mieter', (
      select string_agg(t.last_name || coalesce(', ' || t.first_name, ''), '; ' order by lt.position, t.last_name)
      from public.lease_tenants lt
      join public.tenants t on t.id = lt.tenant_id
      where lt.lease_id = l.id
    ),
    'beginn', coalesce(l.let_from, l.start_date)
  )
  from public.leases l
  where l.apartment_id = p_wohnung
    and l.id <> p_ausser
    and daterange(coalesce(l.let_from, l.start_date), coalesce(l.let_until, l.end_date), '[]')
        && daterange(p_von, p_bis, '[]')
  order by coalesce(l.let_from, l.start_date)
  limit 1
$$;

revoke all on function private.mietvertrag_ueberschneidung(uuid, uuid, date, date) from public;
grant execute on function private.mietvertrag_ueberschneidung(uuid, uuid, date, date) to authenticated;

-- ---------------------------------------------------------------------------
-- Mietvertrag als Ganzes speichern (AC-7, AC-17, AC-24, AC-33, AC-36, AC-38, EC-1, EC-2, EC-4–EC-6)
-- ---------------------------------------------------------------------------
-- p_neu:          true = anlegen (ID vergibt der Browser), false = ändern
-- p_version:      beim Ändern die Version, die der Nutzer geöffnet hat
-- p_daten:        Felder des Vertrags, Schlüssel = Spaltennamen; fehlend oder null = kein Wert
-- p_mieter:       Mieter-IDs in der Reihenfolge der Erfassung (JSON-Array)
-- p_bestandteile: vollständige Liste der Mietbestandteile (JSON-Array von Objekten mit
--                 id?, kind, label, monthly_cents, flat_rate, position); IDs bleiben erhalten
-- Ergebnis: {"ergebnis": "ok", "version": n}
--         | {"ergebnis": "ueberschneidung", "mieter": "…", "beginn": "JJJJ-MM-TT"}
--         | {"ergebnis": "mieter_fehlt", "mieter": ["<id>", …]}
--         | {"ergebnis": "wohnung_fehlt" | "konflikt" | "nicht_gefunden" | "ungueltig"}
-- Läuft mit den Rechten des Aufrufers: die Zugriffsregeln gelten auch hier.
create function public.save_lease(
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
    on conflict (lease_id, tenant_id) do update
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

revoke all on function public.save_lease(boolean, uuid, integer, jsonb, jsonb, jsonb) from public, anon;
grant execute on function public.save_lease(boolean, uuid, integer, jsonb, jsonb, jsonb) to authenticated;
