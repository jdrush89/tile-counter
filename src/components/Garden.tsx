import { useEffect, useRef, useState, type CSSProperties, type PointerEvent, type ReactNode } from 'react'
import { ArrowLeft, HandPalm, Heart, Plant } from '@phosphor-icons/react'
import { Button } from '@/components/ui/button'
import { GARDEN_ANIMALS } from '@/lib/animals'
import { drawGardenEggs, getGardenGrowth, getRubProgress, HATCH_TIME_MS, type GardenState } from '@/lib/garden'
import { GardenEgg } from './GardenEgg'
import './Garden.css'

type RenderAnimal = (animalId: number, phase: number) => ReactNode
const RUB_GRACE_MS = 180

function GardenLandscape() {
  return (
    <div className="garden-landscape" aria-hidden="true">
      <svg className="garden-sky" viewBox="0 0 800 240" preserveAspectRatio="xMidYMin meet">
        <circle className="garden-sun" cx="652" cy="106" r="24" />
        <path className="garden-cloud" d="M65 130q-15-17 13-21 7-21 30-10 23-10 33 8 28 1 19 23ZM370 83q-10-13 13-17 9-17 30-8 22-4 28 10 19 4 15 15ZM517 184q-12-17 12-20 8-18 29-11 20-7 32 9 23 3 19 22Z" />
      </svg>
      <svg className="garden-hedge" viewBox="0 0 800 100" preserveAspectRatio="none">
        <path d="M0 100V58q20-26 50-8 22-38 58-19 38-42 71 3 35-12 63 22 38-14 66 14 32-19 66-3 29-19 62 1 32-32 73-16 26-35 61-19 39-41 74 1 38-17 63 14 41-15 67 21 15-12 26-11v42Z" />
        <path className="garden-grass" d="M121 98l-5-7m5 7 3-10m77 10 6-7m100 7-4-9m4 9 6-6m173 6 5-7m119 7-5-8m5 8 7-6m68 6 5-10" />
      </svg>
      <div className="garden-ground">
        <svg className="garden-plants" viewBox="0 0 800 88" preserveAspectRatio="none">
          <path className="garden-grass" d="M28 34l-6-10m6 10 5-13m35 42 5-9m91-25 2-11m-2 11-7-7m121 36 7-11m-7 11-5-7m104-19 6-12m96 40-6-9m6 9 5-12m71-30 6-10m116 37-6-9m6 9 5-13m72-16 7-9" />
          <path className="garden-stems" d="M105 46V19m0 20-10-8m10 5 10-9m99 44V48m0 17 10-8m124-14V21m0 16-10-8m252 35V35m0 22-10-8m10 4 10-9m132-3V19m0 16-10-8" />
          <path className="garden-flowers" d="M105 18h.1m109 29h.1m134-27h.1m242 14h.1m142-16h.1" />
        </svg>
      </div>
      {(['left', 'right'] as const).map(side => (
        <svg key={side} className={`garden-gate garden-gate-${side}`} viewBox="0 0 80 96">
          <path className="garden-gate-posts" d="M4 96V12l6-8 6 8v84ZM64 96V12l6-8 6 8v84Z" />
          <path className="garden-gate-boards" d="M16 87V34q24-17 48 0v53Z" />
          <path className="garden-gate-grain" d="M28 28v58m12-59v59m12-58v58" />
          <path className="garden-gate-braces" d="M17 43h46M17 74h46m-45 0 44-31" />
          <circle className="garden-gate-latch" cx="57" cy="57" r="4" />
        </svg>
      ))}
    </div>
  )
}

function GardenAnimal({ state, happy, paused, renderAnimal }: {
  state: Extract<GardenState, { kind: 'pet' }>
  happy: boolean
  paused: boolean
  renderAnimal: RenderAnimal
}) {
  const [now, setNow] = useState(Date.now)
  const [phase, setPhase] = useState(0)
  const growth = getGardenGrowth(state, now)
  useEffect(() => {
    const refresh = () => setNow(Date.now())
    const timer = window.setInterval(refresh, 30_000)
    window.addEventListener('focus', refresh)
    return () => {
      window.clearInterval(timer)
      window.removeEventListener('focus', refresh)
    }
  }, [])
  useEffect(() => {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)')
    if (reduced.matches || (paused && !happy)) return
    const timer = window.setInterval(() => setPhase(value => value + (happy ? 0.65 : 0.32)), 65)
    return () => window.clearInterval(timer)
  }, [paused, happy])
  const name = GARDEN_ANIMALS.find(animal => animal.id === state.animalId)?.name

  return (
    <>
      <div className="garden-stage-info">
        <strong>{growth.stage} {name}</strong>
        {growth.nextStageAt !== undefined && (
          <span>{growth.stage === 'Baby' ? 'Juvenile' : 'Adult'} on {new Date(growth.nextStageAt).toLocaleDateString(undefined, { dateStyle: 'medium' })}</span>
        )}
      </div>
      <div className="garden-walker" data-paused={paused || happy} style={{ '--animal-size': `${growth.width}px` } as CSSProperties}>
        <div className="garden-shadow" />
        <div className="garden-animal" data-stage={growth.stage.toLowerCase()} data-happy={happy} role="img" aria-label={`${growth.stage} ${name}`}>
          {renderAnimal(state.animalId, phase)}
        </div>
        {happy && (
          <div className="garden-hearts" aria-hidden="true">
            <Heart weight="fill" /><Heart weight="fill" /><Heart weight="fill" />
          </div>
        )}
      </div>
    </>
  )
}

interface RubGesture {
  pointer: number
  x: number
  y: number
  activeUntil: number
  bounds: DOMRect
}

export function Garden({ state, onChange, onClose, renderAnimal }: {
  state: GardenState | undefined
  onChange: (next: GardenState) => void
  onClose: () => void
  renderAnimal: RenderAnimal
}) {
  const [eggs] = useState(() => drawGardenEggs(GARDEN_ANIMALS))
  const [rubMode, setRubMode] = useState(false)
  const [progress, setProgress] = useState(0)
  const [warm, setWarm] = useState(false)
  const [happy, setHappy] = useState(false)
  const [holding, setHolding] = useState(false)
  const gesture = useRef<RubGesture | null>(null)
  const lastActive = useRef(0)
  const total = useRef(0)
  const done = useRef(false)
  const latestChange = useRef(onChange)
  const backButton = useRef<HTMLButtonElement>(null)
  useEffect(() => { latestChange.current = onChange }, [onChange])
  useEffect(() => { backButton.current?.focus({ preventScroll: true }) }, [])
  const kind = state?.kind
  const animalId = state?.animalId
  const name = GARDEN_ANIMALS.find(animal => animal.id === animalId)?.name

  useEffect(() => {
    if (!rubMode || animalId === undefined) return
    let frame = 0
    let previous = performance.now()
    const tick = (now: number) => {
      const activeUntil = gesture.current?.activeUntil ?? 0
      const active = activeUntil > previous && now - previous < RUB_GRACE_MS * 2
      if (kind === 'egg' && active && !done.current) {
        total.current = getRubProgress(total.current, previous, now, activeUntil)
        setProgress(total.current)
        if (total.current >= HATCH_TIME_MS) {
          done.current = true
          latestChange.current({ kind: 'pet', animalId, hatchedAt: Date.now() })
        }
      }
      setWarm(kind === 'egg' && active)
      if (active) lastActive.current = now
      setHappy(kind === 'pet' && lastActive.current > 0 && now < lastActive.current + 850)
      previous = now
      if (!done.current) frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [rubMode, kind, animalId])

  function startRub(event: PointerEvent<HTMLElement>, target: Element = event.currentTarget) {
    if (!rubMode || event.button !== 0 || !event.isPrimary || gesture.current) return
    event.currentTarget.setPointerCapture(event.pointerId)
    gesture.current = { pointer: event.pointerId, x: event.clientX, y: event.clientY, activeUntil: 0, bounds: target.getBoundingClientRect() }
    setHolding(true)
  }

  function moveRub(event: PointerEvent<HTMLElement>) {
    const current = gesture.current
    if (!current || current.pointer !== event.pointerId) return
    const { left, right, top, bottom } = current.bounds
    if (event.clientX < left - 12 || event.clientX > right + 12 || event.clientY < top - 12 || event.clientY > bottom + 12) {
      current.activeUntil = 0
      return
    }
    if (Math.hypot(event.clientX - current.x, event.clientY - current.y) < 3) return
    gesture.current = { ...current, x: event.clientX, y: event.clientY, activeUntil: performance.now() + RUB_GRACE_MS }
  }

  function endRub(event: PointerEvent<HTMLElement>) {
    if (gesture.current?.pointer !== event.pointerId) return
    gesture.current = null
    setHolding(false)
  }

  const rubHandlers = {
    onPointerDown: startRub, onPointerMove: moveRub, onPointerUp: endRub,
    onPointerCancel: endRub, onLostPointerCapture: endRub,
  }

  return (
    <main className="garden-page" aria-labelledby="garden-title">
        <header className="garden-header">
          <Button ref={backButton} type="button" variant="outline" className="garden-back" onClick={onClose}>
            <ArrowLeft weight="bold" /> Tallies
          </Button>
          <div className="garden-heading">
            <h1 id="garden-title"><Plant weight="fill" /> Garden</h1>
            <p>
              {!state ? 'Your garden is empty. Choose one of three eggs to begin.'
                : state.kind === 'egg' ? 'Select Rub, then hold and move over the egg for five seconds.'
                : 'Your animal grows even while you’re away. Select Rub to give it a scratch.'}
            </p>
          </div>
        </header>

        <div className="garden-scene" data-rub={rubMode}>
          <GardenLandscape />

          {!state && (
            <div className="garden-choices">
              {eggs.map(animal => (
                <Button key={animal.id} type="button" variant="outline" className="garden-choice h-auto flex-col whitespace-normal"
                  onClick={() => onChange({ kind: 'egg', animalId: animal.id })}>
                  <GardenEgg id={animal.id} /><span>{animal.name}</span>
                </Button>
              ))}
            </div>
          )}

          {state?.kind === 'egg' && (
            <div className="garden-egg-area">
              <div className="garden-rub-target" data-warm={warm} {...rubHandlers}>
                {warm && (
                  <svg className="garden-heat" viewBox="0 0 64 36" aria-hidden="true">
                    <path d="M16 32c-9-13 9-13 0-27m16 27c-9-13 9-13 0-27m16 27c-9-13 9-13 0-27" />
                  </svg>
                )}
                <GardenEgg id={state.animalId} />
              </div>
              <p>{name} egg</p>
              <progress max={HATCH_TIME_MS} value={progress} aria-label="Egg hatching progress" />
            </div>
          )}

          {state?.kind === 'pet' && (
            <div className="garden-pet-area" {...rubHandlers}
              onPointerDown={event => {
                const animal = event.target instanceof Element && event.target.closest('.garden-animal')
                if (animal) startRub(event, animal)
              }}>
              <GardenAnimal state={state} paused={holding} happy={happy} renderAnimal={renderAnimal} />
            </div>
          )}
        </div>

        <footer className="garden-actions">
          <div className="garden-hotbar" role="group" aria-label="Garden actions">
            <button type="button" className="garden-slot" disabled={!state} aria-pressed={rubMode}
              onClick={() => {
                setRubMode(!rubMode)
                gesture.current = null
                setHolding(false)
                setWarm(false)
                setHappy(false)
                lastActive.current = 0
              }}>
              <HandPalm weight="fill" aria-hidden="true" /> <span>Rub</span>
            </button>
            {Array.from({ length: 6 }, (_, index) => <span key={index} className="garden-slot" aria-hidden="true" />)}
          </div>
          <span className="sr-only" role="status">{happy ? `${name} is happy!` : ''}</span>
        </footer>
    </main>
  )
}
