import { StrictMode, useEffect, useState } from "react"
import { createRoot } from "react-dom/client"
import { App } from "./App"
import { UpdateScreen } from "./features/updater/update-screen"
import { inTauri } from "./lib/api"
import "./styles.css"

function Root() {
  const [isUpdater, setIsUpdater] = useState(false)
  useEffect(() => {
    if (!inTauri) return
    void import("@tauri-apps/api/window").then(({ getCurrentWindow }) => {
      setIsUpdater(getCurrentWindow().label === "updater")
    })
  }, [])
  return isUpdater ? <UpdateScreen /> : <App />
}

// Inside the window the system's glass (Mica) shows through; elsewhere, a solid ground.
if (inTauri && navigator.userAgent.includes("Windows")) document.body.classList.add("has-glass")
document.addEventListener("contextmenu", (e) => {
  if (!(e.target as HTMLElement).closest("input, textarea, [data-selectable]")) e.preventDefault()
})

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <Root />
  </StrictMode>,
)
