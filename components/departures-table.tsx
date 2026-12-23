"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import { BusFront, RefreshCw } from "lucide-react"
import { Button } from "@/components/ui/button"
import { DepartureRow } from "@/components/departure-row"
import { formatSecondsAgo } from "@/lib/utils"
import type { Departure, StopPoint } from "@/lib/types"

interface DeparturesTableProps {
  stopId: string
  onStatusChange?: (secondsAgo: number | null, refresh: () => void) => void
}

const POLL_INTERVAL = 30_000
// Once data is this old, drop buses that should already have left
const STALE_AFTER_SECONDS = 60

export function DeparturesTable({
  stopId,
  onStatusChange,
}: DeparturesTableProps) {
  const [departures, setDepartures] = useState<Departure[]>([])
  const [stopPoints, setStopPoints] = useState<StopPoint[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null)
  const [secondsAgo, setSecondsAgo] = useState(0)
  const [serverTime, setServerTime] = useState(0)
  const [pullDistance, setPullDistance] = useState(0)
  const [isRefreshing, setIsRefreshing] = useState(false)
  const touchStartY = useRef(0)
  const containerRef = useRef<HTMLDivElement>(null)

  // Fetch stop points once for map pins
  useEffect(() => {
    fetch(`/api/stop?stop_id=${encodeURIComponent(stopId)}`, {
      cache: "no-store",
    })
      .then((res) => res.json())
      .then((data) => {
        if (data.stops?.[0]?.stop_points) {
          setStopPoints(data.stops[0].stop_points)
        }
      })
      .catch(() => {})
  }, [stopId])

  const fetchDepartures = useCallback(async () => {
    try {
      const res = await fetch(
        `/api/departures?stop_id=${encodeURIComponent(stopId)}`,
        { cache: "no-store" }
      )
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      const data = await res.json()
      setDepartures(data.departures || [])
      setError(null)
      // Count down from CUMTD's clock; the phone's may be wrong
      setServerTime(data.time ? new Date(data.time).getTime() : Date.now())
      setSecondsAgo(0)
      setLastUpdated(new Date())
    } catch {
      setError("Failed to load departures.")
    } finally {
      setLoading(false)
    }
  }, [stopId])

  // Initial fetch + polling. Pause while the tab is hidden and refresh as soon
  // as it's visible again, so unlocking a phone never shows old times.
  useEffect(() => {
    const refreshIfVisible = () => {
      if (!document.hidden) fetchDepartures()
    }
    fetchDepartures()
    const interval = setInterval(refreshIfVisible, POLL_INTERVAL)
    document.addEventListener("visibilitychange", refreshIfVisible)
    return () => {
      clearInterval(interval)
      document.removeEventListener("visibilitychange", refreshIfVisible)
    }
  }, [fetchDepartures])

  // Give the parent a working refresh, and clear the previous stop's age
  useEffect(() => {
    onStatusChange?.(null, fetchDepartures)
  }, [onStatusChange, fetchDepartures])

  // "Updated X seconds ago" ticker — report to parent if callback provided
  useEffect(() => {
    if (!lastUpdated) return
    const interval = setInterval(() => {
      const s = Math.round((Date.now() - lastUpdated.getTime()) / 1000)
      setSecondsAgo(s)
      onStatusChange?.(s, fetchDepartures)
    }, 1000)
    onStatusChange?.(0, fetchDepartures)
    return () => clearInterval(interval)
  }, [lastUpdated, onStatusChange, fetchDepartures])

  // Pull-to-refresh handlers
  const PULL_THRESHOLD = 80

  const handleTouchStart = useCallback((e: React.TouchEvent) => {
    if (containerRef.current?.scrollTop === 0) {
      touchStartY.current = e.touches[0].clientY
    }
  }, [])

  const handleTouchMove = useCallback((e: React.TouchEvent) => {
    if (!touchStartY.current) return
    const delta = e.touches[0].clientY - touchStartY.current
    setPullDistance(Math.min(Math.max(delta * 0.5, 0), 120))
  }, [])

  const handleTouchEnd = useCallback(async () => {
    if (pullDistance >= PULL_THRESHOLD) {
      setIsRefreshing(true)
      await fetchDepartures()
      setIsRefreshing(false)
    }
    setPullDistance(0)
    touchStartY.current = 0
  }, [pullDistance, fetchDepartures])

  const now = serverTime + secondsAgo * 1000
  const visibleDepartures =
    secondsAgo > STALE_AFTER_SECONDS
      ? departures.filter((dep) => new Date(dep.expected).getTime() >= now)
      : departures

  if (loading) {
    return (
      <div className="min-h-0 flex-1 space-y-2 overflow-y-auto">
        {Array.from({ length: 4 }).map((_, i) => (
          <div
            key={i}
            className="flex animate-pulse items-center gap-3 rounded-lg border border-border/50 bg-card/50 p-3 sm:gap-4 sm:p-4"
          >
            {/* Route badge */}
            <div className="h-12 w-16 shrink-0 rounded-lg bg-muted" />
            {/* Destination info */}
            <div className="min-w-0 flex-1">
              <div className="h-5 w-36 rounded bg-muted" />
              <div className="mt-1.5 h-3.5 w-44 rounded bg-muted" />
              <div className="mt-1 h-3.5 w-20 rounded bg-muted" />
            </div>
            {/* ETA */}
            <div className="flex shrink-0 items-baseline gap-1">
              <div className="h-8 w-10 rounded bg-muted" />
              <div className="h-3.5 w-6 rounded bg-muted" />
            </div>
            {/* Map pin */}
            <div className="h-5 w-5 shrink-0 rounded-full bg-muted" />
          </div>
        ))}
      </div>
    )
  }

  // Keep the last departures on screen and flag that they may be out of date.
  // With none to show, don't claim there are no buses: we just don't know.
  if (error && visibleDepartures.length === 0) {
    return (
      <div className="flex flex-col items-center gap-3 py-8">
        <p className="text-sm text-destructive">{error}</p>
        <Button variant="outline" size="sm" onClick={fetchDepartures}>
          <RefreshCw className="mr-2 h-4 w-4" />
          Retry
        </Button>
      </div>
    )
  }

  return (
    <div
      ref={containerRef}
      className="min-h-0 flex-1 overflow-y-auto overscroll-contain"
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
    >
      {/* Pull-to-refresh indicator */}
      {(pullDistance > 0 || isRefreshing) && (
        <div
          className="flex items-center justify-center overflow-hidden transition-[height] duration-200"
          style={{ height: isRefreshing ? 40 : pullDistance }}
        >
          <RefreshCw
            className={`h-5 w-5 text-muted-foreground ${isRefreshing ? "animate-spin" : ""}`}
            style={{
              opacity: Math.min(pullDistance / PULL_THRESHOLD, 1),
              transform: `rotate(${pullDistance * 2}deg)`,
            }}
          />
        </div>
      )}

      {error && (
        <p role="alert" className="pb-3 text-center text-sm text-destructive">
          Couldn&apos;t refresh. These times may be out of date.
        </p>
      )}

      {visibleDepartures.length === 0 ? (
        <div className="flex flex-col items-center gap-3 py-16">
          <div className="rounded-full bg-muted p-4">
            <BusFront className="h-8 w-8 text-muted-foreground" />
          </div>
          <div className="text-center">
            <p className="font-medium">No upcoming departures</p>
            <p className="mt-1 text-sm text-muted-foreground">
              No buses are due here in the next hour.
            </p>
          </div>
        </div>
      ) : (
        <div className="space-y-2">
          {visibleDepartures.map((dep) => (
            <DepartureRow
              key={`${dep.vehicle_id}-${dep.trip?.trip_id}-${dep.stop_id}-${dep.scheduled}`}
              departure={dep}
              now={now}
              stopPoint={stopPoints.find((sp) => sp.stop_id === dep.stop_id)}
            />
          ))}
        </div>
      )}

      {!onStatusChange && lastUpdated && (
        <div className="mt-4 flex items-center justify-center gap-1.5 text-xs text-muted-foreground">
          <span>Updated {formatSecondsAgo(secondsAgo)}</span>
          <Button
            variant="ghost"
            size="icon"
            className="h-5 w-5"
            onClick={fetchDepartures}
          >
            <RefreshCw className="h-3 w-3" />
          </Button>
        </div>
      )}
    </div>
  )
}
