import assert from 'node:assert/strict'
import { test } from 'node:test'
import { dropGardenPet, fallGardenPet, grabGardenPet, holdGardenPet, type GardenCarry } from './garden-grab.ts'

const box = { center: { x: 100, y: 200 }, width: 60, height: 48 }
const floor = 224

test('a held animal swings until it hangs below the grab point, and follows the pointer', () => {
  // Grabbed by the right end of its body, it should end up hanging head-down with a quarter turn.
  let carry = grabGardenPet('dog', 1, { x: 125, y: 200 }, box)
  assert.equal(carry.angle, 0)
  for (let i = 0; i < 400; i++) carry = holdGardenPet(carry, { x: 125, y: 200 }, 1 / 60, false)
  assert.ok(Math.abs(carry.center.x - 125) < 0.5 && Math.abs(carry.center.y - 225) < 0.5)
  assert.ok(Math.abs(carry.angle + Math.PI / 2) < 0.02)
  const moved = holdGardenPet(carry, { x: 165, y: 150 }, 1 / 60, false)
  assert.ok(Math.abs(Math.hypot(moved.center.x - 165, moved.center.y - 150) - 25) < 1e-6)
  assert.ok(moved.velocity.x > 0 && moved.spin !== 0)
  // Reduced motion keeps the animal rigid and upright.
  const rigid = holdGardenPet(grabGardenPet('dog', 1, { x: 125, y: 200 }, box), { x: 300, y: 100 }, 1 / 60, true)
  assert.deepEqual([rigid.center, rigid.angle], [{ x: 275, y: 100 }, 0])
})

test('a dropped animal falls, bounces, rights itself and lands standing inside the walls', () => {
  const walls = { left: 30, right: 470 }
  const land = (start: GardenCarry) => {
    let carry = start
    let steps = 0
    let bounced = false
    let lowest = -Infinity
    for (; carry.state !== 'landed' && steps < 2000; steps++) {
      const next = fallGardenPet(carry, 1 / 60, () => floor + 24, walls)
      if (next.velocity.y < 0 && carry.velocity.y > 0) bounced = true
      lowest = Math.max(lowest, next.center.y)
      carry = next
    }
    return { carry, steps, bounced, lowest }
  }
  const thrown = { ...grabGardenPet('dog', 1, { x: 100, y: 0 }, { ...box, center: { x: 100, y: 20 } }), velocity: { x: 2000, y: -400 }, spin: 30 }
  const fall = land(dropGardenPet(thrown, false))
  assert.equal(fall.carry.state, 'landed')
  assert.ok(fall.bounced && fall.steps < 2000)
  assert.equal(fall.carry.angle, 0)
  assert.equal(fall.carry.center.y, floor)
  assert.ok(fall.lowest <= floor + 1e-9)
  assert.ok(fall.carry.center.x >= walls.left && fall.carry.center.x <= walls.right)

  const gentle = land(dropGardenPet({ ...thrown, velocity: { x: 900, y: 900 } }, true))
  assert.deepEqual([gentle.steps, gentle.carry.center], [1, { x: 100, y: floor }])
})
