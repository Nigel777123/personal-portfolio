import { useCallback, useSyncExternalStore } from 'react'
import { useMotionPreference } from './useMotionPreference'

const STORAGE_KEY = 'portfolio_reduce_effects'
const listeners = new Set<() => void>()

function readStored(): boolean {
  if (typeof window === 'undefined') return false
  try {
    return window.localStorage.getItem(STORAGE_KEY) === 'true'
  } catch {
    return false
  }
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  const onStorage = (e: StorageEvent) => {
    if (e.key === STORAGE_KEY) listener()
  }
  window.addEventListener('storage', onStorage)
  return () => {
    listeners.delete(listener)
    window.removeEventListener('storage', onStorage)
  }
}

export function setReduceEffectsStored(value: boolean) {
  try {
    window.localStorage.setItem(STORAGE_KEY, value ? 'true' : 'false')
  } catch {
    // ignore storage errors
  }
  listeners.forEach((fn) => fn())
}

/**
 * Combines OS `prefers-reduced-motion: reduce` with the persisted in-app
 * "Reduce effects" toggle.
 */
export function useReduceEffects() {
  const osReduced = useMotionPreference()
  const userReduced = useSyncExternalStore(subscribe, readStored, () => false)

  const toggleReduceEffects = useCallback(() => {
    setReduceEffectsStored(!readStored())
  }, [])

  return {
    osReduced,
    userReduced,
    reduceEffects: osReduced || userReduced,
    toggleReduceEffects,
  }
}
