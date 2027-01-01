import { strict as assert } from 'node:assert'
import { test } from 'node:test'
import { GARDEN_ANIMALS } from './animals.ts'
import { canGardenFly, COURTING_GAP, courtGardenPets, getGardenFlight, getGardenJump, getGardenNoise, getGardenSkate, isGardenSpeaking, startGardenActivity, stepGardenActivity, unstackGardenPets, type GardenActivity } from './garden-activity.ts'

const unpaused = new Set<string>()

test('activities change gait, turn at the edge, and keep rests on the spot', () => {
  const start = startGardenActivity('pet', 0, true)
  const [walk] = stepGardenActivity([start], 0.5, unpaused, false)
  const [run] = stepGardenActivity([{ ...start, action: 'run' }], 0.5, unpaused, false)
  assert.ok(run.x > walk.x && walk.x > 0)
  const [edge] = stepGardenActivity([{ ...run, x: 0.99 }], 0.25, unpaused, false, () => 0)
  assert.equal(edge.x, 1)
  assert.equal(edge.facing, -1)
  const [look] = stepGardenActivity([{ ...start, action: 'look', duration: 2 }], 1.1, unpaused, false)
  assert.equal(look.x, start.x)
  assert.equal(look.facing, -start.facing)
  const [sit] = stepGardenActivity([{ ...start, action: 'sit' }], 0.5, unpaused, false)
  assert.equal(sit.x, start.x)
  assert.equal(sit.stride, start.stride)
})

test('jump returns to ground; petting and reduced motion stop travel', () => {
  const jump = { ...startGardenActivity('pet', 0, true), action: 'jump' as const, duration: 0.8 }
  const [midair] = stepGardenActivity([jump], 0.4, unpaused, false)
  assert.equal(getGardenJump(midair), 1)
  assert.deepEqual(stepGardenActivity([midair], 0.4, new Set(['pet']), false), [midair])
  const [landed] = stepGardenActivity([midair], 0.4, unpaused, false, () => 0)
  assert.equal(getGardenJump(landed), 0)
  const [reduced] = stepGardenActivity([jump], 0.8, unpaused, true, () => 0)
  assert.equal(reduced.x, jump.x)
  assert.equal(reduced.action, 'look')
})

test('nearby animals face each other and speak in turn; distant animals do not join', () => {
  const ready = { ...startGardenActivity('first', 0, false), x: 0.35, action: 'look' as const, elapsed: 1.9, duration: 2 }
  const nearby = { ...startGardenActivity('second', 1, false), x: 0.48 }
  const far = { ...startGardenActivity('third', 2, false), x: 0.96, facing: -1 as const }
  const paired = stepGardenActivity([ready, far, nearby], 0.11, unpaused, false, () => 0)
  assert.deepEqual(paired.map(pet => pet.action), ['talk', 'walk', 'talk'])
  assert.equal(paired[0].facing, 1)
  assert.equal(paired[2].facing, -1)
  const firstTurn = stepGardenActivity(paired, 0.5, unpaused, false)
  assert.deepEqual(firstTurn.map(isGardenSpeaking), [true, false, false])
  const reply = stepGardenActivity(firstTurn, 0.85, unpaused, false)
  assert.deepEqual(reply.map(isGardenSpeaking), [false, false, true])
  const interrupted = stepGardenActivity(reply, 0.1, new Set(['first']), false)
  assert.deepEqual(interrupted.map(isGardenSpeaking), [false, false, false])
  assert.notEqual(getGardenNoise(0), getGardenNoise(1))
  assert.ok(GARDEN_ANIMALS.every(animal => getGardenNoise(animal.id)))
})

test('courting lovers run to either side of the nest and then face each other; sleepers stay put', () => {
  let pets = [{ ...startGardenActivity('her', 0, false), x: 0.9 }, startGardenActivity('other', 1, false), { ...startGardenActivity('him', 2, false), x: 0.05 }]
  let court = courtGardenPets(pets, ['her', 'him'], 0.4, 0.5, false)
  assert.equal(court.met, false)
  assert.equal(court.pets[0].action, 'run')
  assert.equal(court.pets[0].facing, -1)
  assert.equal(court.pets[2].facing, 1)
  assert.deepEqual(court.pets[1], pets[1])
  for (let i = 0; i < 40 && !court.met; i++) court = courtGardenPets(court.pets, ['her', 'him'], 0.4, 0.1, false)
  assert.equal(court.met, true)
  assert.deepEqual(court.pets.map(pet => [pet.x, pet.facing, pet.action]), [[0.4 + COURTING_GAP, -1, 'look'], [pets[1].x, pets[1].facing, pets[1].action], [0.4 - COURTING_GAP, 1, 'look']])

  pets = [{ ...pets[0], action: 'sleep' }, pets[2]]
  court = courtGardenPets(pets, ['her', 'him'], 0.4, 0.1, false)
  assert.deepEqual(court, { pets, met: true })
  assert.equal(courtGardenPets([pets[1]], ['her', 'him'], 0.4, 0.1, true).met, true)
})

test('animals walk over to a seat, stop on it, and sit down', () => {
  const seats = new Map([['pet', [{ position: 0.5, reach: 0.02 }]]])
  const resting = { ...startGardenActivity('pet', 0, true), x: 0.2, facing: -1 as const, action: 'look' as const, elapsed: 1, duration: 1 }
  const [seeking] = stepGardenActivity([resting], 0.01, unpaused, false, () => 0, seats)
  assert.equal(seeking.action, 'walk')
  assert.equal(seeking.facing, 1)
  assert.equal(seeking.seeking, 0.5)
  let pet = seeking
  for (let step = 0; step < 10 && pet.action === 'walk'; step++) [pet] = stepGardenActivity([pet], 1, unpaused, false, () => 0.99, seats)
  assert.equal(pet.action, 'sit')
  assert.equal(pet.x, 0.5)
  assert.equal(pet.seeking, undefined)
  const [stays] = stepGardenActivity([pet], 1, unpaused, false, () => 0.99, seats)
  assert.equal(stays.x, 0.5)
})

test('fliers take off instead of hopping, cruise high, turn back at the edge, and land', () => {
  const resting = { ...startGardenActivity('bird', 0, true), x: 0.5, action: 'look' as const, elapsed: 2, duration: 2 }
  const [hop] = stepGardenActivity([resting], 0.01, unpaused, false, () => 0.95)
  assert.equal(hop.action, 'jump')
  const [flight] = stepGardenActivity([{ ...resting, flies: true }], 0.01, unpaused, false, () => 0.95)
  assert.equal(flight.action, 'fly')
  assert.equal(getGardenFlight(flight), 0)
  const [cruising] = stepGardenActivity([flight], flight.duration / 2, unpaused, false)
  assert.equal(getGardenFlight(cruising), flight.altitude)
  assert.ok(flight.altitude! >= 0.5)
  const [turned] = stepGardenActivity([{ ...cruising, x: 0.999, facing: 1 }], 0.1, unpaused, false)
  assert.equal(turned.action, 'fly')
  assert.equal(turned.facing, -1)
  const [landing] = stepGardenActivity([turned], turned.duration, unpaused, false, () => 0)
  assert.equal(getGardenFlight(landing), 0)
})

test('only winged species fly', () => {
  assert.deepEqual(GARDEN_ANIMALS.filter(animal => canGardenFly(animal.id)).map(animal => animal.name).sort(), ['Bat', 'Bee', 'Bird', 'Butterfly', 'Dragon', 'Griffin', 'Ladybug', 'Owl', 'Parrot', 'Phoenix'])
})

test('a slower pace covers less of a wider Garden with the same stride', () => {
  const walker = { ...startGardenActivity('pet', 0, true), x: 0.5, action: 'walk' as const, elapsed: 0, duration: 10, facing: 1 as const }
  const [wide] = stepGardenActivity([walker], 1, unpaused, false)
  const [wider] = stepGardenActivity([walker], 1, unpaused, false, Math.random, undefined, 0.5)
  assert.ok(Math.abs((wider.x - 0.5) * 2 - (wide.x - 0.5)) < 1e-9)
  assert.ok(Math.abs(wider.stride - wide.stride) < 1e-9)
})

test('animals climb onto a neighbour, ride as it walks, stack three high, and climb down from the top', () => {
  const rolls = (...values: number[]) => () => values.length ? values.shift()! : 0.5
  const until = (pets: GardenActivity[], done: (pets: GardenActivity[]) => boolean) => {
    for (let step = 0; step < 40 && !done(pets); step++) pets = stepGardenActivity(pets, 0.25, unpaused, false, rolls())
    return pets
  }
  const base = { ...startGardenActivity('base', 0, false), x: 0.5, facing: 1 as const, action: 'walk' as const, elapsed: 0, duration: 30 }
  const climber = { ...startGardenActivity('climber', 1, false), x: 0.4, action: 'look' as const, elapsed: 2, duration: 2 }
  let pets = stepGardenActivity([climber, base], 0.01, unpaused, false, rolls(0.9, 0))
  assert.equal(pets[0].mount, 'base')
  assert.equal(pets[1].carrying, 'climber')
  assert.equal(pets[1].action, 'look')
  pets = until(pets, ([rider]) => rider.action === 'ride')
  assert.equal(pets[0].carrier, 'base')

  const mounted = pets[1].x
  pets = until(pets, ([, below]) => Math.abs(below.x - mounted) > 0.02)
  assert.equal(pets[0].action, 'ride')
  assert.equal(pets[0].x, pets[1].x)
  assert.equal(pets[0].facing, pets[1].facing)

  const third = { ...startGardenActivity('third', 2, false), x: pets[1].x - 0.1, action: 'look' as const, elapsed: 2, duration: 2 }
  pets = stepGardenActivity([...pets, third], 0.01, unpaused, false, rolls(0.9, 0))
  assert.equal(pets[2].mount, 'climber')
  assert.equal(pets[0].carrying, 'third')
  pets = until(pets, ([, , top]) => top.action === 'ride')
  assert.equal(pets[2].x, pets[1].x)

  // A fourth animal finds no room on top.
  const fourth = { ...startGardenActivity('fourth', 3, false), x: pets[1].x - 0.1, action: 'look' as const, elapsed: 2, duration: 2 }
  assert.equal(stepGardenActivity([...pets, fourth], 0.01, unpaused, false, rolls(0.9, 0))[3].mount, undefined)

  const middleDone = stepGardenActivity([{ ...pets[0], elapsed: pets[0].duration }, pets[1], pets[2]], 0.01, unpaused, false, rolls())
  assert.equal(middleDone[0].action, 'ride')
  const topDone = stepGardenActivity([pets[0], pets[1], { ...pets[2], elapsed: pets[2].duration }], 0.01, unpaused, false, rolls())
  assert.equal(topDone[2].action, 'jump')
  assert.equal(topDone[2].carrier, undefined)
  assert.equal(topDone[0].carrying, undefined)
  assert.equal(topDone[0].action, 'ride')

  // Picking up the bottom animal sends the rest tumbling off.
  const grabbed = stepGardenActivity(unstackGardenPets(pets, new Set(['base'])), 0.01, unpaused, false, rolls())
  assert.deepEqual(grabbed.map(pet => [pet.action, pet.carrier, pet.carrying]), [['jump', undefined, 'third'], [pets[1].action, undefined, undefined], ['ride', 'climber', undefined]])
  // Animals that fall asleep let go too.
  const asleep = stepGardenActivity([pets[0], { ...pets[1], action: 'sleep' }], 0.01, unpaused, false, rolls())
  assert.deepEqual(asleep.map(pet => [pet.action, pet.carrier, pet.carrying]), [['jump', undefined, undefined], ['sleep', undefined, undefined]])
})

test('animals walk over to the skate park and ride the half-pipe, and only good skaters fly above the lips', () => {
  const park = { center: 0.9, reach: 0.05 }
  const parks = new Map([['pet', park]])
  const ride = (skill: number) => {
    const idle: GardenActivity = { ...startGardenActivity('pet', 0, false), x: 0.8, action: 'look', elapsed: 2, duration: 2, skill }
    let [pet] = stepGardenActivity([idle], 0.01, unpaused, false, () => 0, undefined, 1, parks)
    assert.equal(pet.action, 'walk')
    assert.ok(pet.park && pet.seeking === park.center && pet.facing === 1)
    for (let step = 0; step < 200 && pet.action !== 'skate'; step++) [pet] = stepGardenActivity([pet], 0.05, unpaused, false, () => 0.99, undefined, 1, parks)
    assert.equal(pet.action, 'skate')
    let swing = 0
    let lift = 0
    while (pet.action === 'skate') {
      swing = Math.max(swing, Math.abs(pet.x - park.center))
      lift = Math.max(lift, getGardenSkate(pet)!.lift)
      ;[pet] = stepGardenActivity([pet], 1 / 30, unpaused, false, () => 0.99, undefined, 1, parks)
    }
    assert.ok(Math.abs(pet.x - park.center) < 0.005, 'a ride ends back in the middle')
    return { swing, lift }
  }
  const good = ride(95)
  assert.ok(good.lift > 0.1 && good.swing <= park.reach + 1e-9)
  const poor = ride(5)
  assert.equal(poor.lift, 0)
  assert.ok(poor.swing < park.reach * 0.6)

  const skater: GardenActivity = { ...startGardenActivity('pet', 0, false), x: 0.9, action: 'skate', elapsed: 1, duration: 8, skill: 80, phase: 1 }
  assert.equal(stepGardenActivity([skater], 0.1, unpaused, true, () => 0, undefined, 1, parks)[0].action, 'look')
  assert.equal(stepGardenActivity([skater], 0.1, unpaused, false, () => 0)[0].action, 'look', 'no park, no skating')
})
