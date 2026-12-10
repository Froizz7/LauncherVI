/** Flat dark surface, the same neutral ground as the Essential UI. */
export function Aurora(_props: { seed?: string; still?: boolean }) {
  return <div className="pointer-events-none absolute inset-0 bg-ground" aria-hidden />
}
