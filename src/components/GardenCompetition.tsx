import { useEffect, useMemo, useRef, useState, type RefObject } from 'react'
import * as DialogPrimitive from '@radix-ui/react-dialog'
import { Button } from '@/components/ui/button'
import { createFight } from '@/lib/garden-fight'
import { contestPlaces, contestSeed, standings, TIERS, type Competition } from '@/lib/garden-game'
import { createRace, isRaceSport, type Race } from '@/lib/garden-race'
import { createSkateContest } from '@/lib/garden-skate'
import type { RenderAnimal } from './Garden'
import { FightArena } from './GardenFight'
import { Podium } from './GardenPodium'
import { RaceArena } from './GardenRace'
import { SkateArena } from './GardenSkate'
import './GardenCompetition.css'

const FIGHT_FINISH = ['Last one standing', 'Out in the final', 'Out in round 2', 'Out in round 1']

const staged = (result: Competition) => isRaceSport(result.sport)
  ? createRace(result.sport, contestPlaces(result), contestSeed(result)) : undefined

const skating = (result: Competition) => result.sport === 'Skateboarding' ? createSkateContest(contestPlaces(result), contestSeed(result)) : undefined

// What to say beside each place on the podium.
export function finishNotes(result: Competition, race = staged(result)) {
  if (result.sport === 'Fighting') return FIGHT_FINISH
  const skate = skating(result)
  if (skate) return standings(result).map(({ index }) => `${skate.scores[index].toFixed(1)} points`)
  if (!race) return []
  const first = Math.min(...race.finishes)
  return standings(result).map(({ index }) => index === race.winner ? 'Winner' : `+${((race.finishes[index] - first) / 1000).toFixed(2)} s`)
}

// Plays a contest on a screen of its own, then shows the top three on a podium. Skipping jumps straight to the end.
export function CompetitionView({ result, renderAnimal, onDone, returnFocus }: {
  result: Competition; renderAnimal: RenderAnimal; onDone: () => void; returnFocus: RefObject<HTMLElement | null>
}) {
  const fight = useMemo(() => result.sport === 'Fighting' ? createFight(contestPlaces(result), contestSeed(result)) : undefined, [result])
  const race = useMemo<Race | undefined>(() => staged(result), [result])
  const skate = useMemo(() => skating(result), [result])
  const duration = fight?.duration ?? race?.duration ?? skate?.duration ?? 0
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
          <DialogPrimitive.Title className="competition-title">{TIERS[result.tier]} {result.sport}{over && ' · Results'}</DialogPrimitive.Title>
          {!over && <Button ref={skip} type="button" size="sm" variant="secondary" onClick={() => setElapsed(duration)}>Skip</Button>}
        </header>
        <DialogPrimitive.Description className="sr-only">
          Four animals compete. Skip to jump to the results.
        </DialogPrimitive.Description>
        <div className="competition-body">
          {!over && fight && <FightArena result={result} fight={fight} elapsed={elapsed} renderAnimal={renderAnimal} />}
          {!over && race && <RaceArena result={result} race={race} elapsed={elapsed} renderAnimal={renderAnimal} />}
          {!over && skate && <SkateArena result={result} contest={skate} elapsed={elapsed} renderAnimal={renderAnimal} />}
          {over && <Podium result={result} renderAnimal={renderAnimal} notes={notes} onDone={onDone} />}
        </div>
      </DialogPrimitive.Content>
    </DialogPrimitive.Portal>
  </DialogPrimitive.Root>
}
