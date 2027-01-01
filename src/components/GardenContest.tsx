import { memo, useMemo, useRef, useState, type RefObject } from 'react'
import * as DialogPrimitive from '@radix-ui/react-dialog'
import { ArrowLeft } from '@phosphor-icons/react'
import { Button } from '@/components/ui/button'
import { GARDEN_ANIMALS } from '@/lib/animals'
import { getGardenPetStats, getGardenResidents, type PetGarden } from '@/lib/garden'
import {
  abilities, enterCompetition, petKey, SPORTS, sportForDate, SPORT_STATS, STAT_LABELS, TIERS,
  type Competition, type GardenProgress, type Sport,
} from '@/lib/garden-game'
import { getHistoryDateKey } from '@/lib/history'
import type { RenderAnimal } from './Garden'
import { finishNotes } from './GardenCompetition'
import { ContestScene } from './GardenContestScene'
import { Podium } from './GardenPodium'
import { boardColor, SkateBoard } from './GardenSkate'
import './GardenContest.css'

const PITCH: Record<Sport, string> = {
  Racing: 'race across a field of logs, hurdles, bees and thorn bushes',
  Swimming: 'swim through an underwater cave together, dodging fish, sharks and whirlpools',
  Climbing: 'scale a mountain together, dodging rockslides, snowfall and drifts',
  Fighting: 'brawl in the ring until only one is left standing',
  Skateboarding: 'take turns in the half-pipe, landing their best tricks for the judges',
}

const speciesOf = (animalId: number) => GARDEN_ANIMALS.find(animal => animal.id === animalId)?.name ?? 'Animal'

// The day's competition on a screen of its own: pick an animal, see it in the arena with its stats, and enter.
export const ContestView = memo(function ContestView({ garden, progress, now, debug, renderAnimal, onEnter, onDone, returnFocus }: {
  garden?: PetGarden; progress: GardenProgress; now: number; debug: boolean; renderAnimal: RenderAnimal
  onEnter: (entry: Competition) => void; onDone: () => void; returnFocus: RefObject<HTMLElement | null>
}) {
  const [picked, select] = useState('starter')
  const [pick, choose] = useState<Sport>()
  const entering = useRef(false)
  const date = getHistoryDateKey(new Date(now))
  const sport = debug && pick ? pick : sportForDate(date)
  const result = debug ? undefined : progress.competitions.get(date)
  const residents = useMemo(() => garden ? getGardenResidents(garden) : [], [garden])
  // The starter may have been released, so fall back to the first animal still in the Garden.
  const id = residents.some(entry => entry.id === picked) ? picked : residents[0]?.id ?? picked
  const pet = residents.find(entry => entry.id === id)?.pet
  const training = garden && progress.training.get(petKey(garden, id))
  const tier = training?.tiers[sport] ?? 0
  const stats = garden && pet && abilities(getGardenPetStats(pet, garden.hatchedAt), training, now)
  const notes = useMemo(() => result ? finishNotes(result) : [], [result])
  const name = pet && (pet.name ?? speciesOf(pet.animalId))

  function enter() {
    if (!garden || entering.current) return
    const entry = enterCompetition(garden, id, progress, Date.now(),
      debug ? { id: crypto.randomUUID(), sport: pick ?? sportForDate(date) } : undefined)
    if (!entry || (!debug && entry.date !== date)) return
    entering.current = true
    onEnter(entry)
  }

  return <DialogPrimitive.Root open onOpenChange={open => { if (!open) onDone() }}>
    <DialogPrimitive.Portal>
      <DialogPrimitive.Content className="contest-view" data-sport={sport} data-done={result ? '' : undefined}
        onCloseAutoFocus={event => { event.preventDefault(); if (!entering.current) returnFocus.current?.focus() }}>
        <header className="contest-bar">
          <Button type="button" size="sm" variant="secondary" onClick={onDone}>
            <ArrowLeft weight="bold" /> Garden
          </Button>
          <DialogPrimitive.Title className="contest-title">
            Daily competition<span> · {sport}</span>
          </DialogPrimitive.Title>
        </header>
        <DialogPrimitive.Description className="sr-only">
          {result ? 'Today’s entry is complete.' : `Choose an animal to enter the ${sport.toLowerCase()} competition.`}
        </DialogPrimitive.Description>
        {result ? <div className="podium-host">
          <Podium result={result} renderAnimal={renderAnimal} notes={notes} onDone={onDone}>
            <p>Today’s entry is complete. Come back tomorrow for a different sport.</p>
          </Podium>
        </div> : <div className="contest-stage" data-sport={sport}>
          <svg width="0" height="0" aria-hidden="true" focusable="false" style={{ position: 'absolute' }}>
            <filter id="contest-solid" colorInterpolationFilters="sRGB">
              <feComponentTransfer><feFuncA type="linear" slope="1.25" /></feComponentTransfer>
            </filter>
          </svg>
          <ContestScene sport={sport} />
          <p className="contest-pitch">Watch four animals {PITCH[sport]}. Every place earns coins and XP.</p>
          {pet && <div className="contest-hero" key={`${pet.animalId}-${pet.paletteId}`}>
            <i className="contest-shadow" />
            <div className="contest-hero-art" aria-label={name} role="img">
              <div className="contest-hero-solid">{renderAnimal(pet.animalId, 0, undefined, pet.paletteId)}</div>
            </div>
            {sport === 'Skateboarding' && <SkateBoard className="contest-board" color={boardColor(id)} />}
          </div>}
        </div>}
        {!result && <section className="contest-panel" aria-label="Your entry">
          {debug && <div role="group" aria-label="Sport" className="contest-sports">
            {SPORTS.map(option => <Button key={option} type="button" size="sm" variant={option === sport ? 'default' : 'secondary'}
              aria-pressed={option === sport} onClick={() => choose(option)}>{option}</Button>)}
          </div>}
          {pet && stats ? <>
            <div className="contest-who">
              <strong>{name}</strong>
              <span>{speciesOf(pet.animalId)} · {TIERS[tier]} {sport}{tier < TIERS.length - 1 && ` · win to unlock ${TIERS[tier + 1]}`}</span>
            </div>
            <dl className="contest-stats">
              {SPORT_STATS[sport].map(key => {
                const { current, bonus } = stats[key]
                return <div key={key}>
                  <dt>{STAT_LABELS[key]}</dt>
                  <dd>{current - bonus}{bonus > 0 && <strong> +{bonus}</strong>}</dd>
                  <span className="contest-meter" aria-hidden="true"><i style={{ width: `${Math.min(100, current)}%` }} /></span>
                </div>
              })}
            </dl>
            <div role="radiogroup" aria-label="Choose an animal" className="contest-picker">
              {residents.map(({ id: residentId, pet: resident }) => <label key={residentId} className="contest-chip">
                <input type="radio" name="contest-animal" className="sr-only" checked={residentId === id}
                  onChange={() => select(residentId)} />
                <span className="contest-chip-art" aria-hidden="true">{renderAnimal(resident.animalId, 0, undefined, resident.paletteId)}</span>
                <span className="contest-chip-name">{resident.name ?? speciesOf(resident.animalId)}</span>
              </label>)}
            </div>
          </> : <p className="contest-empty">Hatch your first egg to choose an animal.</p>}
          <Button type="button" className="contest-enter" disabled={!pet} onClick={enter}>Enter {TIERS[tier]} {sport}</Button>
        </section>}
      </DialogPrimitive.Content>
    </DialogPrimitive.Portal>
  </DialogPrimitive.Root>
})
