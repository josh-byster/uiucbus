"use client"

import { useState } from "react"
import { MapPin } from "lucide-react"
import { Button } from "@/components/ui/button"
import { BusLocationDialog } from "@/components/bus-location-dialog"
import { getStopName } from "@/lib/stops"
import type { Departure, StopPoint } from "@/lib/types"

interface DepartureRowProps {
  departure: Departure
  stopPoint?: StopPoint
  /** Current time by CUMTD's clock, in epoch ms */
  now: number
}

/**
 * Split "17W Cherry" into its posted route code and name. The API's separate
 * direction field can be null or "N/A", so it can't be relied on for the code.
 */
function splitHeadsign(headsign: string, routeName: string) {
  const [code, ...rest] = headsign.trim().split(/\s+/)
  return rest.length > 0 && code.startsWith(routeName)
    ? { code, name: rest.join(" ") }
    : { code: routeName, name: headsign }
}

export function DepartureRow({ departure, stopPoint, now }: DepartureRowProps) {
  const [dialogOpen, setDialogOpen] = useState(false)

  // Round down: better to be a little early to the stop than to miss the bus
  const minutes = Math.floor(
    (new Date(departure.expected).getTime() - now) / 60_000
  )
  const isArriving = minutes < 1
  const isLive = departure.is_monitored && !!departure.vehicle_id

  const { code, name } = splitHeadsign(
    departure.headsign,
    departure.route.route_short_name || departure.route.route_id
  )
  // Prefer the posted destination. A trip's last stop can differ from it, e.g.
  // on loops, where it's back where the bus started.
  const destinationName =
    departure.trip?.trip_headsign ||
    (departure.destination && getStopName(departure.destination.stop_id))

  const expectedTime = new Date(departure.expected).toLocaleTimeString([], {
    timeZone: "America/Chicago",
    hour: "numeric",
    minute: "2-digit",
  })

  return (
    <>
      <div className="group flex items-center gap-3 rounded-lg border border-border/50 bg-card/50 p-3 transition-colors hover:bg-card/80 sm:gap-4 sm:p-4">
        {/* Route badge */}
        <div
          className="flex h-10 w-14 shrink-0 items-center justify-center rounded-md text-sm font-bold shadow-sm"
          style={{
            backgroundColor: `#${departure.route.route_color}`,
            color: `#${departure.route.route_text_color}`,
          }}
        >
          {code}
        </div>

        {/* Destination info */}
        <div className="min-w-0 flex-1">
          <p className="truncate leading-tight font-semibold">{name}</p>
          {destinationName && (
            <p className="mt-0.5 truncate text-xs text-muted-foreground">
              to {destinationName}
            </p>
          )}
          <p className="mt-0.5 text-xs text-muted-foreground">
            {expectedTime}
            {!isLive && " · Scheduled, not tracked live"}
          </p>
        </div>

        {/* ETA */}
        <div className="shrink-0 text-right">
          {isArriving ? (
            <span className="inline-flex items-center rounded-full bg-green-500/15 px-3 py-1 text-sm font-bold text-green-500">
              NOW
            </span>
          ) : (
            <div className="flex items-baseline gap-0.5">
              <span className="text-2xl leading-none font-bold tabular-nums">
                {minutes}
              </span>
              <span className="text-xs text-muted-foreground">min</span>
            </div>
          )}
        </div>

        {/* Location button */}
        <Button
          variant="ghost"
          size="icon"
          className="shrink-0 text-muted-foreground opacity-60 transition-opacity group-hover:opacity-100 hover:opacity-100"
          onClick={() => setDialogOpen(true)}
          disabled={!departure.vehicle_id}
          aria-label="Show bus location"
        >
          <MapPin className="h-4 w-4" />
        </Button>
      </div>

      {departure.vehicle_id && (
        <BusLocationDialog
          open={dialogOpen}
          onOpenChange={setDialogOpen}
          vehicleId={departure.vehicle_id}
          headsign={departure.headsign}
          stopPoint={stopPoint}
        />
      )}
    </>
  )
}
