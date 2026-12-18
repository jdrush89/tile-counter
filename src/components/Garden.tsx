import { useEffect, useRef, useState, type CSSProperties, type PointerEvent, type ReactNode } from 'react'
import { ArrowLeft, HandPalm, Heart, Plant } from '@phosphor-icons/react'
import { Button } from '@/components/ui/button'
import { GARDEN_ANIMALS } from '@/lib/animals'
import { drawGardenEggs, getGardenGrowth, getRubProgress, HATCH_TIME_MS, type GardenState } from '@/lib/garden'
import { GardenEgg } from './GardenEgg'
import './Garden.css'

type RenderAnimal = (animalId: number, phase: number) => ReactNode
const RUB_GRACE_MS = 180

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
          <svg className="garden-landscape" viewBox="0 0 800 440" preserveAspectRatio="none" aria-hidden="true">
            <circle className="garden-sun" cx="674" cy="76" r="22" />
            <path className="garden-hill" d="M0 154Q130 72 282 144T558 127T800 147V440H0Z" />
            <path className="garden-lawn" d="M0 193Q194 131 412 173T800 158V440H0Z" />
            <path className="garden-path" d="M-20 274Q161 214 417 250T820 224" />
            <path className="garden-path garden-path-foreground" d="M-20 389Q161 314 417 338T820 303" />
            <path className="garden-grass" d="M69 213l3 5 4-7m113 18 3-5 4 5m133-21 4 6 3-8m145 15 3-5 4 6m88-19 4 5 4-8m137 17 4-5 4 5M91 282l4 4 3-6m123 22 4-6 4 6m385-19 3 6 4-9m103 3 4 5 3-7" />
            <path className="garden-grass" d="M52 309l6 10 5-15m54 100 8-12 5 10m554-110 8 11 7-14m35 113 8-15 8 12M290 301l5 8 8-12m244 109 7-12 7 9" />
            <path className="garden-grass" d="M176 407v-15m14 14v-26m15 25v-12m432 1v-15m14 16v-25m15 22v-12" />
            <path className="garden-flowers" d="M176 390h.1m14-12h.1m15 13h.1m432-14h.1m14-10h.1m15 11h.1" />
            <path className="garden-cloud" d="M66 79h112m376 23h89M221 49h58" />
          </svg>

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
