-- PROJ-5 Mieter (T1)
-- Eine Tabelle: Mieter. Zugriffsmodell ADR-001: jede Zeile trägt den Eigentümer, Zugriff nur für
-- ihn, bei eingerichteter 2FA nur mit zweiter Stufe. Alle Feldregeln stehen zusätzlich als
-- Prüfregeln in der Tabelle (zweite Linie hinter dem Schema, Lehre aus PROJ-3 BUG-8).
-- Keine Eindeutigkeitsregel außer der ID: gleiche Namen sind erlaubt (Produktentscheidung), die
-- Rückfrage dazu liefert public.save_tenant (eine Transaktion, Versionsprüfung, Aufrufer-Rechte).

create table public.tenants (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  version integer not null default 1 constraint tenants_version_gueltig check (version >= 1),

  salutation text constraint tenants_salutation_gueltig check (salutation in ('frau', 'herr')),
  first_name text
    constraint tenants_first_name_gueltig check (char_length(first_name) between 1 and 50 and first_name = btrim(first_name)),
  last_name text not null
    constraint tenants_last_name_gueltig check (char_length(last_name) between 1 and 50 and last_name = btrim(last_name)),
  phone text
    constraint tenants_phone_gueltig check (
      char_length(phone) between 1 and 30 and phone ~ '^[0-9 +()/-]+$' and phone ~ '[0-9]' and phone = btrim(phone)
    ),
  email text
    constraint tenants_email_gueltig check (
      char_length(email) between 3 and 254 and email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'
    ),

  -- Weitere Anschrift (z. B. nach dem Auszug): ganz oder gar nicht; PLZ auch ausländisch.
  street text
    constraint tenants_street_gueltig check (char_length(street) between 1 and 100 and street = btrim(street)),
  postal_code text
    constraint tenants_postal_code_gueltig check (postal_code ~ '^[A-Za-z0-9 -]{1,10}$' and postal_code = btrim(postal_code)),
  city text
    constraint tenants_city_gueltig check (char_length(city) between 1 and 60 and city = btrim(city)),

  note text constraint tenants_note_gueltig check (char_length(note) between 1 and 1000),

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint tenants_anschrift_ganz_oder_gar_nicht check (
    (street is null and postal_code is null and city is null)
    or (street is not null and postal_code is not null and city is not null)
  )
);

comment on table public.tenants is 'Mieter (PROJ-5). Speichern über public.save_tenant; gleiche Namen erlaubt.';

create index tenants_owner_idx on public.tenants (owner_id);

-- ---------------------------------------------------------------------------
-- Zeitstempel, Rechte, Zugriffsregeln (ADR-001)
-- ---------------------------------------------------------------------------
create trigger tenants_set_updated_at before update on public.tenants
  for each row execute function private.set_updated_at();

alter table public.tenants enable row level security;
revoke all on table public.tenants from anon, authenticated;
grant select, insert, update, delete on table public.tenants to authenticated;

create policy "tenants: eigene lesen" on public.tenants for select to authenticated
  using ((select auth.uid()) = owner_id);
create policy "tenants: eigene anlegen" on public.tenants for insert to authenticated
  with check ((select auth.uid()) = owner_id);
create policy "tenants: eigene aendern" on public.tenants for update to authenticated
  using ((select auth.uid()) = owner_id) with check ((select auth.uid()) = owner_id);
create policy "tenants: eigene loeschen" on public.tenants for delete to authenticated
  using ((select auth.uid()) = owner_id);
create policy "tenants: zweite Stufe bei eingerichteter 2FA" on public.tenants as restrictive
  for all to authenticated
  using ((select private.zweite_stufe_erfuellt()))
  with check ((select private.zweite_stufe_erfuellt()));

-- ---------------------------------------------------------------------------
-- Mieter speichern (AC-8, AC-18, AC-21, AC-23, EC-1, EC-2, EC-5)
-- ---------------------------------------------------------------------------
-- p_neu:          true = anlegen (ID vergibt der Browser), false = ändern
-- p_version:      beim Ändern die Version, die der Nutzer geöffnet hat
-- p_daten:        Felder, Schlüssel = Spaltennamen; fehlend oder null = kein Wert
-- p_dublette_ok:  true = der Nutzer hat „Trotzdem speichern?“ bestätigt
-- Ergebnis: {"ergebnis": "ok", "version": n}
--         | {"ergebnis": "name_vorhanden", "name": "<Nachname, Vorname>"}
--         | {"ergebnis": "konflikt" | "nicht_gefunden" | "ungueltig"}
-- Läuft mit den Rechten des Aufrufers: die Zugriffsregeln gelten auch hier.
create function public.save_tenant(
  p_neu boolean,
  p_id uuid,
  p_version integer,
  p_daten jsonb,
  p_dublette_ok boolean
)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_m public.tenants;
  v_version integer;
  v_alter_schluessel text;
  v_neuer_schluessel text;
  v_treffer public.tenants;
  v_anlegen boolean;
begin
  if v_uid is null then
    raise exception 'nicht_angemeldet' using errcode = '28000';
  end if;

  if p_id is null or jsonb_typeof(p_daten) is distinct from 'object' then
    return jsonb_build_object('ergebnis', 'ungueltig');
  end if;

  begin
    -- Leere Texte verletzen die Prüfregeln: "kein Wert" kommt als null (AC-23).
    -- Eigentümer, Version und Zeitstempel kommen nie vom Aufrufer.
    v_m := jsonb_populate_record(null::public.tenants, p_daten);
    v_neuer_schluessel := lower(coalesce(btrim(v_m.first_name), '')) || '|' || lower(coalesce(btrim(v_m.last_name), ''));

    if p_neu then
      -- EC-2: dieselbe Anlage noch einmal (Doppelklick, Wiederholung nach verlorener Antwort).
      -- Unverändert seit dem Anlegen (Version 1) → Eingaben der Wiederholung als Änderung
      -- speichern, es bleibt ein Mieter (Regel aus PROJ-3 BUG-2). Inzwischen geändert → Konflikt.
      select t.version, lower(coalesce(t.first_name, '')) || '|' || lower(t.last_name)
        into v_version, v_alter_schluessel
        from public.tenants t where t.id = p_id for update;
      v_anlegen := not found;
      if not v_anlegen and v_version is distinct from 1 then
        return jsonb_build_object('ergebnis', 'konflikt');
      end if;
    else
      -- AC-18 / EC-1: Zeile sperren, dann Version vergleichen. Weg (oder fremd) → nicht gefunden;
      -- es entsteht nie ein neuer Mieter.
      select t.version, lower(coalesce(t.first_name, '')) || '|' || lower(t.last_name)
        into v_version, v_alter_schluessel
        from public.tenants t where t.id = p_id for update;
      if not found then
        return jsonb_build_object('ergebnis', 'nicht_gefunden');
      end if;
      if v_version is distinct from p_version then
        return jsonb_build_object('ergebnis', 'konflikt');
      end if;
      v_anlegen := false;
    end if;

    -- AC-8 / EC-5 / AC-21: Rückfrage nur bei neuem Mieter oder geändertem Namen, nur unter den
    -- eigenen Mietern (ausdrücklich nach Eigentümer gefiltert, zusätzlich zu den Zugriffsregeln).
    if not coalesce(p_dublette_ok, false)
       and (v_anlegen or v_alter_schluessel is distinct from v_neuer_schluessel) then
      select t.* into v_treffer
        from public.tenants t
        where t.owner_id = v_uid
          and t.id <> p_id
          and lower(coalesce(t.first_name, '')) || '|' || lower(t.last_name) = v_neuer_schluessel
        limit 1;
      if found then
        return jsonb_build_object(
          'ergebnis', 'name_vorhanden',
          'name', v_treffer.last_name || coalesce(', ' || v_treffer.first_name, '')
        );
      end if;
    end if;

    if v_anlegen then
      -- Eine unsichtbare fremde Zeile mit dieser ID endet als Schlüsselverletzung → ungueltig.
      insert into public.tenants (
        id, owner_id, version,
        salutation, first_name, last_name, phone, email, street, postal_code, city, note
      ) values (
        p_id, v_uid, 1,
        v_m.salutation, v_m.first_name, v_m.last_name, v_m.phone, v_m.email,
        v_m.street, v_m.postal_code, v_m.city, v_m.note
      );
      v_version := 1;
    else
      -- Immer alle Felder schreiben: geleerte Angaben sind danach weg (AC-23).
      update public.tenants t set
        version = t.version + 1,
        salutation = v_m.salutation, first_name = v_m.first_name, last_name = v_m.last_name,
        phone = v_m.phone, email = v_m.email,
        street = v_m.street, postal_code = v_m.postal_code, city = v_m.city,
        note = v_m.note
      where t.id = p_id
      returning t.version into v_version;
    end if;

    return jsonb_build_object('ergebnis', 'ok', 'version', v_version);

  -- Jede Ablehnung macht alle Änderungen dieses Blocks rückgängig.
  exception
    when integrity_constraint_violation or data_exception or insufficient_privilege then
      return jsonb_build_object('ergebnis', 'ungueltig');
  end;
end;
$$;

revoke all on function public.save_tenant(boolean, uuid, integer, jsonb, boolean) from public, anon;
grant execute on function public.save_tenant(boolean, uuid, integer, jsonb, boolean) to authenticated;
