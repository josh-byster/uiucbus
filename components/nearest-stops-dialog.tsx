"use client"

import { useCallback, useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { Loader2, MapPin } from "lucide-react"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import type { Stop } from "@/lib/types"

interface NearestStopsDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function NearestStopsDialog({
  open,
  onOpenChange,
}: NearestStopsDialogProps) {
  const router = useRouter()
  const [stops, setStops] = useState<Stop[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<{
    title: string
    hint: string
  } | null>(null)
  const [showAll, setShowAll] = useState(false)

  useEffect(() => {
    if (!open) return

    setLoading(true)
    setError(null)
    setStops([])
    setShowAll(false)

    if (!navigator.geolocation) {
      setError({
        title: "Location isn't available.",
        hint: "Your browser doesn't support location on this page.",
      })
      setLoading(false)
      return
    }

    // Ignore results that arrive after the dialog is closed or reopened
    let cancelled = false

    navigator.geolocation.getCurrentPosition(
      async (position) => {
        if (cancelled) return
        try {
          const { latitude, longitude } = position.coords
          const res = await fetch(
            `/api/nearest?lat=${latitude}&lon=${longitude}`,
            { cache: "no-store" }
          )
          if (!res.ok) throw new Error(`HTTP ${res.status}`)
          const data = await res.json()
          if (cancelled) return
          setStops(data.stops || [])
        } catch {
          if (cancelled) return
          setError({
            title: "Failed to fetch nearby stops.",
            hint: "Please try again in a moment.",
          })
        } finally {
          if (!cancelled) setLoading(false)
        }
      },
      (positionError) => {
        if (cancelled) return
        setError(
          positionError.code === positionError.PERMISSION_DENIED
            ? {
                title: "Location services are not enabled.",
                hint: "Please enable location access in your browser settings and try again.",
              }
            : {
                title: "Couldn't find your location.",
                hint: "Please try again in a moment.",
              }
        )
        setLoading(false)
      },
      { enableHighAccuracy: false, timeout: 10_000, maximumAge: 60_000 }
    )

    return () => {
      cancelled = true
    }
  }, [open])

  const handleStopClick = useCallback(
    (stop: Stop) => {
      onOpenChange(false)
      router.push(`/track/${stop.stop_id}`)
    },
    [router, onOpenChange]
  )

  const displayed = showAll ? stops.slice(0, 10) : stops.slice(0, 5)

  // base-ui onOpenChange passes (open, eventDetails) — wrap to match our prop type
  const handleOpenChange = useCallback(
    (nextOpen: boolean) => {
      onOpenChange(nextOpen)
    },
    [onOpenChange]
  )

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <MapPin className="h-5 w-5" />
            Nearest Stops
          </DialogTitle>
        </DialogHeader>

        {loading && (
          <div className="flex items-center justify-center py-8">
            <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
          </div>
        )}

        {error && (
          <div className="flex flex-col items-center gap-3 py-8">
            <div className="rounded-full bg-muted p-3">
              <MapPin className="h-6 w-6 text-muted-foreground" />
            </div>
            <div className="text-center">
              <p className="font-medium">{error.title}</p>
              <p className="mt-1 text-sm text-muted-foreground">{error.hint}</p>
            </div>
          </div>
        )}

        {!loading && !error && stops.length === 0 && (
          <p className="py-4 text-center text-sm text-muted-foreground">
            No stops found nearby.
          </p>
        )}

        {!loading && !error && displayed.length > 0 && (
          <div className="space-y-1">
            {displayed.map((stop) => (
              <button
                key={stop.stop_id}
                onClick={() => handleStopClick(stop)}
                className="flex w-full items-center justify-between rounded-md px-3 py-2 text-sm hover:bg-accent"
              >
                <span>{stop.stop_name}</span>
                {stop.distance !== undefined && (
                  <span className="text-muted-foreground">
                    {(stop.distance / 5280).toFixed(2)} mi
                  </span>
                )}
              </button>
            ))}
            {!showAll && stops.length > 5 && (
              <button
                onClick={() => setShowAll(true)}
                className="w-full rounded-md px-3 py-2 text-sm text-muted-foreground hover:bg-accent"
              >
                Show more...
              </button>
            )}
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}
