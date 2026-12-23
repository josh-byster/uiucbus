import type { SavedStop } from "./types"

const STORAGE_KEY = "savedStops"
const MAX_SAVED = 5

export function getSavedStops(): SavedStop[] {
  if (typeof window === "undefined") return []
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    const stops = raw ? JSON.parse(raw) : []
    return Array.isArray(stops) ? stops : []
  } catch {
    return []
  }
}

function writeSavedStops(stops: SavedStop[]) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(stops))
  } catch {
    // Storage can be full or blocked; recents are optional, so carry on.
    return
  }
  window.dispatchEvent(new Event("storage"))
}

export function addSavedStop(stop: SavedStop): SavedStop[] {
  const stops = getSavedStops().filter((s) => s.id !== stop.id)
  stops.unshift(stop)
  const updated = stops.slice(0, MAX_SAVED)
  writeSavedStops(updated)
  return updated
}

export function removeSavedStop(stopId: string): SavedStop[] {
  const updated = getSavedStops().filter((s) => s.id !== stopId)
  writeSavedStops(updated)
  return updated
}

export function clearSavedStops(): void {
  writeSavedStops([])
}

export function isStopSaved(stopId: string): boolean {
  return getSavedStops().some((s) => s.id === stopId)
}
