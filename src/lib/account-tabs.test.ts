import { strict as assert } from 'node:assert'
import { test } from 'node:test'
import { EMPTY_ACCOUNT_DATA, type AccountData, type Tally, type TallyEvent } from './account-data.ts'
import { applyTabEdit, replayOutbox, type OutboxEntry } from './account-tabs.ts'

const tally = (id: string, count: number): Tally => ({ id, title: id, count, color: 'blue', animalType: 0 })
const event = (tallyId: string, timestamp: number): TallyEvent => ({ tallyId, timestamp, change: 1 })
const data = (tallies: Tally[], tallyEvents: TallyEvent[] = []): AccountData => ({ ...EMPTY_ACCOUNT_DATA, tallies, tallyEvents })

test('edits from another tab add to changes made in the owning tab meanwhile', () => {
  const owner = data([tally('a', 3), tally('b', 1), tally('c', 0)], [event('a', 1), event('a', 2), event('a', 2)])
  const tallies = { seq: 1, field: 'tallies' as const, prev: [tally('a', 1), tally('b', 1)], next: [tally('a', 2)] }
  assert.deepEqual(applyTabEdit(owner, tallies).tallies, [tally('a', 4), tally('c', 0)])

  const events = { seq: 2, field: 'tallyEvents' as const, prev: [event('a', 2)], next: [event('a', 2), event('a', 2)] }
  assert.deepEqual(applyTabEdit(owner, events).tallyEvents, [event('a', 1), event('a', 2), event('a', 2), event('a', 2)])
})

test('unconfirmed edits are replayed over newer state from the owning tab', () => {
  const increment = (tallies: Tally[] = []) => tallies.map(item => item.id === 'a' ? { ...item, count: item.count + 1 } : item)
  const outbox: OutboxEntry[] = [{ seq: 1, field: 'tallies', prev: [tally('a', 1)], next: [tally('a', 2)], update: increment }]
  assert.deepEqual(replayOutbox(data([tally('a', 4), tally('b', 1)]), outbox).tallies, [tally('a', 5), tally('b', 1)])
})
