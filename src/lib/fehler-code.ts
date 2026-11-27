// Shared by the area features (PROJ-3, PROJ-5): moved from src/features/wohnungen/wohnung.data.ts
// with PROJ-5. Logs carry area, record ID and this code - never input values (PROJ-3 AC-36,
// PROJ-5 AC-26).

/** Reduces an error to a code for logs: a database/PostgREST code or the error's name - never its message. */
export function fehlerCode(fehler: unknown): string {
  const ursache = fehler instanceof Error ? (fehler.cause as { code?: unknown } | undefined) : undefined
  const code = ursache && typeof ursache === 'object' ? ursache.code : undefined
  if (typeof code === 'string' && /^(?:[0-9A-Z]{5}|PGRST\d{3})$/.test(code)) return code
  return fehler instanceof Error ? fehler.name : 'unbekannt'
}
