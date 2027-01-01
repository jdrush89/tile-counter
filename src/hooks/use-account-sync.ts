import { useCallback, useEffect, useRef, useState } from 'react'
import { Capacitor } from '@capacitor/core'
import { z } from 'zod'
import { readStorage, writeStorage } from '@/hooks/use-storage'
import { EMPTY_ACCOUNT_DATA, mergeAccountData, type AccountData, type SyncConflict } from '@/lib/account-data'
import { applyTabEdit, keepUnchangedFields, recordAck, replayOutbox, type AccountField, type FieldUpdate, type OutboxEntry, type TabEdit } from '@/lib/account-tabs'
import { supabase } from '@/lib/supabase'
import { GOAL_DIRECTIONS, GOAL_PERIODS } from '@/lib/goals'
import { GARDEN_SPECIES, MAX_GARDEN_NAME_LENGTH } from '@/lib/garden'
import { ADDED_GARDEN_STATS, GARDEN_STAT_KEYS, type GardenStats } from '@/lib/garden-stats'
import { gameEventSchema } from '@/lib/garden-game'

const gardenAnimalId = z.number().int().min(0).max(GARDEN_SPECIES.length - 1)
const gardenStats = z.record(z.enum(GARDEN_STAT_KEYS), z.object({
  affinity: z.number().int().min(1).max(100),
  current: z.number().int().nonnegative(),
// Older saves lack stats added since, which are rolled when the animal is read.
})).refine((stats): stats is GardenStats => GARDEN_STAT_KEYS.every(key => stats[key] !== undefined || ADDED_GARDEN_STATS.includes(key)), 'Missing animal stats')
const gardenPet = z.object({
  animalId: gardenAnimalId, hatchedAt: z.number().int().nonnegative(),
  paletteId: gardenAnimalId.optional(),
  name: z.string().trim().min(1).max(MAX_GARDEN_NAME_LENGTH).optional(),
  gender: z.enum(['female', 'male']).optional(),
  lastRubbedAt: z.number().int().nonnegative().optional(),
  lastFedAt: z.number().int().nonnegative().optional(),
  stats: gardenStats.optional(),
  releasedAt: z.number().int().nonnegative().optional(),
})
const dataSchema = z.object({
  tallies: z.array(z.object({
    id: z.string(), title: z.string(), count: z.number(), color: z.string(),
    animalType: z.number().optional(), goal: z.number().optional(),
    goalPeriod: z.enum(GOAL_PERIODS).optional(), goalDirection: z.enum(GOAL_DIRECTIONS).optional(),
  }).passthrough()),
  tallyEvents: z.array(z.object({
    tallyId: z.string(), timestamp: z.number(), change: z.number(), note: z.string().optional(),
  }).passthrough()),
  dailyTallyNotes: z.array(z.object({
    tallyId: z.string(), date: z.string(), note: z.string(),
  }).passthrough()),
  garden: z.discriminatedUnion('kind', [
    z.object({ kind: z.literal('egg'), animalId: gardenAnimalId }),
    gardenPet.extend({
      kind: z.literal('pet'),
      adopted: z.array(gardenPet.extend({ visitDay: z.number().int().nonnegative() }))
        .refine(pets => new Set(pets.map(pet => pet.visitDay)).size === pets.length, 'Duplicate Garden adoption days')
        .optional(),
      broods: z.array(z.object({
        id: z.string().regex(/^egg:[\da-f-]{36}$/),
        laidAt: z.number().int().nonnegative(),
        animalId: gardenAnimalId, paletteId: gardenAnimalId, gender: z.enum(['female', 'male']),
        stats: gardenStats, rubs: z.array(z.number().int().nonnegative()).max(288),
        child: gardenPet.optional(),
      })).optional(),
    }),
  ]).nullish().transform(garden => garden ?? undefined),
  gardenGame: z.array(gameEventSchema).optional(),
}).refine(data => new Set(data.tallies.map(tally => tally.id)).size === data.tallies.length, 'Duplicate tally IDs need to be resolved before syncing').transform(data => ({
  ...data,
  tallies: data.tallies.map(tally => ({ ...tally, animalType: tally.animalType ?? 0 })),
}))

interface Cache {
  data: AccountData
  base: AccountData
  revision: number | null
  guestBase: AccountData
  seq?: number
  // Latest edit applied from each tab, saved with the data so a new owner tab never applies one twice.
  acked?: Record<string, number>
}

export interface PendingConflict {
  kind: 'guest' | 'cloud'
  base: AccountData
  remote: AccountData
  revision: number | null
  conflicts: SyncConflict[]
}

type Choices = Record<string, 'local' | 'remote'>
type Setter<T> = (value: T | ((previous: T | undefined) => T)) => void

// One tab per account owns local storage and cloud syncing. Other tabs send it their edits
// over a BroadcastChannel and show the state it publishes.
interface TabState {
  cache?: Cache | null
  pending: PendingConflict | null
  status: string
  error: string | null
}

type TabMessage =
  | { type: 'hello' }
  | { type: 'sync' }
  | { type: 'resolve'; choices: Choices }
  | { type: 'edits'; from: string; edits: TabEdit[] }
  | { type: 'state'; term: number; leader: string; state: TabState }

interface TabSession {
  id: string
  channel: BroadcastChannel | null
  role: 'leader' | 'follower'
  ready: boolean
  term: number
  leader: { term: number; id: string } | null
  request: number
  release: () => void
  outbox: OutboxEntry[]
  seq: number
  confirmed: Cache | null
  received: boolean
  published: Cache | null | undefined
  publishQueued: boolean
  waitingSince: number | null
  heardAt: number
  drained: Array<() => void>
}

const LEADER_TIMEOUT = 3000

function errorMessage(error: unknown) {
  if (error && typeof error === 'object' && 'message' in error && typeof error.message === 'string') return error.message
  return String(error)
}

function parseCache(stored: Cache): Cache {
  return {
    data: dataSchema.parse(stored.data),
    base: dataSchema.parse(stored.base),
    guestBase: dataSchema.parse(stored.guestBase),
    revision: stored.revision,
    seq: stored.seq,
    acked: stored.acked && typeof stored.acked === 'object' ? stored.acked : {},
  }
}

const toEdit = ({ seq, field, prev, next }: OutboxEntry): TabEdit => ({ seq, field, prev, next })

function newTabId() {
  return typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2)}`
}

export function useAccountSync(userId: string | null, deviceId: string) {
  const [cache, setCache] = useState<Cache | null>(null)
  const [status, setStatusState] = useState('Preparing account data...')
  const [error, setErrorState] = useState<string | null>(null)
  const [pending, setPendingState] = useState<PendingConflict | null>(null)
  const cacheRef = useRef<Cache | null>(null)
  const pendingRef = useRef<PendingConflict | null>(null)
  const statusRef = useRef('Preparing account data...')
  const errorRef = useRef<string | null>(null)
  const saving = useRef<Promise<void>>(Promise.resolve())
  const syncing = useRef(false)
  const mounted = useRef(false)
  const tab = useRef<TabSession | null>(null)

  const publish = useCallback((full = false) => {
    const session = tab.current
    if (!session?.channel || session.role !== 'leader' || !session.ready) return
    const current = cacheRef.current
    const state: TabState = { pending: pendingRef.current, status: statusRef.current, error: errorRef.current }
    if (full || current !== session.published) state.cache = current
    session.published = current
    session.channel.postMessage({ type: 'state', term: session.term, leader: session.id, state } satisfies TabMessage)
  }, [])

  const publishSoon = useCallback(() => {
    const session = tab.current
    if (!session || session.role !== 'leader' || session.publishQueued) return
    session.publishQueued = true
    queueMicrotask(() => {
      session.publishQueued = false
      if (tab.current === session) publish()
    })
  }, [publish])

  const setStatus = useCallback((value: string) => {
    statusRef.current = value
    if (mounted.current) setStatusState(value)
    publishSoon()
  }, [publishSoon])

  const setError = useCallback((value: string | null) => {
    errorRef.current = value
    if (mounted.current) setErrorState(value)
    publishSoon()
  }, [publishSoon])

  const setPending = useCallback((value: PendingConflict | null) => {
    pendingRef.current = value
    setPendingState(value)
    publishSoon()
  }, [publishSoon])

  const show = useCallback((next: Cache | null) => {
    cacheRef.current = next
    setCache(next)
  }, [])

  const persist = useCallback((next: Cache) => {
    const stamped = { ...next, seq: Math.max(cacheRef.current?.seq ?? 0, next.seq ?? 0) + 1 }
    show(stamped)
    publishSoon()
    if (!userId) return
    const session = tab.current
    saving.current = saving.current.catch(() => {}).then(() => {
      if (session && session.role !== 'leader') return
      return writeStorage(`account-sync-${userId}`, stamped)
    })
    saving.current.catch((failure: unknown) => {
      if (mounted.current) setError(`Could not save on this device: ${errorMessage(failure)}`)
    })
  }, [userId, show, publishSoon, setError])

  const sync = useCallback(async () => {
    const session = tab.current
    if (session && session.role !== 'leader') {
      session.channel?.postMessage({ type: 'sync' } satisfies TabMessage)
      return
    }
    if (!supabase || !userId || !session?.ready || !cacheRef.current || pendingRef.current || syncing.current) return
    syncing.current = true
    try {
      await saving.current
      if (mounted.current) { setError(null); setStatus('Syncing...') }
      const response = await supabase.from('account_tallies').select('data, revision').eq('user_id', userId).maybeSingle()
      if (response.error) throw response.error
      const remote = response.data ? dataSchema.parse(response.data.data) : EMPTY_ACCOUNT_DATA
      const revision: number | null = response.data?.revision ?? null
      const current = cacheRef.current
      if (!current || !mounted.current || session.role !== 'leader') return
      const merged = mergeAccountData(current.base, current.data, remote)
      if (merged.conflicts.length) {
        setPending({ kind: 'cloud', base: current.base, remote, revision, conflicts: merged.conflicts })
        setStatus('Changes need your attention')
        return
      }
      const localAtSend = current.data
      let savedRevision = revision
      if (JSON.stringify(merged.data) !== JSON.stringify(remote) || revision === null) {
        const result = revision === null
          ? await supabase.from('account_tallies').insert({ user_id: userId, data: merged.data, revision: 1 }).select('revision').maybeSingle()
          : await supabase.from('account_tallies').update({ data: merged.data, revision: revision + 1, updated_at: new Date().toISOString() })
            .eq('user_id', userId).eq('revision', revision).select('revision').maybeSingle()
        if (result.error) {
          if (result.error.code === '23505') return
          throw result.error
        }
        if (!result.data) return
        savedRevision = result.data.revision
      }
      const latest = cacheRef.current
      if (!latest || !mounted.current || session.role !== 'leader') return
      const afterSend = mergeAccountData(localAtSend, latest.data, merged.data)
      if (afterSend.conflicts.length) {
        persist({ ...latest, base: localAtSend, revision: savedRevision })
        setPending({ kind: 'cloud', base: localAtSend, remote: merged.data, revision: savedRevision, conflicts: afterSend.conflicts })
        setStatus('Changes need your attention')
      } else {
        const next = { ...latest, data: afterSend.data, base: merged.data, revision: savedRevision }
        if (JSON.stringify(next) !== JSON.stringify(latest)) {
          persist(next)
          await saving.current
        }
        if (mounted.current) setStatus(JSON.stringify(afterSend.data) === JSON.stringify(merged.data) ? 'Synced' : 'Changes waiting to sync')
      }
    } catch (failure) {
      if (mounted.current) {
        setError(`Sync paused: ${errorMessage(failure)}. Your changes remain on this device.`)
        setStatus('Not synced')
      }
    } finally {
      syncing.current = false
    }
  }, [persist, userId, setError, setStatus, setPending])

  const resolveConflicts = useCallback((choices: Choices) => {
    const session = tab.current
    if (session && session.role !== 'leader') {
      session.channel?.postMessage({ type: 'resolve', choices } satisfies TabMessage)
      return
    }
    const conflict = pendingRef.current
    const current = cacheRef.current
    if (!conflict || !current) return
    const merged = mergeAccountData(conflict.base, current.data, conflict.remote, choices)
    if (merged.conflicts.length) return
    persist(conflict.kind === 'guest'
      ? { ...current, data: merged.data, guestBase: conflict.remote }
      : { ...current, data: merged.data, base: conflict.remote, revision: conflict.revision })
    setPending(null)
    setStatus('Changes waiting to sync')
  }, [persist, setPending, setStatus])

  useEffect(() => {
    if (!userId) return
    let active = true
    let queued: AbortController | null = null
    let watchdog: number | undefined
    let onVisible: (() => void) | null = null
    mounted.current = true
    const session: TabSession = {
      id: newTabId(), channel: null, role: 'follower', ready: false, term: 0, leader: null, request: 0, release: () => {},
      outbox: [], seq: 0, confirmed: null, received: false, published: undefined, publishQueued: false,
      waitingSince: Date.now(), heardAt: 0, drained: [],
    }
    tab.current = session
    const post = (message: TabMessage) => session.channel?.postMessage(message)

    const drain = () => {
      if (!session.outbox.length) session.drained.splice(0).forEach(done => done())
    }

    const initializeLeader = async () => {
      const [stored, tallies, tallyEvents, dailyTallyNotes, garden, gardenGame] = await Promise.all([
        readStorage<Cache>(`account-sync-${userId}`),
        readStorage<AccountData['tallies']>(`tallies-${deviceId}`),
        readStorage<AccountData['tallyEvents']>(`tally-events-${deviceId}`),
        readStorage<AccountData['dailyTallyNotes']>(`daily-tally-notes-${deviceId}`),
        readStorage<AccountData['garden']>(`garden-${deviceId}`),
        readStorage<AccountData['gardenGame']>(`garden-game-${deviceId}`),
      ])
      const guest = dataSchema.parse({ tallies: tallies ?? [], tallyEvents: tallyEvents ?? [], dailyTallyNotes: dailyTallyNotes ?? [], garden, gardenGame: gardenGame ?? undefined })
      if (!active || session.role !== 'leader') return
      // The previous owner's last broadcast can be newer than what this tab reads from storage.
      const saved = stored ? parseCache(stored) : null
      const inherited = session.confirmed
      let current = saved && (!inherited || (saved.seq ?? 0) >= (inherited.seq ?? 0)) ? saved : inherited
      if (current && session.seq) {
        const unsent = session.outbox.filter(entry => entry.seq > (current?.acked?.[session.id] ?? 0))
        current = { ...current, data: unsent.reduce<AccountData>(applyTabEdit, current.data), acked: recordAck(current.acked, session.id, session.seq) }
      }
      session.outbox = []
      setPending(null)
      if (!current) {
        persist({ data: guest, base: EMPTY_ACCOUNT_DATA, revision: null, guestBase: guest })
        return
      }
      const merged = mergeAccountData(current.guestBase, current.data, guest)
      persist(current)
      if (merged.conflicts.length) {
        setPending({ kind: 'guest', base: current.guestBase, remote: guest, revision: current.revision, conflicts: merged.conflicts })
        setStatus('Local data needs your attention')
      } else {
        persist({ ...current, data: merged.data, guestBase: guest })
      }
    }

    const lead = async (request: number) => {
      session.role = 'leader'
      session.ready = false
      session.term = Date.now()
      session.leader = null
      const released = new Promise<void>(resolve => { session.release = resolve })
      try {
        await initializeLeader()
      } catch (failure) {
        if (active && session.request === request) setError(`Could not load account data: ${errorMessage(failure)}`)
      }
      if (active && session.request === request && session.role === 'leader') {
        session.ready = true
        drain()
        publish(true)
      }
      await released
    }

    const demote = () => {
      if (session.role !== 'leader') return
      session.role = 'follower'
      session.ready = false
      session.release()
      session.confirmed = cacheRef.current
      session.received = false
      session.leader = null
      session.waitingSince = Date.now()
      post({ type: 'hello' })
      requestLeadership()
    }

    // Waits in line to own the account. A visible tab takes over when the owner stops answering,
    // which happens when a browser suspends a background tab.
    function requestLeadership(steal = false) {
      queued?.abort()
      const controller = steal ? null : new AbortController()
      queued = controller
      const request = ++session.request
      let granted = false
      navigator.locks.request(`tally-account-leader-${userId}`, controller ? { signal: controller.signal } : { steal: true }, async () => {
        if (!active || session.request !== request) return
        granted = true
        const leading = lead(request)
        // Older versions of the app only open an account while this lock is free.
        navigator.locks.request(`tally-account-${userId}`, { ifAvailable: true }, lock => lock ? leading : undefined).catch(() => {})
        await leading
      }).catch((failure: unknown) => {
        if (!active || session.request !== request) return
        if (granted) demote()
        else setError(`Could not load account data: ${errorMessage(failure)}`)
      })
    }

    const follow = ({ term, leader, state }: Extract<TabMessage, { type: 'state' }>) => {
      const known = session.leader
      if (known && (term < known.term || (term === known.term && leader < known.id))) return
      const changed = !known || known.term !== term || known.id !== leader
      session.leader = { term, id: leader }
      session.heardAt = Date.now()
      if (state.cache !== undefined) {
        session.confirmed = state.cache
        session.received = true
      }
      const acked = session.confirmed?.acked?.[session.id] ?? 0
      const unconfirmed = session.outbox.length
      session.outbox = session.outbox.filter(entry => entry.seq > acked)
      if (changed && session.outbox.length) post({ type: 'edits', from: session.id, edits: session.outbox.map(toEdit) })
      const waiting = session.outbox.length > 0 || !session.received
      session.waitingSince = !waiting ? null : changed ? Date.now() : session.waitingSince ?? Date.now()
      const base = session.confirmed
      if (state.cache !== undefined || session.outbox.length !== unconfirmed) {
        show(base && { ...base, data: keepUnchangedFields(cacheRef.current?.data, replayOutbox(base.data, session.outbox)) })
      }
      const nextStatus = session.outbox.length ? 'Changes waiting to sync' : state.status
      pendingRef.current = state.pending
      setPendingState(state.pending)
      statusRef.current = nextStatus
      setStatusState(nextStatus)
      errorRef.current = state.error
      setErrorState(state.error)
      drain()
    }

    const answer = (message: TabMessage) => {
      if (message.type === 'state') {
        if (message.term > session.term || (message.term === session.term && message.leader > session.id)) {
          demote()
          follow(message)
        }
        return
      }
      if (!session.ready) return
      if (message.type === 'hello') publish(true)
      else if (message.type === 'sync') void sync()
      else if (message.type === 'resolve') resolveConflicts(message.choices)
      else {
        const current = cacheRef.current
        if (!current) return
        const applied = current.acked?.[message.from] ?? 0
        const edits = message.edits.filter(edit => edit.seq > applied)
        if (!edits.length) { publishSoon(); return }
        // Edits made while a conflict is waiting are dropped, matching edits made in this tab.
        const data = pendingRef.current ? current.data : edits.reduce<AccountData>(applyTabEdit, current.data)
        persist({ ...current, data, acked: recordAck(current.acked, message.from, edits[edits.length - 1].seq) })
        if (data !== current.data) setStatus('Changes waiting to sync')
      }
    }

    if (Capacitor.isNativePlatform()) {
      session.request = 1
      void lead(1)
    } else if (!navigator.locks || typeof BroadcastChannel === 'undefined') {
      setError('Could not load account data: This browser does not support safe account syncing. Update your browser or use another device.')
    } else {
      session.channel = new BroadcastChannel(`tally-account-${userId}`)
      session.channel.onmessage = (event: MessageEvent<TabMessage>) => {
        if (!active) return
        if (session.role === 'leader') answer(event.data)
        else if (event.data.type === 'state') follow(event.data)
      }
      post({ type: 'hello' })
      requestLeadership()
      // Checks the owner still answers when this tab is shown, so a suspended owner is replaced quickly.
      onVisible = () => {
        if (document.visibilityState !== 'visible' || session.role !== 'follower') return
        session.waitingSince ??= Date.now()
        session.received = false
        post({ type: 'hello' })
      }
      document.addEventListener('visibilitychange', onVisible)
      watchdog = window.setInterval(() => {
        if (session.role !== 'follower' || session.waitingSince === null || document.visibilityState !== 'visible') return
        if (Date.now() - Math.max(session.waitingSince, session.heardAt) < LEADER_TIMEOUT) return
        session.waitingSince = Date.now()
        requestLeadership(true)
      }, 1000)
    }

    return () => {
      active = false
      mounted.current = false
      window.clearInterval(watchdog)
      if (onVisible) document.removeEventListener('visibilitychange', onVisible)
      queued?.abort()
      session.channel?.close()
      session.channel = null
      if (tab.current === session) tab.current = null
      cacheRef.current = null
      pendingRef.current = null
      setCache(null)
      setPendingState(null)
      // Keep ownership until writes already queued by this tab finish.
      void saving.current.catch(() => {}).then(() => session.release())
    }
  }, [userId, deviceId, persist, publish, publishSoon, show, sync, resolveConflicts, setError, setPending, setStatus])

  useEffect(() => {
    if (!userId || !cache || pending) return
    const timer = window.setTimeout(() => {
      if (tab.current?.role === 'leader') void sync()
    }, 800)
    return () => window.clearTimeout(timer)
  }, [userId, cache, pending, sync])

  useEffect(() => {
    if (!userId) return
    const timer = window.setInterval(() => {
      if (tab.current?.role === 'leader') void sync()
    }, 10000)
    const onOnline = () => { void sync() }
    window.addEventListener('online', onOnline)
    window.addEventListener('focus', onOnline)
    return () => {
      window.clearInterval(timer)
      window.removeEventListener('online', onOnline)
      window.removeEventListener('focus', onOnline)
    }
  }, [userId, sync])

  const setField = useCallback(<K extends AccountField>(field: K, value: FieldUpdate<K>) => {
    const current = cacheRef.current
    const session = tab.current
    if (!current || !session || pendingRef.current) return
    const previous = current.data[field]
    const next = typeof value === 'function' ? (value as (previous: AccountData[K] | undefined) => AccountData[K])(previous) : value
    if (session.role === 'leader' && session.ready) {
      persist({ ...current, data: { ...current.data, [field]: next } })
      setStatus('Changes waiting to sync')
      return
    }
    // Kept until the owning tab confirms it, and replayed over newer state from that tab.
    session.outbox.push({ seq: ++session.seq, field, prev: previous, next, update: value } as OutboxEntry)
    session.waitingSince ??= Date.now()
    session.channel?.postMessage({ type: 'edits', from: session.id, edits: session.outbox.map(toEdit) } satisfies TabMessage)
    show({ ...current, data: { ...current.data, [field]: next } })
    statusRef.current = 'Changes waiting to sync'
    setStatusState(statusRef.current)
  }, [persist, setStatus, show])

  const waitForLocal = useCallback(() => {
    const session = tab.current
    if (!session || session.role === 'leader' || !session.outbox.length) return saving.current
    return new Promise<void>((resolve, reject) => {
      const timer = window.setTimeout(() => reject(new Error('Your latest changes are still being saved by another tab. Try again in a moment.')), 5000)
      session.drained.push(() => {
        window.clearTimeout(timer)
        resolve(saving.current)
      })
    })
  }, [])

  return {
    data: cache?.data,
    status, error, pending, resolveConflicts, retry: sync,
    waitForLocal,
    setTallies: ((value) => setField('tallies', value)) as Setter<AccountData['tallies']>,
    setTallyEvents: ((value) => setField('tallyEvents', value)) as Setter<AccountData['tallyEvents']>,
    setDailyTallyNotes: ((value) => setField('dailyTallyNotes', value)) as Setter<AccountData['dailyTallyNotes']>,
    setGarden: (value: AccountData['garden'] | ((previous: AccountData['garden']) => AccountData['garden'])) => setField('garden', value),
    setGardenGame: (update: (previous: AccountData['gardenGame']) => NonNullable<AccountData['gardenGame']>) => setField('gardenGame', update),
  }
}
