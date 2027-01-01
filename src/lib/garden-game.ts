import { z } from 'zod'
import { GARDEN_ANIMALS } from './animals.ts'
import { dailyRandom } from './daily-random.ts'
import { breedGardenPair, GARDEN_DAY_MS, getGardenGender, getGardenPetStats, getGardenResidents, type GardenBrood, type PetGarden } from './garden.ts'
import { HOLIDAY_STOCK, type HolidayItem } from './garden-holiday.ts'
import { GARDEN_STAT_KEYS, type GardenStats } from './garden-stats.ts'
import { getHistoryDateKey } from './history.ts'

export const SPORTS = ['Racing', 'Swimming', 'Climbing', 'Fighting', 'Skateboarding'] as const
export const TIERS = ['Bronze', 'Silver', 'Gold', 'Platinum', 'Diamond'] as const
export type Sport = typeof SPORTS[number]
type Stat = keyof GardenStats
export const SPORT_STATS: Record<Sport, Stat[]> = {
  Racing: ['landSpeed', 'stamina', 'senses'],
  Swimming: ['seaSpeed', 'stamina', 'resilience'],
  Climbing: ['verticalSpeed', 'power', 'stamina'],
  Fighting: ['power', 'resilience', 'intellect'],
  Skateboarding: ['skateboarding', 'senses', 'charm'],
}
export const STAT_LABELS: Record<Stat, string> = {
  power: 'Power', resilience: 'Resilience', stamina: 'Stamina', senses: 'Senses',
  intellect: 'Intellect', charm: 'Charm', landSpeed: 'Land speed', seaSpeed: 'Sea speed', verticalSpeed: 'Vertical speed',
  skateboarding: 'Skateboarding',
}
export const TREATS = ['apple', 'berries', 'biscuit', 'love'] as const
export const DECORATIONS = ['bench', 'arch', 'treehouse'] as const
// One-of-a-kind pieces; the shop offers a different few each day.
export const FURNITURE = [
  'gnome', 'toadstool', 'sofa', 'rocker', 'birdbath', 'planter', 'cafe', 'wheelbarrow',
  'haybale', 'lamp', 'swing', 'hammock', 'firepit', 'picnic', 'lounger',
] as const
export const DAILY_FURNITURE = 3
export type Treat = typeof TREATS[number]
export type Decoration = typeof DECORATIONS[number]
export type Furniture = typeof FURNITURE[number]
export type Scenery = Decoration | Furniture | HolidayItem
export const SHOP = {
  apple: { name: 'Trail apple', short: 'Apple', cost: 15, stats: ['stamina', 'resilience'] as Stat[] },
  berries: { name: 'Dash berries', short: 'Berries', cost: 20, stats: ['landSpeed', 'seaSpeed', 'verticalSpeed', 'skateboarding'] as Stat[] },
  biscuit: { name: 'Power biscuit', short: 'Biscuit', cost: 20, stats: ['power', 'senses', 'intellect'] as Stat[] },
  love: { name: 'Love biscuit', short: 'Love', cost: 30, stats: [] as Stat[] },
  bench: { name: 'Meadow bench', cost: 45 },
  arch: { name: 'Rose arch', cost: 75 },
  treehouse: { name: 'Tree house', cost: 120 },
  gnome: { name: 'Garden gnome', cost: 25 },
  toadstool: { name: 'Toadstool stool', cost: 30 },
  sofa: { name: 'Wicker sofa', cost: 90 },
  rocker: { name: 'Rocking chair', cost: 55 },
  birdbath: { name: 'Birdbath', cost: 50 },
  planter: { name: 'Flower planter', cost: 35 },
  cafe: { name: 'Café table', cost: 70 },
  wheelbarrow: { name: 'Wheelbarrow', cost: 40 },
  haybale: { name: 'Hay bale', cost: 30 },
  lamp: { name: 'Lamp post', cost: 40 },
  swing: { name: 'Garden swing', cost: 85 },
  hammock: { name: 'Hammock', cost: 80 },
  firepit: { name: 'Fire pit', cost: 55 },
  picnic: { name: 'Picnic table', cost: 65 },
  lounger: { name: 'Sun lounger', cost: 60 },
  // Holiday stock, sold only while its season lasts.
  reindeer: { name: 'Inflatable reindeer', cost: 80 },
  candycane: { name: 'Giant candy cane', cost: 45 },
  snowman: { name: 'Snowman', cost: 60 },
  cauldron: { name: 'Witch’s cauldron', cost: 65 },
  ghost: { name: 'Inflatable ghost', cost: 55 },
  teddy: { name: 'Giant teddy bear', cost: 90 },
  heartballoons: { name: 'Heart balloons', cost: 40 },
  potofgold: { name: 'Pot of gold', cost: 75 },
  clover: { name: 'Giant clover', cost: 35 },
  basket: { name: 'Easter basket', cost: 70 },
  eggtree: { name: 'Egg tree', cost: 50 },
  flagpole: { name: 'Flagpole', cost: 55 },
  grill: { name: 'Barbecue grill', cost: 65 },
  turkey: { name: 'Giant turkey', cost: 70 },
  cornucopia: { name: 'Cornucopia', cost: 60 },
  bigclock: { name: 'Giant clock', cost: 75 },
  partyballoons: { name: 'Party balloons', cost: 40 },
} as const
export const TREAT_BONUS = 5
export const TREAT_MS = 30 * 60_000

const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/)
const at = z.number().int().nonnegative()
const animal = z.number().int().min(0).max(GARDEN_ANIMALS.length - 1)
const entrant = z.object({
  name: z.string(), animalId: animal, paletteId: animal.optional(), score: z.number().finite(),
})
const competition = z.object({
  kind: z.literal('competition'), at, date, pet: z.string(), sport: z.enum(SPORTS),
  tier: z.number().int().min(0).max(TIERS.length - 1),
  field: z.array(entrant).length(4),
  xp: z.record(z.enum(GARDEN_STAT_KEYS), z.number().int().positive()),
  id: z.string().optional(),
})
export const gameEventSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('count'), at, date, coins: z.number().int().min(0).max(100) }),
  z.object({ kind: z.literal('buy'), at, id: z.string(), item: z.enum([...TREATS, ...DECORATIONS, ...FURNITURE, ...HOLIDAY_STOCK]) }),
  z.object({ kind: z.literal('use'), at, id: z.string(), item: z.enum(TREATS), pet: z.string() }),
  z.object({ kind: z.literal('mate'), at, id: z.string(), pets: z.tuple([z.string(), z.string()]) }),
  competition,
])
export type GameEvent = z.infer<typeof gameEventSchema>
export type Competition = z.infer<typeof competition>
export type GameAction = (event: GameEvent) => void

export function countingCoins(score: number, maxScore: number) {
  return 10 + Math.round(90 * score / maxScore)
}

export function sportForDate(key: string): Sport {
  const day = Date.parse(`${key}T00:00:00Z`) / GARDEN_DAY_MS
  const pick = (n: number, choices: readonly Sport[]) =>
    choices[Math.floor(dailyRandom(`sport:${n}`)() * choices.length)]
  // Odd days exclude both neighbors, so even a fresh install gets the same non-repeating schedule.
  if (day % 2 === 0) return pick(day, SPORTS)
  const before = pick(day - 1, SPORTS)
  const after = pick(day + 1, SPORTS)
  return pick(day, SPORTS.filter(sport => sport !== before && sport !== after))
}

// The same three pieces of furniture on every device for a given local date.
export function furnitureForDate(key: string): Furniture[] {
  const random = dailyRandom(`furniture:${key}`)
  const pool = [...FURNITURE]
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]]
  }
  return pool.slice(0, DAILY_FURNITURE)
}

function eventKey(event: GameEvent) {
  if (event.kind === 'count') return `count:${event.date}`
  if (event.kind === 'competition') return event.id ?? `competition:${event.date}`
  return event.id
}

const eventOrder = { count: 0, competition: 1, buy: 2, use: 3, mate: 4 }
const compare = (a: string, b: string) => a < b ? -1 : a > b ? 1 : 0

// Merge immutable receipts, not balances. The earliest entry for a date wins across devices.
export function mergeGameEvents(a: GameEvent[], b: GameEvent[]) {
  const seen = new Set<string>()
  return [...a, ...b].sort((x, y) => x.at - y.at || eventOrder[x.kind] - eventOrder[y.kind] ||
    compare(eventKey(x), eventKey(y)) || compare(JSON.stringify(x), JSON.stringify(y))).filter(event => {
    const key = eventKey(event)
    if (seen.has(key)) return false
    seen.add(key)
    return true
  })
}

export function standings(result: Competition) {
  return result.field.map((entry, index) => ({ ...entry, index }))
    .sort((a, b) => b.score - a.score || a.index - b.index)
}

// Each entrant's final place (1 is the winner), and the seed that lets everything that stages the contest agree on how it plays out.
export function contestPlaces(result: Competition) {
  const ranked = standings(result)
  return result.field.map((_, index) => ranked.findIndex(entry => entry.index === index) + 1)
}

export const contestSeed = (result: Competition) => `${result.date}:${result.pet}:${result.at}`

export function prize(result: Competition) {
  const place = standings(result).findIndex(entry => entry.index === 0)
  return { place: place + 1, coins: [50, 30, 20, 10][place] + result.tier * 5 }
}

export function petKey(garden: PetGarden, id: string) {
  return `${garden.animalId}:${garden.hatchedAt}:${id}`
}

export type Training = {
  xp: Partial<Record<Stat, number>>
  tiers: Partial<Record<Sport, number>>
  boosts: Partial<Record<Treat, number>>
}

export function gardenProgress(events: GameEvent[]) {
  const stock: Record<Treat, number> = { apple: 0, berries: 0, biscuit: 0, love: 0 }
  const decorations = new Set<Scenery>()
  const training = new Map<string, Training>()
  const competitions = new Map<string, Competition>()
  const trophies: Competition[] = []
  const counted = new Set<string>()
  // When each pet ate a love biscuit; cleared once it mates.
  const love = new Map<string, number>()
  let coins = 0
  let rejected = 0
  for (const event of events) {
    if (event.kind === 'count') {
      if (!counted.has(event.date)) coins += event.coins
      counted.add(event.date)
      continue
    }
    if (event.kind === 'mate') {
      for (const pet of event.pets) love.delete(pet)
      continue
    }
    if (event.kind === 'buy') {
      const { item } = event
      if (!isTreat(item) && decorations.has(item)) continue
      // Concurrent offline purchases can compete for the same coins.
      if (coins < SHOP[item].cost) { rejected++; continue }
      if (isTreat(item)) stock[item]++
      else decorations.add(item)
      coins -= SHOP[item].cost
      continue
    }
    const skill: Training = training.get(event.pet) ?? { xp: {}, tiers: {}, boosts: {} }
    training.set(event.pet, skill)
    if (event.kind === 'use') {
      if (event.item === 'love') {
        if (!stock.love || love.has(event.pet)) { rejected++; continue }
        stock.love--
        love.set(event.pet, event.at)
        continue
      }
      if (!stock[event.item] || (skill.boosts[event.item] ?? 0) > event.at) { rejected++; continue }
      stock[event.item]--
      skill.boosts[event.item] = event.at + TREAT_MS
      continue
    }
    if (!event.id) {
      if (competitions.has(event.date)) continue
      competitions.set(event.date, event)
    }
    const { place, coins: reward } = prize(event)
    coins += reward
    for (const stat of SPORT_STATS[event.sport]) {
      skill.xp[stat] = (skill.xp[stat] ?? 0) + (event.xp[stat] ?? 0)
    }
    if (place === 1) {
      trophies.push(event)
      skill.tiers[event.sport] = Math.min(TIERS.length - 1, Math.max(skill.tiers[event.sport] ?? 0, event.tier + 1))
    }
  }
  return { coins, stock, decorations, training, competitions, trophies, counted, rejected, love }
}
export type GardenProgress = ReturnType<typeof gardenProgress>

export function abilities(stats: GardenStats, skill: Training | undefined, now: number) {
  return GARDEN_STAT_KEYS.reduce((all, key) => {
    const xp = skill?.xp[key] ?? 0
    const boosted = TREATS.some(item => (skill?.boosts[item] ?? 0) > now && SHOP[item].stats.some(stat => stat === key))
    const bonus = boosted ? TREAT_BONUS : 0
    all[key] = { ...stats[key], current: stats[key].current + Math.floor(xp / 100) + bonus, xp: xp % 100, bonus }
    return all
  }, {} as Record<Stat, GardenStats[Stat] & { xp: number; bonus: number }>)
}

export function isTreat(item: string | undefined): item is Treat {
  return TREATS.some(treat => treat === item)
}

export type TreatResult =
  | { event: Extract<GameEvent, { kind: 'use' }> }
  | { refused: 'none' | 'active'; until?: number }

export function giveTreat(progress: GardenProgress, pet: string, item: Treat, now: number, id: string): TreatResult {
  if (!progress.stock[item]) return { refused: 'none' }
  if (item === 'love' && progress.love.has(pet)) return { refused: 'active' }
  const until = progress.training.get(pet)?.boosts[item] ?? 0
  if (until > now) return { refused: 'active', until }
  return { event: { kind: 'use', at: now, id, item, pet } }
}

export type GardenMating = { mother: string; father: string; egg: GardenBrood; event: Extract<GameEvent, { kind: 'mate' }> }

// The longest-waiting female and male who have both eaten a love biscuit, if the garden has room for their egg.
export function findGardenMates(garden: PetGarden, progress: GardenProgress, now: number, id: string, random = Math.random): GardenMating | undefined {
  const lovers = getGardenResidents(garden)
    .map(resident => ({ ...resident, key: petKey(garden, resident.id) }))
    .filter(({ key }) => progress.love.has(key))
    .sort((a, b) => progress.love.get(a.key)! - progress.love.get(b.key)!)
  const mother = lovers.find(({ pet }) => getGardenGender(pet) === 'female')
  const father = lovers.find(({ pet }) => getGardenGender(pet) === 'male')
  if (!mother || !father) return
  const egg = breedGardenPair(garden, mother.pet, father.pet, now, random)
  if (!egg) return
  return { mother: mother.id, father: father.id, egg, event: { kind: 'mate', at: now, id, pets: [mother.key, father.key] } }
}

export function enterCompetition(
  garden: PetGarden, id: string, progress: GardenProgress, now: number, extra?: { id: string; sport: Sport },
): Competition | undefined {
  const date = getHistoryDateKey(new Date(now))
  const resident = getGardenResidents(garden).find(entry => entry.id === id)
  if (!resident || (!extra && progress.competitions.has(date))) return
  const { pet } = resident
  const key = petKey(garden, id)
  const skill = progress.training.get(key)
  const sport = extra?.sport ?? sportForDate(date)
  const tier = skill?.tiers[sport] ?? 0
  const stats = abilities(getGardenPetStats(pet, garden.hatchedAt), skill, now)
  const [primary, second, third] = SPORT_STATS[sport]
  const ability = (stats[primary].current * 3 + stats[second].current + stats[third].current) / 5
  const random = dailyRandom(extra ? `contest:${date}:${extra.id}` : `contest:${date}`)
  const pool = GARDEN_ANIMALS.filter(animal => animal.id !== pet.animalId)
  const score = ability + random() * 4
  const rivals = [0, 1, 2].map(index => {
    const [animal] = pool.splice(Math.floor(random() * pool.length), 1)
    return { name: animal.name, animalId: animal.id, score: 7 + tier * 4 + index * 2 + random() * 3 }
  })
  const beaten = rivals.filter(rival => score >= rival.score).length
  const xp: Competition['xp'] = {}
  for (const stat of SPORT_STATS[sport]) xp[stat] = 65 + stats[stat].affinity + beaten * 15
  return {
    kind: 'competition', at: now, date, pet: key, tier, sport, xp, ...(extra ? { id: extra.id } : {}),
    field: [{ name: pet.name ?? 'Your animal', animalId: pet.animalId, paletteId: pet.paletteId, score }, ...rivals],
  }
}
