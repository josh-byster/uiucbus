import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function formatSecondsAgo(seconds: number): string {
  const s = Math.max(0, Math.round(seconds))
  return s < 120 ? `${s}s ago` : `${Math.floor(s / 60)} min ago`
}
