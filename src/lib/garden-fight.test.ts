import assert from 'node:assert/strict'
import { test } from 'node:test'
import { ARENA, cameraFor, createFight, DEFAULT_CAMERA, fightDuration, FIGHT_STEP_MS, project, type Fight } from './garden-fight.ts'

const placements = [[1, 2, 3, 4], [4, 3, 2, 1], [3, 1, 4, 2], [2, 4, 1, 3]]
const fights = placements.flatMap(places => Array.from({ length: 30 }, (_, seed) => ({
  places, fight: createFight(places, `seed-${seed}`),
})))
const frameAt = (fight: Fight, time: number) => fight.frames[time / FIGHT_STEP_MS]
const outsideRing = (x: number, z: number) => Math.max(Math.abs(x), Math.abs(z))

test('a fight is repeatable and eliminates the field from last place up to the winner', () => {
  const [first] = fights
  assert.deepEqual(createFight(first.places, 'seed-0'), first.fight)
  assert.notDeepEqual(createFight(first.places, 'other').frames[100], first.fight.frames[100])
  for (const { places, fight } of fights) {
    const order = places.map((place, index) => ({ place, index })).sort((a, b) => b.place - a.place)
    assert.deepEqual(fight.knockouts.map(knockout => knockout.fighter), order.slice(0, 3).map(entry => entry.index))
    assert.equal(fight.winner, order[3].index)
    assert.deepEqual(fight.knockouts.map(knockout => knockout.at), [4200, 7300, 10400])
    assert.equal(fight.duration, fightDuration(4))
    assert.equal(fight.frames.length, fight.duration / FIGHT_STEP_MS + 1)
  }
})

test('everyone stays in the ring until their knockout, then lies outside the ropes until the end', () => {
  for (const { fight } of fights) {
    for (const knockout of fight.knockouts) {
      fight.frames.forEach((frame, index) => {
        const time = index * FIGHT_STEP_MS
        const fighter = frame[knockout.fighter]
        if (time < knockout.at) {
          assert.ok(!fighter.out && fighter.action !== 'fly' && outsideRing(fighter.x, fighter.z) < 0.9)
        } else if (time > knockout.landed) {
          assert.ok(fighter.out && fighter.action === 'out' && outsideRing(fighter.x, fighter.z) > 1.08)
        } else if (time > knockout.at) {
          assert.equal(fighter.action, 'fly')
        }
      })
    }
    const last = fight.frames.at(-1)![fight.winner]
    assert.ok(!last.out && last.action === 'win' && outsideRing(last.x, last.z) < 0.9)
  }
})

test('animals trade real blows before the first knockout and finish each knockout face to face', () => {
  for (const { fight } of fights) {
    const brawl = fight.hits.filter(hit => !hit.knockout && hit.at < fight.knockouts[0].at)
    assert.ok(brawl.length >= 3)
    assert.equal(fight.hits.filter(hit => hit.knockout).length, 3)
    for (const hit of fight.hits.filter(entry => entry.knockout)) {
      const frame = frameAt(fight, hit.at)
      assert.ok(Math.abs(frame[hit.attacker].x - frame[hit.target].x) < 0.65)
      assert.ok(Math.abs(frame[hit.attacker].z - frame[hit.target].z) < 0.3)
      assert.equal(frame[hit.target].action, 'fly')
    }
    fight.hits.filter(hit => !hit.knockout).forEach(hit => assert.ok(hit.attacker !== hit.target))
  }
})

test('animals never stack on one another or leave the screen, and never teleport', () => {
  for (const { fight } of fights) {
    fight.frames.forEach((frame, index) => {
      frame.forEach((fighter, id) => {
        const spot = project(fighter.x, fighter.z, fighter.lift)
        assert.ok(spot.x > 7 && spot.x < ARENA.width - 7 && spot.y > 5 && spot.y < ARENA.height - 5)
        if (index && fighter.action !== 'fly' && fight.frames[index - 1][id].action !== 'fly') {
          const before = fight.frames[index - 1][id]
          assert.ok(Math.hypot(fighter.x - before.x, fighter.z - before.z) < 0.1)
        }
        frame.slice(id + 1).forEach(other => {
          if (!fighter.out && !other.out && fighter.action !== 'fly' && other.action !== 'fly') {
            assert.ok(Math.hypot(fighter.x - other.x, fighter.z - other.z) > 0.2)
          }
        })
      })
    })
  }
})

test('taller screens get a higher camera that keeps every animal on screen', () => {
  assert.deepEqual(cameraFor(0.5), DEFAULT_CAMERA)
  assert.equal(cameraFor(9).height, 150)
  const cameras = [0.85, 0.95, 1.05, 1.15, 1.6, 2.2].map(cameraFor)
  cameras.slice(1, 4).forEach((camera, index) => assert.ok(camera.front > cameras[index].front && camera.back >= cameras[index].back))
  for (const camera of cameras) {
    for (const { fight } of fights.slice(0, 24)) {
      fight.frames.forEach(frame => frame.forEach(fighter => {
        const spot = project(fighter.x, fighter.z, fighter.lift, camera)
        assert.ok(spot.x > 7 && spot.x < ARENA.width - 7 && spot.y > 5 && spot.y < camera.height - 5)
      }))
    }
  }
})
