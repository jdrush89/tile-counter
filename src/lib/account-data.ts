import type { GoalDirection, GoalPeriod } from './goals'
import { mergeGardenAdoptions, type GardenState } from './garden.ts'
import { mergeGameEvents, type GameEvent } from './garden-game.ts'

export interface Tally {
  id: string
  title: string
  count: number
  color: string
  animalType: number
  goal?: number
  goalPeriod?: GoalPeriod
  goalDirection?: GoalDirection
}

export interface TallyEvent {
  tallyId: string
  timestamp: number
  change: number
  note?: string
}

export interface DailyTallyNote {
  date: string
  tallyId: string
  note: string
}

export interface AccountData {
  tallies: Tally[]
  tallyEvents: TallyEvent[]
  dailyTallyNotes: DailyTallyNote[]
  garden?: GardenState
  gardenGame?: GameEvent[]
}

export const EMPTY_ACCOUNT_DATA: AccountData = { tallies: [], tallyEvents: [], dailyTallyNotes: [] }

export interface SyncConflict {
  id: string
  label: string
  local: unknown
  remote: unknown
  kind?: 'garden'
}

function same(left: unknown, right: unknown) {
  return JSON.stringify(left) === JSON.stringify(right)
}

interface TallyBundle {
  tally: Tally | null
  events: TallyEvent[]
  notes: DailyTallyNote[]
}

function groupByTally(data: AccountData) {
  const grouped = new Map<string, TallyBundle>()
  const get = (id: string) => {
    let group = grouped.get(id)
    if (!group) {
      group = { tally: null, events: [], notes: [] }
      grouped.set(id, group)
    }
    return group
  }
  data.tallies.forEach(tally => { get(tally.id).tally = tally })
  data.tallyEvents.forEach(event => { get(event.tallyId).events.push(event) })
  data.dailyTallyNotes.forEach(note => { get(note.tallyId).notes.push(note) })
  return grouped
}

export function mergeAccountData(
  base: AccountData,
  local: AccountData,
  remote: AccountData,
  choices: Record<string, 'local' | 'remote'> = {},
): { data: AccountData; conflicts: SyncConflict[] } {
  const data: AccountData = { tallies: [], tallyEvents: [], dailyTallyNotes: [] }
  const conflicts: SyncConflict[] = []
  const before = groupByTally(base)
  const here = groupByTally(local)
  const there = groupByTally(remote)
  for (const id of new Set([...before.keys(), ...here.keys(), ...there.keys()])) {
    const oldValue = before.get(id)
    const localValue = here.get(id)
    const remoteValue = there.get(id)
    let value: TallyBundle | undefined
    if (same(localValue, remoteValue) || same(remoteValue, oldValue)) value = localValue
    else if (same(localValue, oldValue)) value = remoteValue
    else {
      const selected = choices[id]
      if (!selected) {
        const title = localValue?.tally?.title ?? remoteValue?.tally?.title ?? oldValue?.tally?.title ?? id
        conflicts.push({ id, label: title, local: localValue ?? null, remote: remoteValue ?? null })
      }
      value = selected === 'remote' ? remoteValue : localValue
    }
    if (value) {
      if (value.tally) data.tallies.push(value.tally)
      data.tallyEvents.push(...value.events)
      data.dailyTallyNotes.push(...value.notes)
    }
  }
  // Older clients can omit the garden when syncing; absence is not a deletion.
  let garden = local.garden ?? remote.garden
  if (local.garden?.kind === 'pet' && remote.garden?.kind === 'pet' &&
    local.garden.animalId === remote.garden.animalId && local.garden.hatchedAt === remote.garden.hatchedAt) {
    garden = mergeGardenAdoptions(local.garden, remote.garden)
  } else if (local.garden && remote.garden && !same(local.garden, remote.garden) && !same(remote.garden, base.garden)) {
    if (same(local.garden, base.garden)) garden = remote.garden
    else {
      let id = ':garden'
      while (before.has(id) || here.has(id) || there.has(id)) id += ':'
      if (!choices[id]) {
        conflicts.push({ id, label: 'Garden', kind: 'garden', local: local.garden, remote: remote.garden })
      }
      if (choices[id] === 'remote') garden = remote.garden
    }
  }
  if (garden) data.garden = garden
  if (local.gardenGame || remote.gardenGame) {
    data.gardenGame = mergeGameEvents(local.gardenGame ?? [], remote.gardenGame ?? [])
  }
  return { data, conflicts }
}
