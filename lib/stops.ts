import type { StopSearchEntry } from "./types"
import allStops from "./allstops.json"

const stops: StopSearchEntry[] = allStops

const MAX_RESULTS = 8

// Riders type "1st and Green"; the stop list spells ordinals out.
const ORDINALS: Record<string, string> = {
  "1st": "first",
  "2nd": "second",
  "3rd": "third",
  "4th": "fourth",
  "5th": "fifth",
  "6th": "sixth",
  "7th": "seventh",
  "8th": "eighth",
  "9th": "ninth",
}

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/['’.]/g, "")
    .split(/[^a-z0-9]+/)
    .filter((word) => word && word !== "and")
    .map((word) => ORDINALS[word] ?? word)
}

const searchIndex = stops.map((stop) => ({
  stop,
  id: stop.stop_id.toLowerCase(),
  words: tokenize(stop.stop_name),
}))

/** Lower is a better match; null means the stop doesn't match. */
function rank(
  entry: (typeof searchIndex)[number],
  rawQuery: string,
  queryWords: string[]
): number | null {
  if (entry.id === rawQuery) return 0
  if (queryWords.length > 0) {
    if (queryWords.every((q, i) => entry.words[i]?.startsWith(q))) return 1
    if (queryWords.every((q) => entry.words.some((w) => w.startsWith(q)))) {
      return 2
    }
    if (queryWords.every((q) => entry.words.some((w) => w.includes(q)))) {
      return 3
    }
  }
  return entry.id.startsWith(rawQuery) ? 4 : null
}

export function searchStops(query: string): StopSearchEntry[] {
  const rawQuery = query.trim().toLowerCase()
  if (!rawQuery) return []

  const queryWords = tokenize(rawQuery)
  return searchIndex
    .flatMap((entry) => {
      const score = rank(entry, rawQuery, queryWords)
      return score === null ? [] : [{ stop: entry.stop, score }]
    })
    .sort((a, b) => a.score - b.score)
    .slice(0, MAX_RESULTS)
    .map(({ stop }) => stop)
}

const namesById = new Map(stops.map((s) => [s.stop_id, s.stop_name]))

export function getStopName(stopId: string): string | undefined {
  return namesById.get(stopId.split(":")[0])
}

export { stops as allStops }
