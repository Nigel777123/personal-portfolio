import { garageFlags } from './garageStore'

/**
 * Pure-DOM hover label ("PROJECTS // PIT WALL"). Written to by R3F hover handlers and a
 * pointermove listener; it never touches React state, matching TelemetryCursor's approach.
 */
let labelEl: HTMLElement | null = null
let lastText: string | null = null
let lastVariant: 'section' | 'toy' = 'section'

export function registerGarageLabel(node: HTMLElement | null) {
  labelEl = node
  lastText = null
  lastVariant = 'section'
}

export function setGarageLabel(text: string | null, variant: 'section' | 'toy' = 'section') {
  if (typeof document === 'undefined') return

  // Lets TelemetryCursor lock its ring while a 3D object is hovered
  if (text) document.body.dataset.garageHover = 'true'
  else delete document.body.dataset.garageHover

  if (!labelEl || (lastText === text && lastVariant === variant)) return
  lastText = text
  lastVariant = variant

  if (text) {
    labelEl.textContent = text
    labelEl.dataset.variant = variant
    labelEl.dataset.visible = 'true'
    if (garageFlags.coarsePointer) {
      // Touch: fixed tag near the view centre instead of following a pointer
      labelEl.style.transform = `translate3d(${window.innerWidth / 2}px, ${window.innerHeight * 0.4}px, 0) translateX(-50%)`
    }
  } else {
    labelEl.dataset.visible = 'false'
  }
}

export function moveGarageLabel(x: number, y: number) {
  if (!labelEl || garageFlags.coarsePointer) return
  labelEl.style.transform = `translate3d(${x + 16}px, ${y + 20}px, 0)`
}
