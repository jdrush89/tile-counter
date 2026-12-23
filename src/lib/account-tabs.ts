import { mergeAccountData, type AccountData, type DailyTallyNote, type Tally, type TallyEvent } from './account-data.ts'
import { mergeGameEvents } from './garden-game.ts'

export type AccountField = keyof AccountData
export type FieldUpdate<K extends AccountField> = AccountData[K] | ((previous: AccountData[K] | undefined) => AccountData[K])

// An edit made in one tab, expressed as the field value it saw and the value it produced.
export interface TabEdit<K extends AccountField = AccountField> {
  seq: number
  field: K
  prev: AccountData[K]
  next: AccountData[K]
}

export interface OutboxEntry<K extends AccountField = AccountField> extends TabEdit<K> {
  update: FieldUpdate<K>
}

const MAX_ACKED_TABS = 20
const same = (left: unknown, right: unknown) => JSON.stringify(left) === JSON.stringify(right)

// Applies the edit's changes to items matched by key, keeping changes made to the list since the edit's tab saw it.
function rebaseKeyed<T>(prev: T[], next: T[], current: T[], key: (item: T) => string, merge: (old: T, mine: T, now: T) => T) {
  const before = new Map(prev.map(item => [key(item), item]))
  const after = new Map(next.map(item => [key(item), item]))
  const now = new Map(current.map(item => [key(item), item]))
  const resolve = (id: string) => {
    const old = before.get(id)
    const mine = after.get(id)
    const present = now.get(id)
    if (!mine) return old ? undefined : present
    if (!old) return mine
    if (same(old, mine)) return present
    return present ? merge(old, mine, present) : mine
  }
  const shared = (ids: string[]) => ids.filter(id => before.has(id) && after.has(id))
  const reordered = !same(shared(prev.map(key)), shared(next.map(key)))
  const order = reordered ? [...after.keys(), ...now.keys()] : [...now.keys(), ...after.keys()]
  return [...new Set(order)].flatMap(id => resolve(id) ?? [])
}

// Applies entries the edit added or removed, treating identical entries as separate copies.
function rebaseList<T>(prev: T[], next: T[], current: T[]) {
  const delta = new Map<string, number>()
  prev.forEach(item => { const id = JSON.stringify(item); delta.set(id, (delta.get(id) ?? 0) + 1) })
  next.forEach(item => { const id = JSON.stringify(item); delta.set(id, (delta.get(id) ?? 0) - 1) })
  const result = current.filter(item => {
    const id = JSON.stringify(item)
    const removed = delta.get(id) ?? 0
    if (removed <= 0) return true
    delta.set(id, removed - 1)
    return false
  })
  next.forEach(item => {
    const id = JSON.stringify(item)
    const added = delta.get(id) ?? 0
    if (added >= 0) return
    delta.set(id, added + 1)
    result.push(item)
  })
  return result
}

// Counts change by the amount the edit changed them, so taps in different tabs add up.
function rebaseTally(old: Tally, mine: Tally, now: Tally): Tally {
  const result: Record<string, unknown> = { ...now }
  const before = old as unknown as Record<string, unknown>
  const after = mine as unknown as Record<string, unknown>
  for (const key of new Set([...Object.keys(before), ...Object.keys(after)])) {
    if (same(before[key], after[key])) continue
    if (key === 'count') result.count = now.count + mine.count - old.count
    else if (after[key] === undefined) delete result[key]
    else result[key] = after[key]
  }
  return result as unknown as Tally
}

// Applies another tab's edit. If the field changed since that tab saw it, the edit's changes
// are applied on top so neither tab's work is lost.
export function applyTabEdit(data: AccountData, edit: TabEdit): AccountData {
  if (same(data[edit.field], edit.prev)) return { ...data, [edit.field]: edit.next }
  if (same(edit.prev, edit.next)) return data
  switch (edit.field) {
    case 'tallies':
      return { ...data, tallies: rebaseKeyed(edit.prev as Tally[], edit.next as Tally[], data.tallies, tally => tally.id, rebaseTally) }
    case 'tallyEvents':
      return { ...data, tallyEvents: rebaseList(edit.prev as TallyEvent[], edit.next as TallyEvent[], data.tallyEvents) }
    case 'dailyTallyNotes':
      return {
        ...data,
        dailyTallyNotes: rebaseKeyed(edit.prev as DailyTallyNote[], edit.next as DailyTallyNote[], data.dailyTallyNotes,
          note => `${note.tallyId}\n${note.date}`, (_old, mine) => mine),
      }
    case 'gardenGame':
      return { ...data, gardenGame: mergeGameEvents(data.gardenGame ?? [], (edit.next as AccountData['gardenGame']) ?? []) }
    default:
      return mergeAccountData({ ...data, garden: edit.prev as AccountData['garden'] }, { ...data, garden: edit.next as AccountData['garden'] }, data).data
  }
}

// Records the latest edit applied from a tab, keeping only recently active tabs.
export function recordAck(acked: Record<string, number> = {}, tab: string, seq: number) {
  const next = { ...acked }
  delete next[tab]
  next[tab] = seq
  const tabs = Object.keys(next)
  tabs.slice(0, Math.max(0, tabs.length - MAX_ACKED_TABS)).forEach(old => { delete next[old] })
  return next
}

// Reuses unchanged field values so copies received from another tab do not re-render or reset views.
export function keepUnchangedFields(previous: AccountData | undefined, next: AccountData): AccountData {
  if (!previous) return next
  const result: Record<string, unknown> = { ...next }
  for (const field of Object.keys(next) as AccountField[]) {
    if (same(previous[field], next[field])) result[field] = previous[field]
  }
  return result as unknown as AccountData
}

// Re-applies edits the owning tab has not confirmed yet on top of its latest data.
export function replayOutbox(data: AccountData, outbox: OutboxEntry[]): AccountData {
  return outbox.reduce<AccountData>((current, entry) => {
    const update = entry.update as FieldUpdate<typeof entry.field>
    const next = typeof update === 'function' ? update(current[entry.field]) : update
    return { ...current, [entry.field]: next }
  }, data)
}
