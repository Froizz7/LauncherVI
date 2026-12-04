import { useTheme } from "@/lib/theme"

/** Clean dark surface backdrop with a soft, minimal top glow. */
export function Aurora(_props: { seed?: string; still?: boolean }) {
  const theme = useTheme()
  if (theme === "light" || theme === "calm" || theme === "paws") {
    return <div className="pointer-events-none absolute inset-0 bg-ground" aria-hidden />
  }
  return (
    <div
      className="pointer-events-none absolute inset-0"
      aria-hidden
      style={{
        background:
          "radial-gradient(85% 95% at 12% 0%, rgb(6 182 212 / 0.11), transparent 58%), radial-gradient(65% 80% at 88% 12%, rgb(59 130 246 / 0.07), transparent 55%), linear-gradient(180deg, #0d1424 0%, #080c14 100%)",
      }}
    />
  )
}
