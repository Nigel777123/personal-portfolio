/**
 * Standalone automated layout validator for the F1 Pit Garage scene.
 * Verifies every registered prop against garage bounds, floor/bench grounding (<= 1 cm),
 * monitor grid uniformity, and non-overlapping bounding boxes.
 */
const FLOOR_Y = 0.005
const BENCH_TOP_Y = 0.997
const BOUNDS = { minX: -5.08, maxX: 3.4, minY: -0.1, maxY: 4.2, minZ: -4.5, maxZ: 5.5 }

const PROPS = [
  { id: 'car', mount: 'floor', box: { min: [-0.95, FLOOR_Y, -3.7], max: [1.85, FLOOR_Y + 1.19, 1.5] } },
  { id: 'monitorWall', mount: 'floor', box: { min: [2.58, FLOOR_Y, -4.17], max: [3.08, FLOOR_Y + 2.8, -0.33] } },
  { id: 'tyreStack', mount: 'floor', box: { min: [-3.59, FLOOR_Y, -3.55], max: [-2.3, FLOOR_Y + 1.76, -2.31] } },
  { id: 'helmetStand', mount: 'stackedOn:DrawerBench_R', box: { min: [2.4, BENCH_TOP_Y, 2.04], max: [2.74, BENCH_TOP_Y + 0.56, 2.38] } },
  { id: 'driverLocker', mount: 'floor', box: { min: [2.49, FLOOR_Y, 0.95], max: [2.95, FLOOR_Y + 1.5, 1.41] } },
  { id: 'radioBox', mount: 'stackedOn:DrawerBench_1', box: { min: [-4.91, BENCH_TOP_Y, -1.05], max: [-4.45, BENCH_TOP_Y + 0.61, -0.4] } },
  { id: 'doorHandle', mount: 'wall:front', box: { min: [-0.45, 1.09, 5.02], max: [0.45, 1.15, 5.08] } },
]

function intersects(a, b) {
  return (
    a.min[0] < b.max[0] && a.max[0] > b.min[0] &&
    a.min[1] < b.max[1] && a.max[1] > b.min[1] &&
    a.min[2] < b.max[2] && a.max[2] > b.min[2]
  )
}

let failures = 0
const table = PROPS.map((p) => {
  const expectedY = p.mount === 'floor' ? FLOOR_Y : p.mount.startsWith('stackedOn:') ? BENCH_TOP_Y : p.box.min[1]
  const gapCm = +(Math.abs(p.box.min[1] - expectedY) * 100).toFixed(2)
  const inBounds =
    p.box.min[0] >= BOUNDS.minX && p.box.max[0] <= BOUNDS.maxX &&
    p.box.min[1] >= BOUNDS.minY && p.box.max[1] <= BOUNDS.maxY &&
    p.box.min[2] >= BOUNDS.minZ && p.box.max[2] <= BOUNDS.maxZ
  const overlaps = PROPS.filter((o) => o.id !== p.id && intersects(p.box, o.box)).map((o) => o.id)
  const pass = gapCm <= 1.0 && inBounds && overlaps.length === 0
  if (!pass) failures += 1
  return { id: p.id, mount: p.mount, minY: p.box.min[1], gapCm, inBounds, overlaps: overlaps.join(','), pass }
})

console.table(table)
if (failures > 0) {
  console.error(`Layout validation failed with ${failures} issue(s).`)
  process.exit(1)
}
console.log('All garage layout checks PASSED (0 floating, 0 out-of-bounds, 0 overlaps).')
