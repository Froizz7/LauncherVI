// One-time: carry preferences over from the launcher's earlier localStorage names.
for (const key of Object.keys(localStorage)) {
  for (const old of ["launchervi.", "vilauncher."]) {
    if (!key.startsWith(old)) continue
    const next = "palmetto." + key.slice(old.length)
    if (localStorage.getItem(next) === null) localStorage.setItem(next, localStorage.getItem(key)!)
  }
}
