import {
  Color,
  Mesh,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  type Object3D,
} from 'three'

const DECAL_MATERIALS = new Set([
  'redbull_decals.005',
  'redbull_number_3.005',
  'sw_decals.004',
])

const GLASS_MATERIALS = new Set(['glass.005'])

/**
 * Upgrades rb22.glb materials to studio-grade PBR while keeping its UV-mapped livery intact:
 * - Fixes opaque alphaMode export bug on sponsor/number/steering-wheel decals
 * - Upgrades main bodywork to MeshPhysicalMaterial with clearcoat 1.0 + satin-gloss finish
 * - Sets matte rubber roughness on tyres, warm emissive glow on brake discs, and rear rain-light ready for Shot 3+
 * - Applies anisotropy 8 across textures for crisp macro close-ups
 */
export function fixRb22Materials(root: Object3D): void {
  root.traverse((obj) => {
    if (!(obj instanceof Mesh) || !obj.material) return
    obj.castShadow = true
    obj.receiveShadow = true

    const mats = Array.isArray(obj.material) ? obj.material : [obj.material]

    const patched = mats.map((orig) => {
      if (!(orig instanceof MeshStandardMaterial)) return orig
      const name = orig.name || ''

      if (orig.map) orig.map.anisotropy = 8
      if (orig.normalMap) orig.normalMap.anisotropy = 8

      if (DECAL_MATERIALS.has(name)) {
        const mat = orig.clone()
        mat.transparent = true
        mat.alphaTest = 0.08
        mat.depthWrite = false
        mat.polygonOffset = true
        mat.polygonOffsetFactor = -1
        mat.polygonOffsetUnits = -1
        mat.roughness = 0.4
        mat.needsUpdate = true
        return mat
      }

      if (GLASS_MATERIALS.has(name)) {
        const mat = orig.clone()
        mat.transparent = true
        mat.opacity = 0.42
        mat.depthWrite = false
        mat.roughness = 0.12
        mat.needsUpdate = true
        return mat
      }

      // Main bodywork -> MeshPhysicalMaterial with clearcoat 1.0 using original UV livery map
      if (name === 'redbull_paint.007') {
        return new MeshPhysicalMaterial({
          name,
          map: orig.map,
          normalMap: orig.normalMap,
          color: orig.color.clone(),
          metalness: 0.34,
          roughness: 0.24,
          clearcoat: 1.0,
          clearcoatRoughness: 0.1,
          envMapIntensity: 1.15,
        })
      }

      // Matte rubber tyres
      if (name === 'sidewall.007') {
        const mat = orig.clone()
        mat.roughness = 0.88
        mat.metalness = 0.05
        mat.needsUpdate = true
        return mat
      }

      // Brake discs -> subtle warm glow
      if (name === 'discs.007') {
        const mat = orig.clone()
        mat.emissive = new Color('#ff4500')
        mat.emissiveIntensity = 0.3
        mat.roughness = 0.45
        mat.metalness = 0.75
        mat.needsUpdate = true
        return mat
      }

      // Rear rain light -> ramps up in Shot 3+
      if (name === 'rear_light_2.007') {
        const mat = orig.clone()
        mat.emissive = new Color('#ff0800')
        mat.emissiveIntensity = 0.25
        mat.toneMapped = false
        mat.needsUpdate = true
        return mat
      }

      return orig
    })

    obj.material = Array.isArray(obj.material) ? patched : patched[0]
  })
}
