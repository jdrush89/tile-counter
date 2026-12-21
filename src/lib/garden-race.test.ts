import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  BODY, createRace, evadePose, GO_MS, hitPose, LENGTH, OBSTACLES, RACE_SPORTS, RACE_STEP_MS, span, type Race,
} from './garden-race.ts'

const placements = [[1, 2, 3, 4], [4, 3, 2, 1], [3, 1, 4, 2], [2, 4, 1, 3]]
const races = RACE_SPORTS.flatMap(sport => placements.flatMap(places => Array.from({ length: 10 }, (_, seed) => ({
  sport, places, race: createRace(sport, places, `seed-${seed}`),
}))))
const hitsOf = (race: Race, racer: number) => race.events.filter(event => event.racer === racer && event.hit).length

test('a race is repeatable and everyone finishes in the order of their final places', () => {
  const [first] = races
  assert.deepEqual(createRace(first.sport, first.places, 'seed-0'), first.race)
  assert.notDeepEqual(createRace(first.sport, first.places, 'other').course, first.race.course)
  for (const { places, race } of races) {
    const order = places.map((place, index) => ({ place, index })).sort((a, b) => a.place - b.place)
    order.slice(1).forEach(({ index }, rank) => {
      const gap = race.finishes[index] - race.finishes[order[rank].index]
      assert.ok(gap >= 300 && gap <= 600, `${gap}ms gap`)
    })
    assert.equal(race.winner, order[0].index)
    assert.equal(race.frames.length, race.duration / RACE_STEP_MS + 1)
    assert.deepEqual(race.frames.at(-1)!.map(frame => frame.rank), places)
    assert.ok(race.finishes.every(finish => finish > GO_MS + 8000 && finish < race.duration - 2000))
  }
})

test('every course is made of its own sport’s hazards, spaced so each can be cleared', () => {
  for (const { sport, race } of races) {
    const { course } = race
    assert.equal(course.length, 8)
    assert.ok(new Set(course.map(obstacle => obstacle.kind)).size >= (sport === 'Racing' ? 4 : 3))
    course.forEach((obstacle, index) => {
      assert.equal(OBSTACLES[obstacle.kind].sport, sport)
      if (!index) return
      assert.notEqual(obstacle.kind, course[index - 1].kind)
      assert.ok(obstacle.at - course[index - 1].at >= span(obstacle.kind) + span(course[index - 1].kind))
    })
    assert.ok(course.at(-1)!.at <= LENGTH - 8)
    assert.equal(new Set(race.lanes).size, race.lanes.length)
  }
})

test('each animal meets every obstacle once and the slowest are caught most often', () => {
  for (const { places, race } of races) {
    places.forEach((_, racer) => {
      const mine = race.events.filter(event => event.racer === racer)
      assert.deepEqual(mine.map(event => event.obstacle).sort((a, b) => a - b), race.course.map(obstacle => obstacle.id))
    })
    const winner = places.indexOf(1)
    const last = places.indexOf(4)
    assert.ok(hitsOf(race, winner) <= 1)
    assert.ok(hitsOf(race, last) >= hitsOf(race, winner))
  }
})

test('clean passes jump over, slide under or swerve round the hazard', () => {
  for (const { race } of races) {
    for (const racer of race.frames[0].keys()) {
      for (const [index, frame] of race.frames.map(step => step[racer]).entries()) {
        if (frame.action !== 'evade') continue
        if (race.frames[index - 1][racer].action !== 'evade') assert.ok(frame.progress < 0.05)
        const obstacle = race.course[frame.obstacle]
        const { reach, height } = OBSTACLES[obstacle.kind]
        if (Math.abs(frame.x - obstacle.at) > reach + BODY) continue
        const pose = evadePose(obstacle.evade, obstacle.side, frame.progress)
        if (obstacle.evade === 'jump') assert.ok(pose.lift >= height + 0.15, `${obstacle.kind} ${pose.lift}`)
        else if (obstacle.evade === 'slide') assert.ok(pose.duck >= 0.95)
        else assert.ok(Math.abs(pose.dodge) >= 0.9 && Math.sign(pose.dodge) === obstacle.side, `${obstacle.kind} ${pose.dodge}`)
      }
    }
  }
})

test('animals only move forwards, never teleport and a collision slows them down', () => {
  for (const { race } of races) {
    race.frames.forEach((step, index) => {
      step.forEach((frame, racer) => {
        if (!index) return
        const before = race.frames[index - 1][racer]
        assert.ok(frame.x >= before.x && frame.x - before.x < 0.3)
        assert.ok(frame.action !== 'wait' || index * RACE_STEP_MS < GO_MS)
      })
      if (index * RACE_STEP_MS >= GO_MS) {
        const spots = step.map(frame => frame.x)
        assert.ok(Math.max(...spots) - Math.min(...spots) < 16)
      }
    })
    for (const event of race.events.filter(entry => entry.hit)) {
      const index = event.at / RACE_STEP_MS
      assert.equal(race.frames[index][event.racer].action, 'hit')
      assert.ok(race.frames[index + 6][event.racer].speed < race.frames[index - 1][event.racer].speed * 0.7)
    }
  }
})

test('poses stay on screen for every hazard', () => {
  for (const kind of Object.keys(OBSTACLES) as (keyof typeof OBSTACLES)[]) {
    for (let step = 0; step <= 20; step++) {
      const pose = hitPose(kind, step / 20)
      assert.ok(pose.lift >= 0 && pose.lift < 3 && pose.scale > 0.5 && pose.squash > 0.4 && Math.abs(pose.shake) < 0.2)
    }
  }
})
