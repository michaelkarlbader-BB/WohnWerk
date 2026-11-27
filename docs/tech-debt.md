# Tech Debt — internal work with no visible behaviour

> The one list of work that changes no acceptance criterion: refactorings, test coverage, cleanup,
> and the "we know, later" decisions. Features live in `features/INDEX.md`; this file is for what is
> *not* a feature.
>
> - **Fed by `/map`:** every concern from `docs/codebase/concerns.md` lands here once, with the commit it
>   was found at, and is set to `Resolved` when a later map no longer finds it. `concerns.md` is the
>   snapshot; this is the history.
> - **Worked by `/refactor`:** with no argument it takes the top `Planned` row, then the top `Open` row
>   that is an oversized or mixed-responsibility file, and sets it `Resolved` when the split is green.
> - **Yours to edit:** change a status, add what you found yourself, write why something is `Accepted`.
>   The kit only appends rows and changes statuses — it never deletes a row or rewrites your text.
> - **Compacted by `/cleanup`** (Resolved rows move to the archive below), **checked by `/audit`** (rows
>   whose path no longer exists).

**Status:** `Open` — found, undecided · `Planned` — do next, in this order · `Accepted` — known,
deliberately left, with the reason · `Resolved` — gone, with the commit that removed it. A security
smell never becomes `Accepted`: it is a finding for `/security-check` or the owning feature's next
`/qa`, and this file only records that it is known.

| ID | Status | Path | What | Why it matters | Severity | Owning features | Found (commit) | Resolved (commit) |
|----|--------|------|------|----------------|----------|-----------------|----------------|-------------------|
| TD-1 | Open | `tests/rahmen-handy.spec.ts:105` | E2E-Test „a long title is cut with …“ (Mobile Safari) wackelt: Er überschreibt den Titel per `textContent` direkt nach `goto`; rendert React unter Parallel-Last danach neu, ist das Element ersetzt und `boundingBox()` liefert `null`. Einmal rot im vollen Lauf am 2026-11-26, einzeln 3× grün | Ein wackelnder Test macht die E2E-Suite unzuverlässig und verdeckt echte Regressionen | Low | PROJ-2 | ef3d076 | |
| TD-2 | Open | `src/features/wohnungen/components/register-abschreibungsplan.test.tsx:107` | Unit-Test „AC-13: suggests the switch year …“ rendert einen degressiven Plan ohne Wechseljahr (120 Zeilen, doppelt: Tabelle und Handy-Liste) und überschritt im vollen `npm run check` unter Last die 5-s-Grenze (5,18 s); einzeln 1,35 s, im zweiten Gesamtlauf grün (2026-11-27); beim `/build PROJ-5` (2026-11-27) erneut in 2 von 5 vollen Läufen rot (Zeitüberschreitung), einzeln jeweils grün; beim `/build PROJ-5` BUG-1 (2026-11-27, parallel lief ein Dev-Server) 7 Tests in 3 Dateien über 5 s (5,3–12,5 s): zusätzlich `abschreibungsplan-tabelle.test.tsx` und `wohnung-detail.test.tsx` (PROJ-4-Block), einzeln 40/40 grün; beim `/build PROJ-6` (2026-11-27) in allen 5 vollen Läufen 1–8 Zeitüberschreitungen (zusätzlich je einmal `mieter-detail.test.tsx` und `register-hausgeld.test.tsx`), einzeln jeweils grün – die Abschlussprüfung brach deshalb vor dem Build ab, der Build lief danach einzeln grün | Tests an der Zeitgrenze machen die Abschlussprüfung zufällig rot – inzwischen in drei Dateien. Verschwindet voraussichtlich mit PROJ-4 BUG-1 (kürzerer Plan); sonst Test verschlanken – die Grenze anheben nur mit Zustimmung (SEC-08) | Low | PROJ-4 | ad04d53 | |

## Archive (Resolved)
_Moved here by `/cleanup`, one line each: ID, path, what, resolving commit._
