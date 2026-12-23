import { cache } from "react"
import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { getStop } from "@/lib/cumtd"
import { getStopName } from "@/lib/stops"
import { TrackPageClient } from "./track-page-client"

interface TrackingPageProps {
  params: Promise<{ id: string }>
}

/**
 * Resolve a stop's name, or null if the stop doesn't exist. Stops missing from
 * the bundled list may just be newer than it, so check with CUMTD. If that
 * lookup fails, fall back to the ID rather than hiding a stop that may be real.
 */
const resolveStopName = cache(async (id: string): Promise<string | null> => {
  const bundledName = getStopName(id)
  if (bundledName) return bundledName

  try {
    const { stops } = await getStop(id)
    if (stops?.length === 0) return null
    return stops?.[0]?.stop_name ?? id
  } catch (error) {
    console.error("Stop lookup error:", error)
    return id
  }
})

export async function generateMetadata({
  params,
}: TrackingPageProps): Promise<Metadata> {
  const { id } = await params
  const stopName = await resolveStopName(id)
  if (!stopName) notFound()
  const title = `${stopName} — Live Departures`
  const description = `Real-time bus departures from ${stopName} in Champaign-Urbana. View upcoming buses, routes, and estimated arrival times.`

  return {
    title,
    description,
    openGraph: {
      title,
      description,
      url: `/track/${id}`,
    },
    twitter: {
      card: "summary",
      title,
      description,
    },
    alternates: {
      canonical: `/track/${id}`,
    },
  }
}

export default async function TrackingPage({ params }: TrackingPageProps) {
  const { id } = await params
  const stopName = await resolveStopName(id)
  if (!stopName) notFound()

  return <TrackPageClient stopId={id} stopName={stopName} />
}
