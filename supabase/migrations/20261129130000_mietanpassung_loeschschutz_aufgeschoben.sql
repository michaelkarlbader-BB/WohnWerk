-- PROJ-7: Löschschutz der Änderungsposition prüft am Ende der Transaktion statt am Ende der Anweisung.
--
-- Problem (gefunden im Integrationstest beim /build): Beim Löschen eines Vertrags arbeitet
-- PostgreSQL die Mitlösch-Regeln in der Reihenfolge ihrer Anlage ab – zuerst die Mietbestandteile
-- (PROJ-6), dann die Mietanpassungen. Der Löschschutz der Änderungsposition prüfte schon nach dem
-- inneren Löschen der Bestandteile, als die Positionen noch bestanden, und brach die
-- Vertragslöschung ab (AC-24). Die Kontolöschung lief nur zufällig durch.
--
-- Lösung (vom Nutzer freigegeben, 2026-11-29): Der Verweis wird aufschiebbar und erst am Ende der
-- Transaktion geprüft. Die Garantie bleibt: ein von einer Anpassung geänderter Bestandteil kann nie
-- verschwinden; Vertrags- und Kontolöschung laufen unabhängig von der Reihenfolge durch.
-- save_rent_adjustment prüft deshalb selbst vorab, dass jede Position einen Bestandteil dieses
-- Vertrags betrifft (vorher meldete das der Verweis sofort → konflikt). save_lease und
-- delete_rent_adjustment prüfen verwendete Bestandteile schon vorab und bleiben unverändert.
-- Die ausgelieferte Migration 20261129120000_mietanpassungen.sql bleibt unverändert (Dev hat sie).

alter table public.rent_adjustment_changes
  alter constraint rent_adjustment_changes_item_fkey deferrable initially deferred;

-- save_rent_adjustment: unverändert bis auf die Vorab-Prüfung der Positionen.
create or replace function public.save_rent_adjustment(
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

    -- Jede Position betrifft einen Bestandteil dieses Vertrags (oder einen, den diese Anpassung
    -- hinzufügt – das lehnt die Mietverlauf-Prüfung ab). Der Löschschutz prüft erst am Ende der
    -- Transaktion und meldet sich hier nicht mehr selbst.
    perform 1 from jsonb_array_elements(p_aenderungen) e
      where (e ->> 'rent_item_id')::uuid <> all (v_hinzu_ids)
        and not exists (
          select 1 from public.lease_rent_items r
          where r.id = (e ->> 'rent_item_id')::uuid and r.lease_id = p_vertrag
        );
    if found then
      return jsonb_build_object('ergebnis', 'konflikt');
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

