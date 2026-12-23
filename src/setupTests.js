import { expect } from "vite-plus/test"

// https://github.com/jest-community/snapshot-diff
const SNAPSHOT_TITLE = "Snapshot Diff:\n"

expect.addSnapshotSerializer({
  test(value) {
    return typeof value === "string" && value.indexOf(SNAPSHOT_TITLE) === 0
  },
  print(value) {
    return value
  },
})

const consoleWarn = console.warn

console.warn = function filterWarnings(msg, ...args) {
  // Stop logging React warnings we shouldn’t be doing anything about at this time.
  const supressedWarnings = [
    "Warning: componentWillMount",
    "Warning: componentWillReceiveProps",
    "Warning: componentWillUpdate",
  ]

  if (!supressedWarnings.some((entry) => msg.includes(entry))) {
    consoleWarn.apply(console, ...args)
  }
}
