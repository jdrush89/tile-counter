// The Garden's camera. `left` is how many view widths the view's left edge sits from the Garden's, and at
// zoom 1 the Garden is `width` view widths across.
export type GardenCamera = { left: number; zoom: number }

export const GARDEN_MAX_ZOOM = 1.7

export function clampGardenCamera(left: number, zoom: number, width: number) {
  return Math.max(0, Math.min(left, width - 1 / zoom))
}

// Zooms in or out, from the whole Garden fitting in the view up to GARDEN_MAX_ZOOM, keeping the spot `focus`
// (in view widths from the Garden's left edge) under `anchor` (0 to 1 across the view).
export function zoomGardenCamera(focus: number, anchor: number, zoom: number, width: number): GardenCamera {
  const next = Math.min(GARDEN_MAX_ZOOM, Math.max(1 / width, zoom))
  return { zoom: next, left: clampGardenCamera(focus - anchor / next, next, width) }
}

// The spot under `anchor` (0 to 1 across the view).
export function gardenFocus(camera: GardenCamera, anchor: number) {
  return camera.left + anchor / camera.zoom
}
