"use client"

import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react"
import { useRouter } from "next/navigation"
import { MapPin, Search, X } from "lucide-react"
import { searchStops } from "@/lib/stops"
import type { StopSearchEntry } from "@/lib/types"

interface StopSearchProps {
  onNearestClick?: () => void
  onSelect?: (stop: StopSearchEntry) => void
  compact?: boolean
  /** Focus the input on page load on touch-first devices. */
  autoFocusOnMobile?: boolean
}

export function StopSearch({
  onNearestClick,
  onSelect,
  compact,
  autoFocusOnMobile,
}: StopSearchProps) {
  const router = useRouter()
  const listId = useId()
  const inputRef = useRef<HTMLInputElement>(null)
  const [query, setQuery] = useState("")
  const [focused, setFocused] = useState(false)
  const [activeIndex, setActiveIndex] = useState(0)

  useEffect(() => {
    if (autoFocusOnMobile && window.matchMedia("(pointer: coarse)").matches) {
      inputRef.current?.focus()
    }
  }, [autoFocusOnMobile])

  const results = useMemo(() => searchStops(query), [query])

  const updateQuery = useCallback((value: string) => {
    setQuery(value)
    setActiveIndex(0)
  }, [])

  const showResults = focused && query.trim().length > 0

  const handleSelect = useCallback(
    (stop: StopSearchEntry) => {
      updateQuery("")
      // Dismiss the on-screen keyboard so it doesn't cover the departures
      inputRef.current?.blur()
      if (onSelect) {
        onSelect(stop)
      } else {
        router.push(`/track/${stop.stop_id}`)
      }
    },
    [router, onSelect, updateQuery]
  )

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (e.key === "Escape") {
        updateQuery("")
        return
      }
      if (!showResults || results.length === 0) return

      if (e.key === "ArrowDown") {
        e.preventDefault()
        setActiveIndex((prev) => (prev + 1) % results.length)
      } else if (e.key === "ArrowUp") {
        e.preventDefault()
        setActiveIndex((prev) => (prev - 1 + results.length) % results.length)
      } else if (e.key === "Enter") {
        e.preventDefault()
        handleSelect(results[activeIndex])
      }
    },
    [showResults, results, activeIndex, handleSelect, updateQuery]
  )

  return (
    <div className="relative w-full max-w-xl">
      <div
        className={`flex items-center gap-3 rounded-full border bg-background shadow-lg outline outline-2 outline-transparent transition-all duration-300 ease-out focus-within:shadow-xl focus-within:outline-ring/40 ${compact ? "px-4 py-2" : "px-5 py-3"}`}
      >
        <Search
          className={`shrink-0 text-muted-foreground ${compact ? "h-4 w-4" : "h-5 w-5"}`}
        />
        <input
          ref={inputRef}
          type="text"
          value={query}
          onChange={(e) => updateQuery(e.target.value)}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          onKeyDown={handleKeyDown}
          placeholder="Search for a bus stop..."
          aria-label="Search for a bus stop"
          role="combobox"
          aria-expanded={showResults}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={
            showResults && results.length > 0
              ? `${listId}-${activeIndex}`
              : undefined
          }
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          enterKeyHint="search"
          className={`w-full bg-transparent outline-none placeholder:text-muted-foreground/60 ${compact ? "text-base sm:text-sm" : "text-base"}`}
        />
        {query && (
          <button
            type="button"
            aria-label="Clear search"
            // Keep focus (and the mobile keyboard) in the input
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => updateQuery("")}
            className="shrink-0 text-muted-foreground hover:text-foreground"
          >
            <X className="h-4 w-4" />
          </button>
        )}
        {onNearestClick && (
          <button
            type="button"
            onClick={onNearestClick}
            className="shrink-0 rounded-full p-1 text-muted-foreground hover:bg-accent hover:text-foreground"
            aria-label="Find nearest stops"
          >
            <MapPin className="h-5 w-5" />
          </button>
        )}
      </div>

      {showResults && (
        <div className="absolute top-full right-0 left-0 z-50 mt-2 animate-in overflow-hidden rounded-2xl border bg-popover shadow-xl duration-200 fade-in slide-in-from-top-2">
          {results.length === 0 ? (
            <p className="px-5 py-4 text-center text-sm text-muted-foreground">
              No stops found.
            </p>
          ) : (
            <ul
              id={listId}
              role="listbox"
              className="max-h-[50dvh] overflow-y-auto"
            >
              {results.map((stop, i) => (
                <li
                  key={stop.stop_id}
                  id={`${listId}-${i}`}
                  role="option"
                  aria-selected={i === activeIndex}
                >
                  <button
                    type="button"
                    tabIndex={-1}
                    onMouseDown={(e) => {
                      e.preventDefault()
                      handleSelect(stop)
                    }}
                    onMouseEnter={() => setActiveIndex(i)}
                    className={`flex w-full items-center gap-3 px-5 py-3 text-left text-sm transition-colors hover:bg-accent ${
                      i === activeIndex ? "bg-accent/50" : ""
                    }`}
                  >
                    <span className="rounded bg-muted px-1.5 py-0.5 font-mono text-xs text-muted-foreground">
                      {stop.stop_id}
                    </span>
                    <span>{stop.stop_name}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  )
}
