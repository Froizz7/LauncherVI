import { useEffect, useState } from "react"
import { Button } from "@/components/ui/button"
import { Group, Row } from "@/components/ui/group"
import { Switch } from "@/components/ui/switch"
import { type Dict, useT } from "@/lib/i18n"
import { run, useStore } from "@/lib/store"
import type { ControllerControl } from "@/lib/types"

const ESCAPE = 27
const MODIFIERS = [16, 17, 18, 91, 92]
const NAMED: Record<number, string> = { 8: "Backspace", 9: "Tab", 13: "Enter", 32: "Space", 37: "←", 38: "↑", 39: "→", 40: "↓" }

function isLetterOrDigit(code: number): boolean {
  return (code >= 0x30 && code <= 0x39) || (code >= 0x41 && code <= 0x5a)
}

export function ControllerKeysGroup() {
  const { t } = useT()
  const keys = useStore((s) => s.snap)!.settings.controller_keys
  const [capturing, setCapturing] = useState<string | null>(null)

  useEffect(() => {
    if (capturing === null) return
    const onKey = (event: KeyboardEvent) => {
      if (MODIFIERS.includes(event.keyCode)) return
      event.preventDefault()
      event.stopPropagation()
      const id = capturing
      setCapturing(null)
      if (event.keyCode !== ESCAPE) void run({ type: "set_controller_key", control: id, key: event.keyCode })
    }
    window.addEventListener("keydown", onKey, true)
    return () => window.removeEventListener("keydown", onKey, true)
  }, [capturing])

  const keyLabel = (code: number) => {
    if (NAMED[code]) return NAMED[code]
    if (isLetterOrDigit(code)) return String.fromCharCode(code)
    return `${t.controllerKeysKeyPrefix} ${code}`
  }

  const controlLabel = (control: ControllerControl) => {
    const key = `ck_${control.id}` as keyof Dict
    return t[key] ?? control.label
  }

  const changed = keys.controls.filter((control) => control.key !== control.default_key)

  return (
    <Group
      title={t.controllerKeysTitle}
      description={t.controllerKeysDesc}
      action={
        changed.length > 0 ? (
          <Button
            size="sm"
            variant="ghost"
            onClick={async () => {
              for (const control of changed) await run({ type: "set_controller_key", control: control.id, key: null })
            }}
          >
            {t.controllerKeysResetAll}
          </Button>
        ) : undefined
      }
    >
      <Row label={t.controllerKeysOn} hint={t.controllerKeysOnHint}>
        <Switch
          checked={keys.on}
          onCheckedChange={(on) => void run({ type: "set_controller_keys", on })}
          aria-label={t.controllerKeysOn}
        />
      </Row>
      {keys.controls.map((control) => (
        <Row
          key={control.id}
          label={controlLabel(control)}
          hint={control.key !== control.default_key ? `${t.controllerKeysDefault} ${keyLabel(control.default_key)}` : undefined}
        >
          <span className="min-w-14 text-right font-mono text-secondary text-fg-2">{keyLabel(control.key)}</span>
          <Button
            size="sm"
            variant={capturing === control.id ? "primary" : "ghost"}
            onClick={() => setCapturing(capturing === control.id ? null : control.id)}
          >
            {capturing === control.id ? t.controllerKeysPress : t.controllerKeysChange}
          </Button>
          {control.key !== control.default_key && (
            <Button size="sm" variant="ghost" onClick={() => void run({ type: "set_controller_key", control: control.id, key: null })}>
              {t.controllerKeysReset}
            </Button>
          )}
        </Row>
      ))}
    </Group>
  )
}
