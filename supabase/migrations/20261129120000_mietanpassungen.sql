-- PROJ-7 Mietanpassungen (T1)
-- Eine Mietanpassung speichert nur die Änderung: Gültig ab, Grund, optional Indexstand und je
-- betroffenem Mietbestandteil den neuen Betrag oder "entfällt" (Änderungsposition). Fügt sie einen
-- Bestandteil hinzu, ist er ein normaler Mietbestandteil mit "hinzugefügt durch" (added_by).
-- Die Miete an einem Tag wird immer berechnet, nie gespeichert.
--
-- Zugriffsmodell ADR-001 wie PROJ-6: Eigentümer je Zeile, Zugriff nur für ihn, bei eingerichteter
-- 2FA nur mit zweiter Stufe. Alle Verweise laufen über (ID, Vertrag, Eigentümer): eine Anpassung
-- an einem fremden Vertrag oder eine Änderung an einem fremden bzw. vertragsfremden Bestandteil
-- ist in der Datenbank unmöglich. Eindeutigkeitsregeln enthalten den Eigentümer (Lehre aus PROJ-6
-- BUG-1/BUG-2: kein Existenz-Orakel über fremde Zeilen).
--
-- Garantien:
-- * Eindeutigkeit (Vertrag, Gültig ab): nie zwei Anpassungen zum selben Datum (AC-20, EC-2).
-- * Löschschutz der Änderungsposition auf ihren Bestandteil (NO ACTION = Prüfung am Ende der
--   Anweisung): ein von einer Anpassung geänderter Bestandteil verschwindet nie (EC-4, AC-26);
--   Vertrags- und Kontolöschung laufen durch, weil die Positionen bis dahin mitgelöscht sind.
-- * Alle Schreibvorgänge an der Miete eines Vertrags (save_lease, save_rent_adjustment,
--   delete_rent_adjustment) sperren zuerst die Vertragszeile und prüfen danach den Mietverlauf
--   (private.mietverlauf_pruefen). So laufen Vertrag und Anpassungen nie auseinander (EC-3, EC-4).

-- ---------------------------------------------------------------------------
-- Mietanpassung
-- ---------------------------------------------------------------------------
create table public.rent_adjustments (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  lease_id uuid not null,
  version integer not null default 1 constraint rent_adjustments_version_gueltig check (version >= 1),
  valid_from date not null,
  reason text not null
    constraint rent_adjustments_reason_gueltig check (char_length(reason) between 1 and 200 and reason = btrim(reason)),
  -- Indexstand in Zehnteln (123,4 → 1234); bleibt auch ohne Indexmiete erhalten (EC-8)
  index_value integer
    constraint rent_adjustments_index_value_gueltig check (index_value between 1 and 99999),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint rent_adjustments_lease_fkey foreign key (lease_id, owner_id)
    references public.leases (id, owner_id) on delete cascade,
  -- AC-20 / EC-2: höchstens eine Anpassung je Vertrag und Datum
  constraint rent_adjustments_valid_from_key unique (lease_id, owner_id, valid_from),
  -- Ziel der Verweise aus Änderungspositionen und hinzugefügten Bestandteilen
  constraint rent_adjustments_id_lease_owner_key unique (id, lease_id, owner_id)
);

comment on table public.rent_adjustments is
  'Mietanpassungen (PROJ-7). Speichern nur über public.save_rent_adjustment, Löschen über public.delete_rent_adjustment.';

create index rent_adjustments_owner_idx on public.rent_adjustments (owner_id);

-- ---------------------------------------------------------------------------
-- Mietbestandteil: "hinzugefügt durch" (PROJ-6-Tabelle, erweitert)
-- ---------------------------------------------------------------------------
alter table public.lease_rent_items
  add column added_by uuid,
  -- Ziel des Verweises aus den Änderungspositionen (Bestandteil gehört zum selben Vertrag)
  add constraint lease_rent_items_id_lease_owner_key unique (id, lease_id, owner_id),
  -- leer = gilt ab Vermietungsbeginn; sonst ab dem Gültig ab dieser Anpassung; mit ihr gelöscht
  add constraint lease_rent_items_added_by_fkey foreign key (added_by, lease_id, owner_id)
    references public.rent_adjustments (id, lease_id, owner_id) on delete cascade,
  -- AC-8: die Kaltmiete kann nicht hinzugefügt werden
  add constraint lease_rent_items_kaltmiete_ab_beginn check (kind <> 'kaltmiete' or added_by is null);

-- Je Vertrag höchstens eine Kaltmiete, eine BK- und eine HK-Zeile ab Beginn; je Anpassung höchstens
-- eine hinzugefügte BK- und HK-Zeile. "Höchstens eine BK/HK an jedem Tag" prüft der Mietverlauf.
drop index public.lease_rent_items_einmal_je_art;
create unique index lease_rent_items_einmal_je_art on public.lease_rent_items (lease_id, owner_id, kind)
  where kind <> 'zuschlag' and added_by is null;
create unique index lease_rent_items_einmal_je_art_anpassung on public.lease_rent_items (added_by, owner_id, kind)
  where kind <> 'zuschlag' and added_by is not null;
create index lease_rent_items_added_by_idx on public.lease_rent_items (added_by, lease_id, owner_id)
  where added_by is not null;

-- ---------------------------------------------------------------------------
-- Änderungsposition: "Bestandteil X ab dieser Anpassung: neuer Betrag bzw. entfällt"
-- ---------------------------------------------------------------------------
create table public.rent_adjustment_changes (
  adjustment_id uuid not null,
  rent_item_id uuid not null,
  lease_id uuid not null,
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  -- leer = entfällt (AC-7); 0 = besteht mit 0,00 € weiter (EC-10)
  new_monthly_cents bigint
    constraint rent_adjustment_changes_new_monthly_cents_gueltig check (new_monthly_cents between 0 and 9999999),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  -- jeder Bestandteil höchstens einmal je Anpassung
  constraint rent_adjustment_changes_pkey primary key (adjustment_id, rent_item_id, owner_id),
  constraint rent_adjustment_changes_adjustment_fkey foreign key (adjustment_id, lease_id, owner_id)
    references public.rent_adjustments (id, lease_id, owner_id) on delete cascade,
  -- Löschschutz (NO ACTION = Prüfung am Ende der Anweisung, siehe Kopf)
  constraint rent_adjustment_changes_item_fkey foreign key (rent_item_id, lease_id, owner_id)
    references public.lease_rent_items (id, lease_id, owner_id)
);

comment on table public.rent_adjustment_changes is 'Änderungspositionen der Mietanpassungen (PROJ-7).';

create index rent_adjustment_changes_item_idx on public.rent_adjustment_changes (rent_item_id, lease_id, owner_id);
create index rent_adjustment_changes_adjustment_idx on public.rent_adjustment_changes (adjustment_id, lease_id, owner_id);
create index rent_adjustment_changes_owner_idx on public.rent_adjustment_changes (owner_id);

-- ---------------------------------------------------------------------------
-- Zeitstempel, Rechte, Zugriffsregeln (beide neuen Tabellen, ADR-001)
-- ---------------------------------------------------------------------------
do $$
declare
  t text;
begin
  foreach t in array array['rent_adjustments', 'rent_adjustment_changes']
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
-- Mietverlauf-Prüfung (EC-4, AC-7, AC-8)
-- ---------------------------------------------------------------------------
-- Geht alle Anpassungen des Vertrags nach Gültig ab durch und führt die Menge der geltenden
-- Bestandteile mit. Meldet die erste Anpassung, bei der gilt:
--   · eine Änderungsposition betrifft einen Bestandteil, der am Vortag nicht gilt (noch nicht
--     hinzugefügt, schon entfallen oder von ihr selbst hinzugefügt),
--   · die Kaltmiete entfällt oder wird auf 0 gesetzt,
--   · an diesem Tag gelten zwei BK- oder zwei HK-Positionen.
-- Ergebnis: null (keine Beanstandung) | {"anpassung": id, "gueltig_ab": Datum,
--   "bestandteil": betroffener Bestandteil ab Beginn oder null}
-- Aufrufer-Rechte: sieht nur eigene Zeilen.
create function private.mietverlauf_pruefen(p_vertrag uuid)
returns jsonb
language plpgsql
stable
security invoker
set search_path = ''
as $$
declare
  v_aktiv uuid[];
  v_a record;
  v_teil uuid;
  v_art text;
begin
  select coalesce(array_agg(r.id), '{}') into v_aktiv
    from public.lease_rent_items r
    where r.lease_id = p_vertrag and r.added_by is null;

  for v_a in
    select a.id, a.valid_from from public.rent_adjustments a where a.lease_id = p_vertrag order by a.valid_from
  loop
    -- Positionen auf Bestandteile, die am Vortag nicht gelten, oder Kaltmiete entfällt / 0
    select c.rent_item_id into v_teil
      from public.rent_adjustment_changes c
      join public.lease_rent_items r on r.id = c.rent_item_id
      where c.adjustment_id = v_a.id
        and (c.rent_item_id <> all (v_aktiv)
             or (r.kind = 'kaltmiete' and coalesce(c.new_monthly_cents, 0) = 0))
      limit 1;
    if found then
      return jsonb_build_object(
        'anpassung', v_a.id,
        'gueltig_ab', v_a.valid_from,
        'bestandteil', (select r.id from public.lease_rent_items r where r.id = v_teil and r.added_by is null)
      );
    end if;

    -- anwenden: entfallene raus, hinzugefügte rein
    select coalesce(array_agg(x), '{}') into v_aktiv
      from unnest(v_aktiv) x
      where not exists (
        select 1 from public.rent_adjustment_changes c
        where c.adjustment_id = v_a.id and c.rent_item_id = x and c.new_monthly_cents is null
      );
    v_aktiv := v_aktiv || coalesce(
      (select array_agg(r.id) from public.lease_rent_items r where r.added_by = v_a.id), '{}'
    );

    -- höchstens eine BK- und eine HK-Position an jedem Tag
    select r.kind into v_art
      from public.lease_rent_items r
      where r.id = any (v_aktiv) and r.kind in ('betriebskosten', 'heizkosten')
      group by r.kind
      having count(*) > 1
      limit 1;
    if found then
      return jsonb_build_object(
        'anpassung', v_a.id,
        'gueltig_ab', v_a.valid_from,
        'bestandteil', (
          select r.id from public.lease_rent_items r
          where r.lease_id = p_vertrag and r.added_by is null and r.kind = v_art
        )
      );
    end if;
  end loop;

  return null;
end;
$$;

revoke all on function private.mietverlauf_pruefen(uuid) from public;
grant execute on function private.mietverlauf_pruefen(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- Mietanpassung speichern (AC-7, AC-8, AC-10, AC-11, AC-18–AC-22, AC-30, AC-31, AC-35, EC-1–EC-5)
-- ---------------------------------------------------------------------------
-- p_neu:         true = anlegen (ID vergibt der Browser), false = ändern
-- p_version:     beim Ändern die Version, die der Nutzer geöffnet hat
-- p_aenderungen: [{"rent_item_id": uuid, "new_monthly_cents": Cent | null (= entfällt)}], ≤ 30
-- p_hinzu:       [{"id", "kind", "label", "monthly_cents", "flat_rate", "position"}], ≤ 20
-- Ergebnis: {"ergebnis": "ok", "version": n}
--         | {"ergebnis": "ausserhalb_zeitraum", "beginn": Datum, "ende": Datum | null}
--         | {"ergebnis": "bestandteil_spaeter_geaendert", "gueltig_ab": Datum}
--         | {"ergebnis": "nicht_gefunden" | "konflikt" | "datum_belegt" | "keine_aenderung" | "ungueltig"}
-- Läuft mit den Rechten des Aufrufers; jede Ablehnung macht alles rückgängig.
create function public.save_rent_adjustment(
  p_neu boolean,
  p_id uuid,
  p_vertrag uuid,
  p_version integer,
  p_gueltig_ab date,
  p_grund text,
  p_indexstand integer,
  p_aenderungen jsonb,
  p_hinzu jsonb
)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_beginn date;
  v_ende date;
  v_vorhanden record;
  v_anlegen boolean;
  v_version integer;
  v_hinzu_ids uuid[];
  v_datum date;
  v_pruefung jsonb;
  v_ergebnis jsonb;
  v_constraint text;
begin
  if v_uid is null then
    raise exception 'nicht_angemeldet' using errcode = '28000';
  end if;

  if p_id is null or p_vertrag is null or p_gueltig_ab is null
     or jsonb_typeof(p_aenderungen) is distinct from 'array'
     or jsonb_typeof(p_hinzu) is distinct from 'array'
     or jsonb_array_length(p_aenderungen) > 30
     or jsonb_array_length(p_hinzu) > 20 then
    return jsonb_build_object('ergebnis', 'ungueltig');
  end if;

  begin
    -- Ungültige UUIDs enden als data_exception → ungueltig.
    select coalesce(array_agg((h ->> 'id')::uuid), '{}') into v_hinzu_ids
      from jsonb_array_elements(p_hinzu) h;

    -- 1. Vertragszeile sperren (immer zuerst, gleiche Reihenfolge wie save_lease). Weg oder fremd
    --    → nicht gefunden (EC-5, AC-31).
    select coalesce(l.let_from, l.start_date), coalesce(l.let_until, l.end_date)
      into v_beginn, v_ende
      from public.leases l where l.id = p_vertrag for update;
    if not found then
      return jsonb_build_object('ergebnis', 'nicht_gefunden');
    end if;

    -- 2. Neu / Wiederholung / Version (EC-1, AC-30). Eine Anpassung wechselt nie den Vertrag.
    select a.version, a.lease_id into v_vorhanden from public.rent_adjustments a where a.id = p_id for update;
    v_anlegen := not found;
    if p_neu then
      if not v_anlegen and (v_vorhanden.version <> 1 or v_vorhanden.lease_id <> p_vertrag) then
        return jsonb_build_object('ergebnis', 'konflikt');
      end if;
    else
      -- Inzwischen gelöscht oder geändert → Konflikt (design.md).
      if v_anlegen or v_vorhanden.lease_id <> p_vertrag or v_vorhanden.version is distinct from p_version then
        return jsonb_build_object('ergebnis', 'konflikt');
      end if;
      v_anlegen := false;
    end if;

    -- 3. Gültig ab nach dem Vermietungsbeginn und spätestens am Vermietungsende (AC-19)
    if p_gueltig_ab <= v_beginn or (v_ende is not null and p_gueltig_ab > v_ende) then
      return jsonb_build_object('ergebnis', 'ausserhalb_zeitraum', 'beginn', v_beginn, 'ende', v_ende);
    end if;

    -- 4. Datum schon belegt (AC-20); im Wettlauf entscheidet die Eindeutigkeit (unten).
    perform 1 from public.rent_adjustments a
      where a.lease_id = p_vertrag and a.valid_from = p_gueltig_ab and a.id <> p_id;
    if found then
      return jsonb_build_object('ergebnis', 'datum_belegt');
    end if;

    -- Hinzugefügte IDs dürfen nur neu sein oder schon zu dieser Anpassung gehören.
    perform 1 from public.lease_rent_items r
      where r.id = any (v_hinzu_ids) and r.added_by is distinct from p_id;
    if found then
      return jsonb_build_object('ergebnis', 'ungueltig');
    end if;

    -- Ein entfernter hinzugefügter Bestandteil, den eine andere Anpassung ändert (EC-4).
    select min(a.valid_from) into v_datum
      from public.lease_rent_items r
      join public.rent_adjustment_changes c on c.rent_item_id = r.id and c.adjustment_id <> p_id
      join public.rent_adjustments a on a.id = c.adjustment_id
      where r.added_by = p_id and r.id <> all (v_hinzu_ids);
    if v_datum is not null then
      return jsonb_build_object('ergebnis', 'bestandteil_spaeter_geaendert', 'gueltig_ab', v_datum);
    end if;

    -- 5. schreiben
    if v_anlegen then
      -- Eine unsichtbare fremde Zeile mit dieser ID endet als Schlüsselverletzung → ungueltig.
      insert into public.rent_adjustments (id, owner_id, lease_id, version, valid_from, reason, index_value)
      values (p_id, v_uid, p_vertrag, 1, p_gueltig_ab, btrim(p_grund), p_indexstand);
      v_version := 1;
    else
      update public.rent_adjustments a set
        version = a.version + 1,
        valid_from = p_gueltig_ab,
        reason = btrim(p_grund),
        index_value = p_indexstand
      where a.id = p_id
      returning a.version into v_version;
    end if;

    -- Hinzugefügte Bestandteile abgleichen: IDs bleiben, entfernte werden gelöscht.
    delete from public.lease_rent_items r where r.added_by = p_id and r.id <> all (v_hinzu_ids);
    insert into public.lease_rent_items (id, lease_id, owner_id, kind, label, monthly_cents, flat_rate, position, added_by)
    select r.id, p_vertrag, v_uid, r.kind, r.label, r.monthly_cents, coalesce(r.flat_rate, false), coalesce(r.position, 0), p_id
    from jsonb_populate_recordset(null::public.lease_rent_items, p_hinzu) r
    on conflict (id) do update set
      kind = excluded.kind,
      label = excluded.label,
      monthly_cents = excluded.monthly_cents,
      flat_rate = excluded.flat_rate,
      position = excluded.position
    where public.lease_rent_items.added_by = p_id;

    -- Änderungspositionen ersetzen (AC-35: kein alter Stand bleibt).
    delete from public.rent_adjustment_changes c where c.adjustment_id = p_id;
    insert into public.rent_adjustment_changes (adjustment_id, rent_item_id, lease_id, owner_id, new_monthly_cents)
    select p_id, (e ->> 'rent_item_id')::uuid, p_vertrag, v_uid, (e ->> 'new_monthly_cents')::bigint
    from jsonb_array_elements(p_aenderungen) e;

    -- 6. Mietverlauf-Prüfung (EC-4)
    v_pruefung := private.mietverlauf_pruefen(p_vertrag);
    if v_pruefung is not null then
      if (v_pruefung ->> 'anpassung')::uuid = p_id then
        v_ergebnis := jsonb_build_object('ergebnis', 'ungueltig');
      else
        v_ergebnis := jsonb_build_object('ergebnis', 'bestandteil_spaeter_geaendert', 'gueltig_ab', v_pruefung -> 'gueltig_ab');
      end if;
      raise exception 'abbruch' using errcode = 'WW001';
    end if;

    -- 7. Mindestens eine Position ändert etwas gegenüber dem Vortag (AC-18).
    if not exists (select 1 from public.lease_rent_items r where r.added_by = p_id)
       and not exists (
         select 1
         from public.rent_adjustment_changes c
         join public.lease_rent_items r on r.id = c.rent_item_id
         where c.adjustment_id = p_id
           and c.new_monthly_cents is distinct from coalesce(
             (select c2.new_monthly_cents
                from public.rent_adjustment_changes c2
                join public.rent_adjustments a2 on a2.id = c2.adjustment_id
                where c2.rent_item_id = c.rent_item_id and a2.valid_from < p_gueltig_ab
                order by a2.valid_from desc
                limit 1),
             r.monthly_cents
           )
       ) then
      v_ergebnis := jsonb_build_object('ergebnis', 'keine_aenderung');
      raise exception 'abbruch' using errcode = 'WW001';
    end if;

    return jsonb_build_object('ergebnis', 'ok', 'version', v_version);

  -- Jede Ablehnung macht alle Änderungen dieses Blocks rückgängig.
  exception
    when sqlstate 'WW001' then
      return v_ergebnis;
    when unique_violation then
      get stacked diagnostics v_constraint = constraint_name;
      if v_constraint = 'rent_adjustments_valid_from_key' then
        -- EC-2: Wettlauf um dasselbe Datum
        return jsonb_build_object('ergebnis', 'datum_belegt');
      end if;
      return jsonb_build_object('ergebnis', 'ungueltig');
    when foreign_key_violation then
      get stacked diagnostics v_constraint = constraint_name;
      if v_constraint = 'rent_adjustment_changes_item_fkey' then
        -- Bestandteil gibt es (inzwischen) nicht mehr bzw. gehört nicht zum Vertrag
        return jsonb_build_object('ergebnis', 'konflikt');
      end if;
      return jsonb_build_object('ergebnis', 'ungueltig');
    when integrity_constraint_violation or data_exception or insufficient_privilege then
      return jsonb_build_object('ergebnis', 'ungueltig');
  end;
end;
$$;

revoke all on function public.save_rent_adjustment(boolean, uuid, uuid, integer, date, text, integer, jsonb, jsonb) from public, anon;
grant execute on function public.save_rent_adjustment(boolean, uuid, uuid, integer, date, text, integer, jsonb, jsonb) to authenticated;

-- ---------------------------------------------------------------------------
-- Mietanpassung löschen (AC-23, EC-4)
-- ---------------------------------------------------------------------------
-- Ergebnis: {"ergebnis": "ok"} (auch, wenn es sie nicht mehr gibt)
--         | {"ergebnis": "bestandteil_spaeter_geaendert", "gueltig_ab": Datum}
create function public.delete_rent_adjustment(p_id uuid)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_vertrag uuid;
  v_datum date;
  v_pruefung jsonb;
  v_ergebnis jsonb;
begin
  if v_uid is null then
    raise exception 'nicht_angemeldet' using errcode = '28000';
  end if;

  select a.lease_id into v_vertrag from public.rent_adjustments a where a.id = p_id;
  if not found then
    return jsonb_build_object('ergebnis', 'ok');
  end if;

  begin
    -- Vertragssperre zuerst, dann die Anpassung erneut (sie kann inzwischen weg sein).
    perform 1 from public.leases l where l.id = v_vertrag for update;
    perform 1 from public.rent_adjustments a where a.id = p_id for update;
    if not found then
      return jsonb_build_object('ergebnis', 'ok');
    end if;

    -- Eine andere Anpassung ändert einen Bestandteil, den diese hinzugefügt hat (EC-4).
    select min(a.valid_from) into v_datum
      from public.lease_rent_items r
      join public.rent_adjustment_changes c on c.rent_item_id = r.id and c.adjustment_id <> p_id
      join public.rent_adjustments a on a.id = c.adjustment_id
      where r.added_by = p_id;
    if v_datum is not null then
      return jsonb_build_object('ergebnis', 'bestandteil_spaeter_geaendert', 'gueltig_ab', v_datum);
    end if;

    -- Positionen und hinzugefügte Bestandteile werden mitgelöscht.
    delete from public.rent_adjustments a where a.id = p_id;

    -- Ungültiger Verlauf danach (z. B. zwei BK an einem Tag) → nichts gelöscht.
    v_pruefung := private.mietverlauf_pruefen(v_vertrag);
    if v_pruefung is not null then
      v_ergebnis := jsonb_build_object('ergebnis', 'bestandteil_spaeter_geaendert', 'gueltig_ab', v_pruefung -> 'gueltig_ab');
      raise exception 'abbruch' using errcode = 'WW001';
    end if;

    return jsonb_build_object('ergebnis', 'ok');
  exception
    when sqlstate 'WW001' then
      return v_ergebnis;
  end;
end;
$$;

revoke all on function public.delete_rent_adjustment(uuid) from public, anon;
grant execute on function public.delete_rent_adjustment(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- save_lease, neue Fassung (AC-25, AC-26, EC-3, EC-7)
-- ---------------------------------------------------------------------------
-- Gegenüber 20261128120000_eigentuemer_in_eindeutigkeitsregeln.sql geändert:
-- * Bestandteile ab Beginn werden abgeglichen statt ersetzt (mitgeschickte IDs ändern bzw.
--   anlegen, fehlende löschen); hinzugefügte Bestandteile (added_by) bleiben unberührt und sind
--   über save_lease nicht änderbar (sonst ungueltig).
-- * Vor dem Schreiben: eine Anpassung am/vor dem neuen Vermietungsbeginn oder nach dem neuen
--   Vermietungsende → {"ergebnis": "anpassung_ausserhalb", "gueltig_ab": früheste solche}.
-- * Ein zu löschender Bestandteil hat Änderungspositionen →
--   {"ergebnis": "bestandteil_in_anpassung", "bestandteil": id, "gueltig_ab": frühestes Datum}.
-- * Nach dem Schreiben: Mietverlauf-Prüfung → bestandteil_in_anpassung (+ Bestandteil, Datum).
-- Alle bisherigen Ergebnis-Codes bleiben unverändert. Anpassungen werden nie umgerechnet (EC-7).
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
  v_teil_ids uuid[];
  v_treffer jsonb;
  v_constraint text;
  v_datum date;
  v_teil uuid;
  v_pruefung jsonb;
  v_ergebnis jsonb;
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

    -- Bestandteile ab Beginn: jede ID höchstens einmal (fehlende IDs bekommen eine neue).
    select coalesce(array_agg(coalesce((x.b ->> 'id')::uuid, gen_random_uuid()) order by x.o), '{}') into v_teil_ids
      from jsonb_array_elements(p_bestandteile) with ordinality as x(b, o);
    if cardinality(v_teil_ids) <> (select count(distinct t) from unnest(v_teil_ids) t) then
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

    -- Mitgeschickte IDs dürfen nur neu sein oder Bestandteile ab Beginn dieses Vertrags sein
    -- (hinzugefügte Bestandteile sind über save_lease nicht änderbar).
    perform 1 from public.lease_rent_items r
      where r.id = any (v_teil_ids) and (r.lease_id <> p_id or r.added_by is not null);
    if found then
      return jsonb_build_object('ergebnis', 'ungueltig');
    end if;

    if not v_anlegen then
      -- AC-25: Anpassungen außerhalb des neuen Vermietungszeitraums
      select min(a.valid_from) into v_datum
        from public.rent_adjustments a
        where a.lease_id = p_id
          and (a.valid_from <= coalesce(v_l.let_from, v_l.start_date)
               or a.valid_from > coalesce(v_l.let_until, v_l.end_date));
      if v_datum is not null then
        return jsonb_build_object('ergebnis', 'anpassung_ausserhalb', 'gueltig_ab', v_datum);
      end if;

      -- AC-26: zu löschender Bestandteil wird in Anpassungen verwendet
      select r.id, a.valid_from into v_teil, v_datum
        from public.lease_rent_items r
        join public.rent_adjustment_changes c on c.rent_item_id = r.id
        join public.rent_adjustments a on a.id = c.adjustment_id
        where r.lease_id = p_id and r.added_by is null and r.id <> all (v_teil_ids)
        order by a.valid_from
        limit 1;
      if found then
        return jsonb_build_object('ergebnis', 'bestandteil_in_anpassung', 'bestandteil', v_teil, 'gueltig_ab', v_datum);
      end if;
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

    -- Bestandteile ab Beginn abgleichen: fehlende löschen, mitgeschickte ändern bzw. anlegen.
    -- Hinzugefügte Bestandteile bleiben unberührt.
    delete from public.lease_rent_items r
      where r.lease_id = p_id and r.added_by is null and r.id <> all (v_teil_ids);
    insert into public.lease_rent_items (id, lease_id, owner_id, kind, label, monthly_cents, flat_rate, position)
    select
      v_teil_ids[x.o::integer], p_id, v_uid, r.kind, r.label, r.monthly_cents,
      coalesce(r.flat_rate, false), coalesce(r.position, 0)
    from jsonb_array_elements(p_bestandteile) with ordinality as x(b, o)
    cross join lateral jsonb_populate_record(null::public.lease_rent_items, x.b) r
    on conflict (id) do update set
      kind = excluded.kind,
      label = excluded.label,
      monthly_cents = excluded.monthly_cents,
      flat_rate = excluded.flat_rate,
      position = excluded.position
    where public.lease_rent_items.lease_id = p_id and public.lease_rent_items.added_by is null;

    -- Mieterzuordnungen abgleichen: entfernte löschen (AC-38), neue anlegen, Reihenfolge setzen.
    -- Unveränderte Zeilen bleiben stehen und lösen keine erneute Verweisprüfung aus.
    delete from public.lease_tenants lt where lt.lease_id = p_id and lt.tenant_id <> all (v_mieter);
    insert into public.lease_tenants (lease_id, tenant_id, owner_id, position)
    select p_id, u.m, v_uid, (u.o - 1)::integer
    from unnest(v_mieter) with ordinality as u(m, o)
    on conflict (lease_id, tenant_id, owner_id) do update
      set position = excluded.position
      where public.lease_tenants.position is distinct from excluded.position;

    -- Mietverlauf nach dem Schreiben (z. B. BK ab Beginn neu, obwohl eine Anpassung BK hinzufügt)
    if not v_anlegen then
      v_pruefung := private.mietverlauf_pruefen(p_id);
      if v_pruefung is not null then
        v_ergebnis := jsonb_build_object(
          'ergebnis', 'bestandteil_in_anpassung',
          'bestandteil', v_pruefung -> 'bestandteil',
          'gueltig_ab', v_pruefung -> 'gueltig_ab'
        );
        raise exception 'abbruch' using errcode = 'WW001';
      end if;
    end if;

    return jsonb_build_object('ergebnis', 'ok', 'version', v_version);

  -- Jede Ablehnung macht alle Änderungen dieses Blocks rückgängig.
  exception
    when sqlstate 'WW001' then
      return v_ergebnis;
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
      elsif v_constraint = 'rent_adjustment_changes_item_fkey' then
        -- Löschschutz hat einen übersehenen Fall gefangen (AC-26)
        return jsonb_build_object('ergebnis', 'bestandteil_in_anpassung', 'bestandteil', null, 'gueltig_ab', null);
      end if;
      return jsonb_build_object('ergebnis', 'ungueltig');
    when integrity_constraint_violation or data_exception or insufficient_privilege then
      return jsonb_build_object('ergebnis', 'ungueltig');
  end;
end;
$$;
