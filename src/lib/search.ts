/** Whether a row matches what was typed: any field contains it, ignoring case. An empty query matches all. */
export function matches(query: string, ...fields: (string | undefined)[]): boolean {
  const q = query.trim().toLowerCase()
  return !q || fields.some((field) => field?.toLowerCase().includes(q))
}
