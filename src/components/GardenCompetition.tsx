import { useEffect, useMemo, useRef, useState, type ReactNode, type RefObject } from 'react'
import * as DialogPrimitive from '@radix-ui/react-dialog'
import { Button } from '@/components/ui/button'
import { createFight } from '@/lib/garden-fight'
import { contestPlaces, contestSeed, prize, SPORT_STATS, standings, STAT_LABELS, TIERS, type Competition } from '@/lib/garden-game'
import { createRace, isRaceSport, type Race } from '@/lib/garden-race'
import type { RenderAnimal } from './Garden'
import { FightArena } from './GardenFight'
import { RaceArena } from './GardenRace'
import { PLACES } from './contest-shared'
import './GardenCompetition.css'

const FIGHT_FINISH = ['Last one standing', 'Out in the final', 'Out in round 2', 'Out in round 1']

const staged = (result: Competition) => isRaceSport(result.sport)
  ? createRace(result.sport, contestPlaces(result), contestSeed(result)) : undefined

// What to say beside each place on the results card.
export function finishNotes(result: Competition, race = staged(result)) {
  if (result.sport === 'Fighting') return FIGHT_FINISH
  if (!race) return []
  const first = Math.min(...race.finishes)
  return standings(result).map(({ index }) => index === race.winner ? 'Winner' : `+${((race.finishes[index] - first) / 1000).toFixed(2)} s`)
}

export function Results({ result, renderAnimal, notes, children }: {
  result: Competition; renderAnimal: RenderAnimal; notes?: readonly string[]; children?: ReactNode
}) {
  const { place, coins } = prize(result)
  return <>
    <div role="status" className="rounded-lg bg-secondary p-3 text-center">
      <strong className="text-lg">{PLACES[place - 1]} place · +{coins} coins</strong>
      {place === 1 && <p>{TIERS[result.tier]} trophy earned{TIERS[result.tier + 1] && ` · ${TIERS[result.tier + 1]} unlocked`}</p>}
    </div>
    <ol>{standings(result).map(({ index, name, animalId, paletteId }, rank) =>
      <li key={index} className="flex items-center gap-3 border-b py-1">
        {rank + 1}<span className="contest-avatar">{renderAnimal(animalId, 0, undefined, paletteId)}</span>
        <span className="min-w-0 [overflow-wrap:anywhere]">{name}{index === 0 && <strong> (you)</strong>}</span>
        {notes?.[rank] && <span className="ml-auto whitespace-nowrap text-xs">{notes[rank]}</span>}
      </li>)}</ol>
    <p>{SPORT_STATS[result.sport].map(key => `${STAT_LABELS[key]} +${result.xp[key]} XP`).join(' · ')}</p>
    {children}
  </>
}

// Plays a contest on a screen of its own, then shows how it went. Skipping jumps straight to the end.
export function CompetitionView({ result, renderAnimal, onDone, returnFocus }: {
  result: Competition; renderAnimal: RenderAnimal; onDone: () => void; returnFocus: RefObject<HTMLElement | null>
}) {
  const fight = useMemo(() => result.sport === 'Fighting' ? createFight(contestPlaces(result), contestSeed(result)) : undefined, [result])
  const race = useMemo<Race | undefined>(() => staged(result), [result])
  const duration = fight?.duration ?? race?.duration ?? 0
  const notes = useMemo(() => finishNotes(result, race), [result, race])
  const [elapsed, setElapsed] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches ? duration : 0)
  const over = elapsed >= duration
  const skip = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (over) return
    const begin = performance.now() - elapsed
    let frame = requestAnimationFrame(function tick(time) {
      setElapsed(Math.min(duration, Math.max(0, time - begin)))
      frame = requestAnimationFrame(tick)
    })
    return () => cancelAnimationFrame(frame)
    // Playback resumes from where it was whenever it starts again; only the end of the contest stops it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [over, duration])

  return <DialogPrimitive.Root open>
    <DialogPrimitive.Portal>
      <DialogPrimitive.Content className="competition-view"
        onOpenAutoFocus={event => { event.preventDefault(); skip.current?.focus() }}
        onCloseAutoFocus={event => { event.preventDefault(); returnFocus.current?.focus() }}
        onEscapeKeyDown={event => { event.preventDefault(); if (over) onDone(); else setElapsed(duration) }}
        onPointerDownOutside={event => event.preventDefault()}
        onInteractOutside={event => event.preventDefault()}>
        <header className="competition-bar">
          <DialogPrimitive.Title className="competition-title">{TIERS[result.tier]} {result.sport}</DialogPrimitive.Title>
          {!over && <Button ref={skip} type="button" size="sm" variant="secondary" onClick={() => setElapsed(duration)}>Skip</Button>}
        </header>
        <DialogPrimitive.Description className="sr-only">
          Four animals compete. Skip to jump to the results.
        </DialogPrimitive.Description>
        <div className="competition-body">
          {fight && <FightArena result={result} fight={fight} elapsed={elapsed} renderAnimal={renderAnimal} />}
          {race && <RaceArena result={result} race={race} elapsed={elapsed} renderAnimal={renderAnimal} />}
          {over && <div className="competition-results">
            <div className="competition-card">
              <div className="competition-scroll">
                <Results result={result} renderAnimal={renderAnimal} notes={notes} />
              </div>
              <div className="competition-actions">
                <Button autoFocus type="button" onClick={onDone}>Back to the garden</Button>
              </div>
            </div>
          </div>}
        </div>
      </DialogPrimitive.Content>
    </DialogPrimitive.Portal>
  </DialogPrimitive.Root>
}
