import { strict as assert } from 'node:assert'
import { test } from 'node:test'
import { GARDEN_MAX_ZOOM, gardenFocus, zoomGardenCamera } from './garden-camera.ts'

test('zooming keeps the spot under the fingers in place, and zooms out until the whole Garden fits', () => {
  const start = { left: 1.5, zoom: 1 }
  const focus = gardenFocus(start, 0.25)
  const zoomedIn = zoomGardenCamera(focus, 0.25, 1.4, 4.6)
  assert.equal(zoomedIn.zoom, 1.4)
  assert.ok(Math.abs(gardenFocus(zoomedIn, 0.25) - focus) < 1e-9)
  const halfway = zoomGardenCamera(focus, 0.25, 0.5, 4.6)
  assert.ok(Math.abs(gardenFocus(halfway, 0.25) - focus) < 1e-9)

  assert.deepEqual(zoomGardenCamera(focus, 0.25, 0.01, 4.6), { zoom: 1 / 4.6, left: 0 })
  assert.equal(zoomGardenCamera(focus, 0.25, 9, 4.6).zoom, GARDEN_MAX_ZOOM)
  // Near the far end, the view stops at the Garden's edge instead of running past it.
  const edge = zoomGardenCamera(4.5, 0.5, 0.5, 4.6)
  assert.equal(edge.left + 1 / edge.zoom, 4.6)
})
