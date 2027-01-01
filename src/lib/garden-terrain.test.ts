import { strict as assert } from 'node:assert'
import { test } from 'node:test'
import { HALF_PIPE } from './garden-skate.ts'
import { parkFor, riseAt, seatsFor, slopeAt, swimAt, walkerCenter, walkerPosition, type GardenTerrain } from './garden-terrain.ts'

const terrain: GardenTerrain = {
  edge: 100, width: 1000, ground: 400,
  fountain: { center: 500, width: 180 },
  seats: [{ left: 700, right: 800, height: 30 }],
  waters: [{ left: 900, right: 1100, bank: 40 }, { left: 1200, right: 3000, bank: 112 }],
}

test('walker positions map to centres within the track and back', () => {
  assert.equal(walkerCenter(terrain, 0, 60), 130)
  assert.equal(walkerCenter(terrain, 1, 60), 1070)
  assert.equal(walkerPosition(terrain, walkerCenter(terrain, 0.37, 60), 60), 0.37)
  assert.equal(walkerPosition(terrain, 5000, 60), 1)
})

test('the fountain tiers and bench seats raise animals; ponds and lakes deepen past short banks', () => {
  assert.equal(riseAt(terrain, 500), 48)
  assert.equal(riseAt(terrain, 530), 18)
  assert.equal(riseAt(terrain, 600), 0)
  assert.equal(riseAt(terrain, 750), 30)
  assert.equal(swimAt(terrain, 850), 0)
  assert.equal(swimAt(terrain, 920), 0.5)
  assert.equal(swimAt(terrain, 1000), 1)
  assert.equal(swimAt(terrain, 1090), 0.25)
  assert.equal(swimAt(terrain, 1150), 0)
  assert.equal(swimAt(terrain, 1256), 0.5)
  assert.equal(swimAt(terrain, 1400), 1)
})

test('seats are centred under the animal and reachable from nearby', () => {
  const [seat] = seatsFor(terrain, 60)
  assert.ok(Math.abs(walkerCenter(terrain, seat.position, 60) - 750) < 1e-9)
  assert.ok(seat.reach > 0 && walkerCenter(terrain, seat.position + seat.reach, 60) <= 800)
})

test('animals climb over the half-pipe, and skaters ride it from the middle out to either lip', () => {
  const park: GardenTerrain = { edge: 0, width: 1200, ground: 400, seats: [], waters: [], ramps: [{ left: 600, right: 1000 }] }
  assert.equal(riseAt(park, 610), HALF_PIPE.height * 400)
  assert.equal(riseAt(park, 800), 0)
  assert.ok(riseAt(park, 900) > 0 && slopeAt(park, 900) > 0 && slopeAt(park, 700) < 0)
  const ride = parkFor(park, 60)!
  assert.ok(Math.abs(walkerCenter(park, ride.center, 60) - 800) < 1e-9)
  assert.ok(Math.abs(walkerCenter(park, ride.center + ride.reach, 60) - (1000 - HALF_PIPE.deck * 400)) < 1e-9)
  assert.equal(parkFor(terrain, 60), undefined)
})
