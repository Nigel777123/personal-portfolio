import {
  Box3,
  CanvasTexture,
  Color,
  LinearFilter,
  Mesh,
  MeshStandardMaterial,
  SRGBColorSpace,
  Vector2,
  Vector3,
  type Object3D,
  type Texture,
} from 'three'

export type TyreTreadType = 'slick' | 'intermediate' | 'wet'
export type TyreCompoundId = 'soft' | 'medium' | 'hard' | 'intermediate' | 'wet'

export interface TyreCompoundSpec {
  id: TyreCompoundId
  shortCode: 'S' | 'M' | 'H' | 'I' | 'W'
  label: string
  sidewallColor: string
  treadType: TyreTreadType
  /** Normal-map intensity (0 = smooth slick, 0.45 = light inter grooves, 1.0 = deep wet grooves) */
  normalScale: number
  roughness: number
}

/** Single shared config for the 5 real F1 Pirelli tyre compounds */
export const F1_TYRE_COMPOUNDS: TyreCompoundSpec[] = [
  {
    id: 'soft',
    shortCode: 'S',
    label: 'Soft (C5)',
    sidewallColor: '#e10600',
    treadType: 'slick',
    normalScale: 0,
    roughness: 0.83,
  },
  {
    id: 'medium',
    shortCode: 'M',
    label: 'Medium (C3)',
    sidewallColor: '#facc15',
    treadType: 'slick',
    normalScale: 0,
    roughness: 0.84,
  },
  {
    id: 'hard',
    shortCode: 'H',
    label: 'Hard (C1)',
    sidewallColor: '#f4f4f5',
    treadType: 'slick',
    normalScale: 0,
    roughness: 0.85,
  },
  {
    id: 'intermediate',
    shortCode: 'I',
    label: 'Intermediate',
    sidewallColor: '#22c55e',
    treadType: 'intermediate',
    normalScale: 0.45,
    roughness: 0.87,
  },
  {
    id: 'wet',
    shortCode: 'W',
    label: 'Wet',
    sidewallColor: '#38bdf8',
    treadType: 'wet',
    normalScale: 1.0,
    roughness: 0.89,
  },
]

const COMPOUND_BY_ID = Object.fromEntries(
  F1_TYRE_COMPOUNDS.map((c) => [c.id, c]),
) as Record<TyreCompoundId, TyreCompoundSpec>

/**
 * Clones the GLB's blue Pirelli P ZERO baseColorTexture and remaps ONLY the blue stripe/lettering
 * pixels to the target compound's `sidewallColor` while preserving rubber black & anti-aliased edges.
 */
function createRecoloredSidewallTexture(
  sourceTex: Texture,
  hexColor: string,
  maxAniso: number,
): CanvasTexture | null {
  const img = sourceTex.image as HTMLImageElement | HTMLCanvasElement | ImageBitmap | undefined
  if (!img || !('width' in img) || !('height' in img) || img.width === 0 || img.height === 0) {
    return null
  }

  const canvas = document.createElement('canvas')
  canvas.width = img.width
  canvas.height = img.height
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  if (!ctx) return null

  ctx.drawImage(img as CanvasImageSource, 0, 0)
  const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height)
  const data = imageData.data

  const target = new Color(hexColor)
  const tr = target.r * 255
  const tg = target.g * 255
  const tb = target.b * 255

  for (let i = 0; i < data.length; i += 4) {
    const r = data[i]
    const g = data[i + 1]
    const b = data[i + 2]

    // Detect blue-dominant Pirelli stripe & P ZERO sidewall pixels cleanly
    const blueExcess = b - Math.max(r, g * 0.92)
    if (b > 48 && blueExcess > 18) {
      // Smooth blend weight preserves crisp anti-aliased edges against dark rubber
      const weight = Math.min(1, blueExcess / 75)
      const lum = Math.min(1.12, Math.max(0.28, (0.2 * r + 0.55 * g + 0.95 * b) / 215))
      const nr = Math.min(255, tr * lum)
      const ng = Math.min(255, tg * lum)
      const nb = Math.min(255, tb * lum)
      data[i] = r + (nr - r) * weight
      data[i + 1] = g + (ng - g) * weight
      data[i + 2] = b + (nb - b) * weight
    }
  }

  ctx.putImageData(imageData, 0, 0)

  const tex = new CanvasTexture(canvas)
  tex.flipY = sourceTex.flipY
  tex.wrapS = sourceTex.wrapS
  tex.wrapT = sourceTex.wrapT
  tex.colorSpace = SRGBColorSpace
  tex.anisotropy = maxAniso
  tex.needsUpdate = true
  return tex
}

/**
 * Assigns all 5 F1 compounds across the 6 tyres in `tire_rack.glb` (material-only, zero geometry
 * changes or repositioning):
 * - Top shelf (2 tyres): Soft (C5 Red, slick) + Medium (C3 Yellow, slick)
 * - Bottom shelf (3 tyres): Hard (C1 White, slick) + Intermediate (Green, light-grooved) + Wet (Blue, deep-grooved)
 * - Loose floor tyre (1 tyre): Soft (C5 Red, slick)
 * Returns a cleanup function that disposes generated textures & cloned materials.
 */
export function applyF1CompoundsToTireRack(root: Object3D, maxAniso: number): () => void {
  const tyreMeshes: { mesh: Mesh; center: Vector3; box: Box3 }[] = []
  const box = new Box3()

  root.updateMatrixWorld(true)
  root.traverse((obj) => {
    if (!(obj instanceof Mesh)) return
    if (/tire_low/i.test(obj.name)) {
      box.setFromObject(obj)
      tyreMeshes.push({
        mesh: obj,
        center: box.getCenter(new Vector3()),
        box: box.clone(),
      })
    }
  })

  if (tyreMeshes.length === 0) return () => {}

  // Sort by vertical center (highest first) to split top shelf, bottom shelf & loose floor tyre
  const byYDesc = [...tyreMeshes].sort((a, b) => b.center.y - a.center.y)

  // Top 2 = top shelf (sorted along Z)
  const topShelf = byYDesc.slice(0, 2).sort((a, b) => a.center.z - b.center.z)
  // Lowest Y (or furthest forward out from rack) = loose floor tyre
  const remaining = byYDesc.slice(2)
  const looseFloor = remaining.length > 0 ? [remaining[remaining.length - 1]] : []
  const bottomShelf = remaining
    .slice(0, Math.max(0, remaining.length - 1))
    .sort((a, b) => a.center.z - b.center.z)

  const assignments: { mesh: Mesh; compound: TyreCompoundId }[] = []
  const topOrder: TyreCompoundId[] = ['soft', 'medium']
  const bottomOrder: TyreCompoundId[] = ['hard', 'intermediate', 'wet']

  topShelf.forEach((t, i) =>
    assignments.push({ mesh: t.mesh, compound: topOrder[i % topOrder.length] }),
  )
  bottomShelf.forEach((t, i) =>
    assignments.push({ mesh: t.mesh, compound: bottomOrder[i % bottomOrder.length] }),
  )
  looseFloor.forEach((t) => assignments.push({ mesh: t.mesh, compound: 'soft' }))

  // Cache one recolored texture per non-Wet compound (max 4 textures total, shared by both Softs)
  const texCache = new Map<TyreCompoundId, CanvasTexture>()
  const createdMats: MeshStandardMaterial[] = []

  for (const { mesh, compound } of assignments) {
    const spec = COMPOUND_BY_ID[compound]
    const origMat = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material
    if (!(origMat instanceof MeshStandardMaterial)) continue

    const mat = origMat.clone()
    mat.roughness = spec.roughness
    mat.envMapIntensity = Math.max(mat.envMapIntensity, 1.15)

    // Tread relief: slick removes groove normal map, inter halves it, wet keeps full depth
    if (spec.treadType === 'slick') {
      mat.normalMap = null
    } else {
      mat.normalScale = new Vector2(spec.normalScale, spec.normalScale)
    }

    // Sidewall stripe: Wet keeps the original blue texture untouched; others use cached recolor
    if (compound !== 'wet' && origMat.map) {
      let recolored = texCache.get(compound)
      if (!recolored) {
        const built = createRecoloredSidewallTexture(origMat.map, spec.sidewallColor, maxAniso)
        if (built) {
          texCache.set(compound, built)
          recolored = built
        }
      }
      if (recolored) {
        mat.map = recolored
      }
    }

    mat.needsUpdate = true
    mesh.material = mat
    createdMats.push(mat)
  }

  return () => {
    texCache.forEach((t) => t.dispose())
    texCache.clear()
    createdMats.forEach((m) => m.dispose())
  }
}

/** Tiny mono compound key decal ("S · M · H · I · W") mounted flush on the rack upright */
export function createCompoundLegendTexture(): CanvasTexture {
  const canvas = document.createElement('canvas')
  canvas.width = 256
  canvas.height = 64
  const ctx = canvas.getContext('2d')!

  ctx.fillStyle = '#0c0f15'
  ctx.fillRect(0, 0, 256, 64)
  ctx.strokeStyle = 'rgba(255,255,255,0.22)'
  ctx.lineWidth = 2
  ctx.strokeRect(2, 2, 252, 60)

  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.font = '700 20px "JetBrains Mono", monospace'

  F1_TYRE_COMPOUNDS.forEach((c, idx) => {
    const cx = 32 + idx * 48
    ctx.fillStyle = c.sidewallColor
    ctx.beginPath()
    ctx.arc(cx, 18, 6, 0, Math.PI * 2)
    ctx.fill()

    ctx.fillStyle = '#e5e7eb'
    ctx.fillText(c.shortCode, cx, 44)
  })

  const tex = new CanvasTexture(canvas)
  tex.colorSpace = SRGBColorSpace
  tex.minFilter = LinearFilter
  tex.magFilter = LinearFilter
  tex.needsUpdate = true
  return tex
}
