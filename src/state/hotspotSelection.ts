import { useSyncExternalStore } from 'react'
import type { CarPartId } from '../data/skillHotspots'

let activeHotspot: CarPartId = 'front-wing'
const listeners = new Set<() => void>()

export function setActiveHotspot(id: CarPartId) {
  if (activeHotspot === id) return
  activeHotspot = id
  listeners.forEach((fn) => fn())
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export function useActiveHotspot(): CarPartId {
  return useSyncExternalStore(
    subscribe,
    () => activeHotspot,
    () => 'front-wing',
  )
}
