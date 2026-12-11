import { RefreshCw, TriangleAlert } from "lucide-react"
import { Component, type ReactNode } from "react"
import { Button } from "@/components/ui/button"
import { t } from "@/i18n"

interface Props {
  children: ReactNode
}

interface State {
  error: Error | null
}

/** Catches a render error so one broken view never leaves a blank window. */
export class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null }

  static getDerivedStateFromError(error: Error): State {
    return { error }
  }

  componentDidCatch(error: Error, info: { componentStack?: string | null }) {
    // i18n-ignore: developer console text.
    console.error("Palmetto Launcher render error", error, info.componentStack)
  }

  render() {
    if (!this.state.error) return this.props.children
    return (
      <div className="flex h-full flex-col items-center justify-center gap-5 bg-ground px-8 text-center">
        <span className="grid size-14 place-items-center rounded-full bg-bad/14 text-bad">
          <TriangleAlert className="size-7" />
        </span>
        <div className="max-w-md space-y-2">
          <h1 className="font-display text-section font-semibold text-fg">{t("shell.error.title")}</h1>
          <p className="text-body text-fg-3">{t("shell.error.body")}</p>
        </div>
        <Button variant="primary" onClick={() => window.location.reload()}>
          <RefreshCw /> {t("shell.error.reload")}
        </Button>
      </div>
    )
  }
}
