import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type FormEvent, type MouseEvent, type PointerEvent, type ReactNode } from 'react'
import { ArrowLeft, HandPalm, Heart, X } from '@phosphor-icons/react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { GARDEN_ANIMALS } from '@/lib/animals'
import { adoptGardenVisitor, BREED_INTERVAL_MS, careForGardenPets, drawGardenEggs, GARDEN_DAY_MS, getGardenCare, getGardenEggHatchTime, getGardenEggWarmth, getGardenGender, getGardenGrowth, getGardenPetStats, getGardenResidents, getGardenVisitor, getRubProgress, hatchGardenBroods, hatchGardenPet, HATCH_TIME_MS, layGardenEgg, MAX_GARDEN_NAME_LENGTH, rubGardenEgg, tryGardenBreeding, validateGardenName, type GardenBrood, type GardenCare, type GardenPet, type GardenState } from '@/lib/garden'
import { getGardenJump, getGardenNoise, isGardenSpeaking, startGardenActivity, stepGardenActivity, type GardenActivity } from '@/lib/garden-activity'
import { stepGardenFeeding, type GardenFood } from '@/lib/garden-feeding'
import { getGardenTime, isGardenBedtime, isGardenNocturnal, setGardenSleep } from '@/lib/garden-clock'
import { GARDEN_STAT_KEYS } from '@/lib/garden-stats'
import { abilities, giveTreat, isTreat, petKey, SHOP, STAT_LABELS, TREATS, TREAT_BONUS, TREAT_MS, type Competition, type GameAction, type GardenProgress, type Training, type Treat } from '@/lib/garden-game'
import { CompetitionView } from './GardenCompetition'
import { GardenAwards, GardenMenu, TreatIcon } from './GardenGames'
import foodBag from './garden-food.svg'
import { GardenEgg } from './GardenEgg'
import './Garden.css'

export type GardenRestPose = 'sit' | 'sleep'
export type RenderAnimal = (animalId: number, phase: number, pose?: GardenRestPose, paletteId?: number) => ReactNode
const RUB_GRACE_MS = 180
type GardenTool = 'rub' | 'feed' | Treat
type GardenTreated = { id: string; item: Treat; at: number }
type GardenChange = GardenState | ((previous: GardenState | undefined) => GardenState | undefined)

function GardenEggStats({ egg, now, onClose }: { egg: GardenBrood; now: number; onClose: () => void }) {
  const laid = new Date(egg.laidAt)
  return (
    <aside className="garden-stats" aria-label="Egg stats">
      <div className="garden-stats-title">
        <h2>Egg</h2>
        <Button type="button" size="icon" variant="ghost" onClick={onClose} aria-label="Close egg stats"><X /></Button>
      </div>
      <dl><div><dt>Laid</dt><dd><time dateTime={laid.toISOString()}>{laid.toLocaleString()}</time></dd></div></dl>
      <label>Warmness <meter min={0} max={100} value={getGardenEggWarmth(egg, now)} /></label>
    </aside>
  )
}

function GardenStats({ pet, now, visitor, starterHatchedAt, training, onClose }: {
  training?: Training
  pet: GardenPet & { visitDay?: number }; now: number; visitor: boolean; starterHatchedAt: number; onClose: () => void
}) {
  const species = GARDEN_ANIMALS.find(animal => animal.id === pet.animalId)?.name
  const days = Math.max(0, now - pet.hatchedAt) / GARDEN_DAY_MS
  const age = days >= 1 ? Math.floor(days) : Math.floor(days * 24)
  const ageUnit = days >= 1 ? 'day' : 'hour'
  const gender = getGardenGender(pet)
  const { happiness, hunger } = visitor ? { happiness: 100, hunger: 100 } : getGardenCare(pet, now)
  const stats = abilities(getGardenPetStats(pet, starterHatchedAt), training, now)
  return (
    <aside className="garden-stats" aria-label="Animal stats">
      <div className="garden-stats-title">
        <h2>{pet.name ?? species}</h2>
        <Button type="button" size="icon" variant="ghost" onClick={onClose} aria-label="Close animal stats"><X /></Button>
      </div>
      <dl>
        <div><dt>Type</dt><dd>{species}</dd></div>
        <div><dt>Sleep schedule</dt><dd>{isGardenNocturnal(pet.animalId) ? 'Nocturnal' : 'Diurnal'}</dd></div>
        <div><dt>Gender</dt><dd>{gender === 'female' ? '♀ Female' : '♂ Male'}</dd></div>
        <div><dt>Age</dt><dd>{age === 0 ? 'Under an hour' : `${age} ${ageUnit}${age === 1 ? '' : 's'}`}</dd></div>
      </dl>
      <label>Happiness <meter min={0} max={100} value={happiness} /></label>
      <label>Hunger <meter min={0} max={100} value={hunger} aria-valuetext={`${hunger}% fed`} /></label>
      <div className="garden-stat-scroll" role="region" aria-label="Abilities" tabIndex={0}>
        <table className="garden-stat-table" aria-label="Ability scores">
          <thead>
            <tr><th scope="col">Stat</th><th scope="col">Current</th><th scope="col">XP</th><th scope="col">Affinity</th></tr>
          </thead>
          <tbody>
            {GARDEN_STAT_KEYS.map(key => <tr key={key}>
              <th scope="row">{STAT_LABELS[key]}</th>
              <td>{stats[key].current - stats[key].bonus}{stats[key].bonus > 0 && <strong className="text-primary"> +{stats[key].bonus}</strong>}</td>
              <td>{stats[key].xp}</td>
              <td>{stats[key].affinity}</td>
            </tr>)}
          </tbody>
        </table>
        <p>100 XP adds one permanent point.</p>
        {TREATS.map(item => {
          const until = training?.boosts[item]
          return until && until > now && <p key={item}>{SHOP[item].name}: {Math.ceil((until - now) / 60_000)} min left</p>
        })}
      </div>
    </aside>
  )
}

const GARDEN_WIDTH = 2.5 // In viewport widths.
const GARDEN_MIN_ZOOM = 1 / GARDEN_WIDTH

function clampGardenLeft(left: number, zoom: number) {
  return Math.max(0, Math.min(left, GARDEN_WIDTH - 1 / zoom))
}

function fountainRiseAt(residents: HTMLDivElement | null) {
  const scene = residents?.closest<HTMLElement>('.garden-scene')
  const fountain = scene?.querySelector<SVGSVGElement>('.garden-fountain')
  const gate = scene?.querySelector<HTMLElement>('.garden-gate')
  if (!residents || !scene || !fountain || !gate || !residents.clientWidth) return () => 0

  const areaRect = residents.getBoundingClientRect()
  const fountainRect = fountain.getBoundingClientRect()
  const gateRect = gate.getBoundingClientRect()
  const scale = areaRect.width / residents.clientWidth
  const rootFontSize = Number.parseFloat(getComputedStyle(document.documentElement).fontSize) || 16
  const leftEdge = (gateRect.left + gateRect.width - areaRect.left) / scale + rootFontSize * 0.25
  const fountainLeft = (fountainRect.left - areaRect.left) / scale
  const center = fountainLeft + fountain.clientWidth / 2
  const trackWidth = (center - leftEdge) / 0.43
  if (trackWidth <= 0 || !scale) return () => 0
  const centerPosition = (center - leftEdge) / trackWidth
  const halfWidth = fountain.clientWidth / (2 * trackWidth)
  return (position: number) => {
    const offset = Math.abs(position - centerPosition) / halfWidth
    return offset <= 0.235
      ? fountain.clientWidth * (48 / 180)
      : offset <= 0.456
        ? fountain.clientWidth * (18 / 180)
        : 0
  }
}

function GardenSky() {
  return (
      <svg className="garden-sky" viewBox="0 0 800 240" preserveAspectRatio="xMidYMin meet" aria-hidden="true">
        <circle className="garden-sun" cx="652" cy="106" r="24" />
        <path className="garden-moon" d="M653 80a26 26 0 1 0 26 36 24 24 0 0 1-26-36Z" />
        <path className="garden-stars" d="M76 45h.1m61 55h.1m45-60h.1m63 117h.1m28-75h.1m54-57h.1m68 100h.1m55-76h.1m62 44h.1m55-62h.1m24 138h.1m107-112h.1m39 75h.1m25-88h.1" />
        <path className="garden-cloud" d="M65 130q-15-17 13-21 7-21 30-10 23-10 33 8 28 1 19 23ZM370 83q-10-13 13-17 9-17 30-8 22-4 28 10 19 4 15 15ZM517 184q-12-17 12-20 8-18 29-11 20-7 32 9 23 3 19 22Z" />
      </svg>
  )
}

function GardenLandscape() {
  return (
    <div className="garden-landscape" aria-hidden="true">
      <svg className="garden-hedge" viewBox="0 0 800 100" preserveAspectRatio="none">
        <path d="M0 100V58q20-26 50-8 22-38 58-19 38-42 71 3 35-12 63 22 38-14 66 14 32-19 66-3 29-19 62 1 32-32 73-16 26-35 61-19 39-41 74 1 38-17 63 14 41-15 67 21 15-12 26-11v42Z" />
        <path className="garden-grass" d="M121 98l-5-7m5 7 3-10m77 10 6-7m100 7-4-9m4 9 6-6m173 6 5-7m119 7-5-8m5 8 7-6m68 6 5-10" />
      </svg>
      <div className="garden-ground">
        <svg className="garden-plants" viewBox="0 0 800 88" preserveAspectRatio="none">
          <path className="garden-grass" d="M28 34l-6-10m6 10 5-13m35 42 5-9m91-25 2-11m-2 11-7-7m121 36 7-11m-7 11-5-7m104-19 6-12m96 40-6-9m6 9 5-12m71-30 6-10m116 37-6-9m6 9 5-13m72-16 7-9" />
          <path className="garden-stems" d="M105 46V19m0 20-10-8m10 5 10-9m99 44V48m0 17 10-8m124-14V21m0 16-10-8m252 35V35m0 22-10-8m10 4 10-9m132-3V19m0 16-10-8" />
          <path className="garden-flowers" d="M105 18h.1m109 29h.1m134-27h.1m242 14h.1m142-16h.1" vectorEffect="non-scaling-stroke" />
        </svg>
      </div>
      <div className="garden-gate" />
      <svg className="garden-fountain" viewBox="0 0 180 130">
        <path className="garden-fountain-spray" d="M90 76V20M89 36Q64 10 46 57M91 36q25-26 43 21M89 40Q47 20 32 94m59-54q42-20 57 54" />
        <path className="garden-fountain-stone" d="M45 60h90q-5 21-45 21T45 60Z" />
        <ellipse className="garden-fountain-water" cx="90" cy="60" rx="44" ry="7" />
        <path className="garden-fountain-stone" d="M48 82h84v8H48zM66 90h48l-8 22H74zM8 112h164v18H8z" />
        <path className="garden-fountain-ripple" d="M56 62q34 8 68 0m-87 55h106" />
      </svg>
      <div className="garden-forest">
        {[[5, 65], [19, 85], [34, 72], [49, 99], [64, 77], [79, 94], [95, 78],
          [0, 49], [13, 61], [27, 55], [42, 69], [55, 55], [70, 65], [85, 52], [100, 63]].map(([left, height], index) => (
          <svg key={left} className={index < 7 ? 'garden-tree garden-tree-distant' : 'garden-tree'}
            style={{ left: `${left}%`, height: `${height}%` }} viewBox="0 0 80 114" preserveAspectRatio="xMidYMax meet">
            <path className="garden-tree-trunk" d="M35 113l2-42h6l3 42Z" />
            <path d="M40 1 61 39H52L70 63H59L79 91Q40 108 1 91l20-28H10l18-24H19Z" />
          </svg>
        ))}
      </div>
    </div>
  )
}

function GardenAnimal({ state, motion, now, happy, treat, inspected, renderAnimal, fountainRise }: {
  state: GardenPet
  motion: GardenActivity
  now: number
  happy: boolean
  treat?: GardenTreated
  inspected: boolean
  renderAnimal: RenderAnimal
  fountainRise: number
}) {
  const { id, action, x, facing, stride } = motion
  const growth = getGardenGrowth(state, now)
  const gender = getGardenGender(state)
  const genderSymbol = gender === 'female' ? '♀' : '♂'
  const phase = action === 'walk' || action === 'run' ? Math.floor(stride * 4) / 4 : 0
  const pose = action === 'sit' || action === 'sleep' ? action : undefined
  const sprite = useMemo(() => renderAnimal(state.animalId, phase, pose, state.paletteId),
    [renderAnimal, state.animalId, state.paletteId, phase, pose])
  const name = GARDEN_ANIMALS.find(animal => animal.id === state.animalId)?.name

  return (
    <div className="garden-walker" data-action={action} style={{
      '--animal-size': `${growth.width}px`,
      '--position': x,
      '--facing': facing,
      '--jump': getGardenJump(motion),
      '--fountain-rise': `${fountainRise}px`,
      '--label-anchor': Math.max(0.5, (x - 0.65) / 0.35),
    } as CSSProperties}>
      <div className="garden-animal" data-pet-id={id} data-stage={growth.stage.toLowerCase()} data-happy={happy} data-treated={Boolean(treat)} role="button"
        tabIndex={0} data-name-target={id} data-inspected={inspected}
        aria-pressed={inspected}
        aria-label={`${state.name ? `${state.name}, ` : ''}${gender}, ${growth.stage} ${name}${action === 'sleep' ? ', asleep' : ''}`}>
        {sprite}
        {action === 'eat' && <span className="garden-food-crumbs" aria-hidden="true" />}
      </div>
      {state.name && (
        <span className="garden-name">{state.name} <span className="garden-gender" aria-label={gender}>{genderSymbol}</span></span>
      )}
      {isGardenSpeaking(motion) && <span className="garden-speech">{getGardenNoise(state.animalId)}</span>}
      {action === 'sleep' && <span className="garden-sleep-mark" aria-hidden="true">Z<span>z</span></span>}
      {treat && <span key={treat.at} className="garden-treat-pop" aria-hidden="true"><TreatIcon item={treat.item} /></span>}
      {happy && (
        <div className="garden-hearts" aria-hidden="true">
          <Heart weight="fill" /><Heart weight="fill" /><Heart weight="fill" />
        </div>
      )}
    </div>
  )
}

function GardenResidents({ pets, entering, now, time, holding, happy, treated, inspected, feeding, onEat, renderAnimal }: {
  pets: readonly { id: string; pet: GardenPet }[]
  entering?: string
  now: number
  time: ReturnType<typeof getGardenTime>
  holding?: string
  happy?: string
  treated?: GardenTreated
  inspected?: string
  feeding: boolean
  onEat: (ids: readonly string[], field: GardenCare, at: number) => void
  renderAnimal: RenderAnimal
}) {
  const [motion, setMotion] = useState<GardenActivity[]>([])
  const previous = useRef<GardenActivity[]>([])
  const area = useRef<HTMLDivElement>(null)
  const foodLayer = useRef<HTMLDivElement>(null)
  const [food, setFood] = useState<GardenFood[]>([])
  const foodRef = useRef<GardenFood[]>([])
  const nextFoodId = useRef(0)
  const fountainRise = fountainRiseAt(area.current)

  function dropFood(event: MouseEvent<HTMLDivElement>) {
    if (!feeding || event.detail === 0 || !foodLayer.current ||
      (event.target instanceof Element && event.target.closest('[data-name-target]'))) return
    const { left, right, bottom, width } = foodLayer.current.getBoundingClientRect()
    if (!width || event.clientX < left || event.clientX > right || event.clientY >= bottom) return
    const height = (bottom - event.clientY) * foodLayer.current.clientWidth / width
    const bag = {
      id: nextFoodId.current++,
      x: (event.clientX - left) / width,
      height,
      droppedAt: Date.now(),
      fallMs: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : Math.min(800, 90 + Math.sqrt(height) * 25),
    }
    foodRef.current = [...foodRef.current, bag]
    setFood(foodRef.current)
  }

  useEffect(() => {
    const saved = new Map(previous.current.map(pet => [pet.id, pet]))
    const roster = new Map(pets.map(({ id, pet }) => [id, pet]))
    const sleeping = new Set(pets.filter(({ id, pet }) => id !== holding && id !== happy && isGardenBedtime(pet.animalId, time)).map(({ id }) => id))
    previous.current = pets.map(({ id }, index) => {
      const start = startGardenActivity(id, index, id === entering)
      return setGardenSleep(saved.get(id) ?? { ...start, x: start.x / GARDEN_WIDTH }, sleeping.has(id))
    })
    setMotion(previous.current)
    if (!pets.length) return

    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)')
    let last = performance.now()
    const timer = window.setInterval(() => {
      const current = performance.now()
      const dt = Math.min((current - last) / 1000, 0.1)
      last = current
      if (document.hidden) return
      const paused = new Set(sleeping)
      if (holding) paused.add(holding)
      if (happy) paused.add(happy)
      const focused = area.current?.querySelector<HTMLElement>('[data-pet-id]:focus-visible')?.dataset.petId
      if (focused) paused.add(focused)
      const halfWidths = new Map<string, number>()
      const width = foodRef.current.length ? foodLayer.current?.clientWidth : undefined
      if (width) {
        area.current?.querySelectorAll<HTMLElement>('[data-pet-id]').forEach(animal => {
          if (animal.dataset.petId) halfWidths.set(animal.dataset.petId, Math.min(0.49, animal.offsetWidth / (2 * width)))
        })
      }
      const at = Date.now()
      const fed = stepGardenFeeding(previous.current, foodRef.current, at, dt, paused, reduced.matches, halfWidths, id => {
        const pet = roster.get(id)
        return pet !== undefined && getGardenCare(pet, at).hunger < 100
      })
      if (fed.eaters.length) onEat(fed.eaters, 'lastFedAt', at)
      if (fed.food.length !== foodRef.current.length) {
        foodRef.current = fed.food
        setFood(fed.food)
      }
      previous.current = stepGardenActivity(fed.pets, dt, fed.busy, reduced.matches)
      setMotion(previous.current)
    }, 33)
    return () => window.clearInterval(timer)
  }, [pets, entering, time, holding, happy, onEat])

  return (
    <div ref={area} className="garden-residents" onClick={dropFood}>
      <div ref={foodLayer} className="garden-food-layer" aria-hidden="true">
        {food.map(bag => <img key={bag.id} src={foodBag} alt="" draggable={false} className="garden-food" style={{
          left: `${bag.x * 100}%`,
          '--drop-height': `${bag.height}px`,
          animationDuration: `${bag.fallMs}ms`,
        } as CSSProperties} />)}
      </div>
      {motion.map((activity, index) => {
        const resident = pets[index]
        if (resident?.id !== activity.id) return null
        return <GardenAnimal key={activity.id} state={resident.pet} motion={activity} now={now}
          happy={happy === activity.id} treat={treated?.id === activity.id ? treated : undefined}
          inspected={inspected === activity.id} renderAnimal={renderAnimal} fountainRise={fountainRise(activity.x)} />
      })}
    </div>
  )
}

interface RubGesture {
  pointer: number
  x: number
  y: number
  activeUntil: number
  bounds: DOMRect
  petId?: string
  eggId?: string
  restored?: boolean
}

export function Garden({ state, onChange, onClose, renderAnimal, progressData, recordEvent }: {
  progressData: GardenProgress
  recordEvent: GameAction
  state: GardenState | undefined
  onChange: (next: GardenChange) => void
  onClose: () => void
  renderAnimal: RenderAnimal
}) {
  const [eggs] = useState(() => drawGardenEggs(GARDEN_ANIMALS))
  const [tool, setTool] = useState<GardenTool>()
  const treat = isTreat(tool) ? tool : undefined
  const rubMode = tool === 'rub'
  const feedMode = tool === 'feed' && state?.kind === 'pet'
  const panning = !tool || treat !== undefined
  const [hint, setHint] = useState('')
  const [debug, setDebug] = useState(false)
  const [treated, setTreated] = useState<GardenTreated>()
  const scene = useRef<HTMLDivElement>(null)
  const [camera, setCamera] = useState({ left: 0, zoom: 1 })
  const [dragging, setDragging] = useState(false)
  const drag = useRef<{ pointer: number; x: number; left: number; moved: boolean } | null>(null)
  const ignoreClick = useRef(false)
  useEffect(() => {
    const viewport = scene.current
    if (!viewport) return
    const zoomAtPointer = (event: WheelEvent) => {
      if (event.ctrlKey || drag.current) return
      event.preventDefault()
      const { left, width, height } = viewport.getBoundingClientRect()
      const anchor = (event.clientX - left) / width
      const delta = event.deltaY * (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? height : 1)
      setCamera(current => {
        const zoom = Math.min(1.7, Math.max(GARDEN_MIN_ZOOM, current.zoom * Math.exp(-delta * 0.002)))
        return { zoom, left: clampGardenLeft(current.left + anchor * (1 / current.zoom - 1 / zoom), zoom) }
      })
    }
    viewport.addEventListener('wheel', zoomAtPointer, { passive: false })
    return () => viewport.removeEventListener('wheel', zoomAtPointer)
  }, [])
  useEffect(() => {
    const enable = (event: KeyboardEvent) => {
      if (event.key.toLowerCase() !== 'n' || event.repeat || event.isComposing || event.ctrlKey || event.metaKey || event.altKey) return
      const { target } = event
      if (target instanceof HTMLElement && (target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName))) return
      setDebug(true)
    }
    window.addEventListener('keydown', enable)
    return () => window.removeEventListener('keydown', enable)
  }, [])
  const [hatchProgress, setHatchProgress] = useState(0)
  const [warm, setWarm] = useState(false)
  const [now, setNow] = useState(Date.now)
  const [happyPet, setHappyPet] = useState<string>()
  const [holdingPet, setHoldingPet] = useState<string>()
  const [admittedPet, setAdmittedPet] = useState<string>()
  const [adoptionNotice, setAdoptionNotice] = useState('')
  const [petName, setPetName] = useState('')
  const [nameError, setNameError] = useState<string>()
  const [inspectedPet, setInspectedPet] = useState<string>()
  const [laidEgg, setLaidEgg] = useState<string>()
  const gesture = useRef<RubGesture | null>(null)
  const lastActive = useRef<{ petId: string; at: number } | null>(null)
  const total = useRef(0)
  const done = useRef(false)
  const latestChange = useRef(onChange)
  const latestState = useRef(state)
  const backButton = useRef<HTMLButtonElement>(null)
  const competeButton = useRef<HTMLButtonElement>(null)
  const [watching, setWatching] = useState<Competition>()
  const rubButton = useRef<HTMLButtonElement>(null)
  const nameInput = useRef<HTMLInputElement>(null)
  useEffect(() => { latestChange.current = onChange }, [onChange])
  useEffect(() => { latestState.current = state }, [state])
  const recordCare = useCallback((ids: readonly string[], field: GardenCare, at: number) => {
    latestChange.current(previous => careForGardenPets(previous, ids, field, at))
    setNow(at)
  }, [])
  useEffect(() => { (nameInput.current ?? backButton.current)?.focus({ preventScroll: true }) }, [])
  const kind = state?.kind
  const animalId = state?.animalId
  const name = GARDEN_ANIMALS.find(animal => animal.id === animalId)?.name
  const visitor = useMemo(() => state?.kind === 'pet' ? getGardenVisitor(state, now) : undefined, [state, now])
  const visitorName = GARDEN_ANIMALS.find(animal => animal.id === visitor?.animalId)?.name
  const pets = useMemo(() => state?.kind === 'pet' ? getGardenResidents(state) : [], [state])
  const unnamed = pets.find(({ pet }) => !pet.name)
  const unnamedSpecies = GARDEN_ANIMALS.find(animal => animal.id === unnamed?.pet.animalId)?.name
  const broods = state?.kind === 'pet' ? state.broods : undefined
  const incubating = useMemo(() => (broods ?? []).filter(egg => !egg.child), [broods])
  const selectedEgg = incubating.find(egg => egg.id === inspectedPet)
  const happyAnimal = pets.find(({ id }) => id === happyPet)?.pet
  const happyName = happyAnimal?.name ?? GARDEN_ANIMALS.find(animal => animal.id === happyAnimal?.animalId)?.name
  const selectedPet = tool ? undefined
    : inspectedPet === 'visitor' ? visitor : pets.find(({ id }) => id === inspectedPet)?.pet
  const time = getGardenTime(now)

  useEffect(() => {
    const expiries = Array.from(progressData.training.values()).flatMap(skill => Object.values(skill.boosts))
    const next = Math.min(...expiries.filter(expiry => expiry > now))
    if (!Number.isFinite(next)) return
    const timer = window.setTimeout(() => setNow(Date.now()), Math.max(0, next - Date.now()))
    return () => window.clearTimeout(timer)
  }, [progressData, now])

  useEffect(() => {
    if (treat && !progressData.stock[treat]) setTool(undefined)
  }, [treat, progressData.stock])

  useEffect(() => {
    if (!hint) return
    const timer = window.setTimeout(() => setHint(''), 4500)
    return () => window.clearTimeout(timer)
  }, [hint])

  useEffect(() => {
    if (!treated) return
    const timer = window.setTimeout(() => setTreated(undefined), 1500)
    return () => window.clearTimeout(timer)
  }, [treated])

  useEffect(() => {
    if (kind !== 'pet') return
    const timer = window.setInterval(() => {
      const garden = latestState.current
      if (document.hidden || garden?.kind !== 'pet') return
      const egg = tryGardenBreeding(garden, Date.now())
      if (!egg) return
      latestChange.current(previous => layGardenEgg(previous, egg))
      setNow(egg.laidAt)
      setLaidEgg(egg.id)
    }, BREED_INTERVAL_MS)
    return () => window.clearInterval(timer)
  }, [kind])

  useEffect(() => {
    if (!incubating.length) return
    const hatchAt = Math.min(...incubating.map(getGardenEggHatchTime))
    const timer = window.setTimeout(() => {
      const at = Date.now()
      latestChange.current(previous => hatchGardenBroods(previous, at))
      setNow(at)
    }, Math.max(0, hatchAt - Date.now()))
    return () => window.clearTimeout(timer)
  }, [incubating])

  useEffect(() => {
    if (!laidEgg) return
    const timer = window.setTimeout(() => setLaidEgg(undefined), 1800)
    return () => window.clearTimeout(timer)
  }, [laidEgg])

  useEffect(() => {
    const refresh = () => setNow(Date.now())
    let timer: number
    const schedule = () => {
      timer = window.setTimeout(() => {
        refresh()
        schedule()
      }, 30_000 - Date.now() % 30_000)
    }
    schedule()
    window.addEventListener('focus', refresh)
    document.addEventListener('visibilitychange', refresh)
    return () => {
      window.clearTimeout(timer)
      window.removeEventListener('focus', refresh)
      document.removeEventListener('visibilitychange', refresh)
    }
  }, [])

  useEffect(() => {
    if (!rubMode || animalId === undefined) return
    let frame = 0
    let previous = performance.now()
    const tick = (now: number) => {
      const activeUntil = gesture.current?.activeUntil ?? 0
      const active = activeUntil > previous && now - previous < RUB_GRACE_MS * 2
      if (kind === 'egg' && active && !done.current) {
        total.current = getRubProgress(total.current, previous, now, activeUntil)
        setHatchProgress(total.current)
        if (total.current >= HATCH_TIME_MS) {
          done.current = true
          latestChange.current(hatchGardenPet(animalId, Date.now(), Math.random() < 0.5 ? 'female' : 'male'))
        }
      }
      setWarm(kind === 'egg' && active)
      const petId = gesture.current?.petId
      if (active && petId) lastActive.current = { petId, at: now }
      const reaction = lastActive.current
      setHappyPet(reaction && now < reaction.at + 850 ? reaction.petId : undefined)
      previous = now
      if (!done.current) frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [rubMode, kind, animalId])

  function startRub(event: PointerEvent<HTMLElement>, target: Element = event.currentTarget, petId?: string, eggId?: string) {
    if (!rubMode || event.button !== 0 || !event.isPrimary || gesture.current) return
    event.currentTarget.setPointerCapture(event.pointerId)
    gesture.current = { pointer: event.pointerId, x: event.clientX, y: event.clientY, activeUntil: 0, bounds: target.getBoundingClientRect(), petId, eggId }
    setHoldingPet(petId)
    if (eggId) setInspectedPet(eggId)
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
    if (current.petId && !current.restored) {
      recordCare([current.petId], 'lastRubbedAt', Date.now())
      current.restored = true
    }
    const eggId = current.eggId
    if (eggId && !current.restored) {
      const at = Date.now()
      latestChange.current(previous => rubGardenEgg(previous, eggId, at))
      setNow(at)
      current.restored = true
    }
    gesture.current = { ...current, x: event.clientX, y: event.clientY, activeUntil: performance.now() + RUB_GRACE_MS }
  }

  function endRub(event: PointerEvent<HTMLElement>) {
    if (gesture.current?.pointer !== event.pointerId) return
    gesture.current = null
    setHoldingPet(undefined)
  }

  function selectTool(next: GardenTool) {
    setTool(tool === next ? undefined : next)
    setHint('')
    if (!selectedEgg) setInspectedPet(undefined)
    gesture.current = null
    setHoldingPet(undefined)
    setWarm(false)
    setHappyPet(undefined)
    lastActive.current = null
  }

  function giveTreatTo(item: Treat, id: string) {
    const resident = pets.find(entry => entry.id === id)
    if (state?.kind !== 'pet' || !resident) return
    const who = resident.pet.name ?? GARDEN_ANIMALS.find(animal => animal.id === resident.pet.animalId)?.name
    const { name, stats } = SHOP[item]
    const at = Date.now()
    const given = giveTreat(progressData, petKey(state, id), item, at, crypto.randomUUID())
    if ('refused' in given) {
      setHint(given.refused === 'active' ? `${who} is still enjoying ${name}.` : `You’re out of ${name}.`)
      return
    }
    setNow(at)
    recordEvent(given.event)
    setTreated({ id, item, at })
    const last = progressData.stock[item] <= 1 ? ' That was your last one.' : ''
    setHint(`${who} enjoyed ${name}! +${TREAT_BONUS} ${stats.map(stat => STAT_LABELS[stat]).join(', ')} for ${TREAT_MS / 60_000} min.${last}`)
  }

  function admitVisitor() {
    if (state?.kind !== 'pet' || !visitor) return
    const admittedAt = Date.now()
    const next = adoptGardenVisitor(state, visitor.visitDay, admittedAt)
    setNow(admittedAt)
    if (!next) return
    setAdmittedPet(String(visitor.visitDay))
    setInspectedPet(undefined)
    onChange(next)
    setAdoptionNotice(`${visitor.name} joined your garden.`)
    rubButton.current?.focus({ preventScroll: true })
  }

  function nameHatchling(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (state?.kind !== 'pet' || !unnamed) return
    const error = validateGardenName(petName, pets.map(({ pet }) => pet))
    if (error) {
      setNameError(error)
      nameInput.current?.focus()
      return
    }
    const name = petName.trim()
    onChange(previous => {
      if (previous?.kind !== 'pet') return previous
      if (unnamed.id === 'starter') return { ...previous, name }
      return { ...previous, broods: previous.broods?.map(egg => egg.id === unnamed.id && egg.child
        ? { ...egg, child: { ...egg.child, name } } : egg) }
    })
    setPetName('')
    setNameError(undefined)
    rubButton.current?.focus({ preventScroll: true })
  }

  const rubHandlers = {
    onPointerDown: startRub, onPointerMove: moveRub, onPointerUp: endRub,
    onPointerCancel: endRub, onLostPointerCapture: endRub,
  }

  function inspectTarget(id: string | undefined) {
    const isEgg = incubating.some(egg => egg.id === id)
    if (treat && id && !isEgg) {
      if (id === 'visitor') setHint(`${visitor?.name ?? 'The visitor'} isn’t in your garden yet. Let them in to share a treat.`)
      else giveTreatTo(treat, id)
      return
    }
    if (!tool || isEgg) setInspectedPet(id)
  }

  function endDrag(event: PointerEvent<HTMLDivElement>) {
    if (drag.current?.pointer !== event.pointerId) return
    drag.current = null
    setDragging(false)
  }

  return (
    <main className="garden-page" aria-label="Garden">
        <header className="garden-header">
          <Button ref={backButton} type="button" variant="outline" className="garden-back" onClick={onClose}>
            <ArrowLeft weight="bold" /> Tallies
          </Button>
          <GardenMenu garden={state?.kind === 'pet' ? state : undefined} now={now} debug={debug}
            progress={progressData} recordEvent={event => { setNow(event.at); recordEvent(event) }} renderAnimal={renderAnimal}
            competeRef={competeButton} onWatch={setWatching}
            onOpen={() => { setTool(undefined); setHint(''); setInspectedPet(undefined); setNow(Date.now()) }} />
          {(unnamed || visitor) && <div className="garden-prompts">
            {unnamed && (
              <form className="garden-name-form" onSubmit={nameHatchling}>
                <label htmlFor="garden-pet-name">Name your {unnamedSpecies}</label>
                <Input ref={nameInput} id="garden-pet-name" value={petName} maxLength={MAX_GARDEN_NAME_LENGTH}
                  aria-invalid={Boolean(nameError)} aria-describedby={nameError ? 'garden-name-error' : undefined}
                  onChange={event => { setPetName(event.target.value); setNameError(undefined) }} />
                <Button type="submit" size="sm">Save name</Button>
                {nameError && <p id="garden-name-error" role="alert">{nameError}</p>}
              </form>
            )}
            {visitor && (
              <div className="garden-visitor-offer">
                <p>{visitor.name}, a wild {visitorName}, is at the left gate.</p>
                <Button type="button" size="sm" onClick={admitVisitor}>Let in {visitor.name}</Button>
              </div>
            )}
          </div>}
          {selectedEgg && <GardenEggStats egg={selectedEgg} now={now} onClose={() => setInspectedPet(undefined)} />}
          {selectedPet && state?.kind === 'pet' && <GardenStats pet={selectedPet} now={now} visitor={inspectedPet === 'visitor'} starterHatchedAt={state.hatchedAt}
            training={inspectedPet ? progressData.training.get(petKey(state, inspectedPet)) : undefined}
            onClose={() => setInspectedPet(undefined)} />}
        </header>

        <div ref={scene} className="garden-scene" data-time={time} data-rub={rubMode} data-feed={feedMode}
          data-dragging={dragging} tabIndex={0} role="region" aria-label="Garden landscape"
          onPointerDown={event => {
            if (!event.isPrimary || event.button !== 0) return
            ignoreClick.current = false
            if (panning) drag.current = { pointer: event.pointerId, x: event.clientX, left: camera.left, moved: false }
          }}
          onPointerMove={event => {
            const current = drag.current
            if (!current || current.pointer !== event.pointerId) return
            const distance = event.clientX - current.x
            if (!current.moved) {
              if (Math.abs(distance) < 6) return
              event.currentTarget.setPointerCapture(event.pointerId)
              current.moved = true
              ignoreClick.current = true
              setDragging(true)
            }
            const offset = distance / event.currentTarget.clientWidth
            setCamera(({ zoom }) => ({ zoom, left: clampGardenLeft(current.left - offset / zoom, zoom) }))
          }}
          onPointerLeave={event => { if (!drag.current?.moved) endDrag(event) }}
          onPointerUp={endDrag} onPointerCancel={endDrag}
          onLostPointerCapture={event => { if (event.target === event.currentTarget) endDrag(event) }}
          onFocus={event => {
            if (event.target === event.currentTarget || !event.target.matches(':focus-visible')) return
            const viewport = event.currentTarget.getBoundingClientRect()
            const target = event.target.getBoundingClientRect()
            const offset = target.left < viewport.left ? target.left - viewport.left
              : Math.max(0, target.right - viewport.right)
            if (offset) setCamera(({ zoom, left }) => ({
              zoom, left: clampGardenLeft(left + offset / (viewport.width * zoom), zoom),
            }))
          }}
          onClickCapture={event => {
            if (!ignoreClick.current || event.detail === 0) return
            event.preventDefault()
            event.stopPropagation()
          }}
          onClick={event => {
            const target = event.target instanceof Element ? event.target.closest<HTMLElement>('[data-name-target]') : null
            inspectTarget(target?.dataset.nameTarget)
          }}
          onKeyDown={event => {
            if (event.target === event.currentTarget && (event.key === 'ArrowLeft' || event.key === 'ArrowRight')) {
              if (!panning) return
              event.preventDefault()
              const direction = event.key === 'ArrowRight' ? 1 : -1
              setCamera(({ zoom, left }) => ({ zoom, left: clampGardenLeft(left + direction * 0.5 / zoom, zoom) }))
              return
            }
            if (event.key !== 'Enter' && event.key !== ' ') return
            if (!(event.target instanceof HTMLElement) || !event.target.dataset.nameTarget) return
            event.preventDefault()
            inspectTarget(event.target.dataset.nameTarget)
          }}>
          <GardenSky />
          <div className="garden-world" style={{
            width: `${GARDEN_WIDTH * 100}%`,
            transform: `translateX(${-camera.left * camera.zoom * 100 / GARDEN_WIDTH}%) scale(${camera.zoom})`,
            '--garden-zoom': camera.zoom,
          } as CSSProperties}>
          <GardenLandscape />
          <GardenAwards progress={progressData} />
          {visitor && (
            <div className="garden-visitor garden-animal"
              style={{ '--animal-size': `${getGardenGrowth(visitor, now).width}px` } as CSSProperties}
              data-stage="juvenile" role="button" tabIndex={0} data-name-target="visitor" data-inspected={inspectedPet === 'visitor'}
              aria-pressed={inspectedPet === 'visitor'}
              aria-label={`${visitor.name}, ${visitor.gender}, wild ${visitorName} outside the left gate`}>
              {renderAnimal(visitor.animalId, 0)}
              <span className="garden-name">{visitor.name} <span className="garden-gender" aria-label={visitor.gender}>
                {visitor.gender === 'female' ? '♀' : '♂'}
              </span></span>
            </div>
          )}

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
              <progress max={HATCH_TIME_MS} value={hatchProgress} aria-label="Egg hatching progress" />
            </div>
          )}

          {state?.kind === 'pet' && (
            <div className="garden-pet-area" {...rubHandlers}
              onPointerDown={event => {
                const animal = event.target instanceof Element && event.target.closest<HTMLElement>('[data-pet-id]')
                if (animal) startRub(event, animal, animal.dataset.petId)
              }}>
              <GardenResidents pets={pets} entering={admittedPet} now={now} time={time} holding={holdingPet} happy={happyPet}
                treated={treated} inspected={inspectedPet} feeding={feedMode} onEat={recordCare} renderAnimal={renderAnimal} />
              {incubating.map((egg, index) => (
                <div className="garden-nest" key={egg.id} style={{
                  '--nest-left': `${58 + (index % 5) * 7}cqw`, '--nest-rise': `${Math.floor(index / 5) * 2.5}rem`,
                } as CSSProperties}>
                  <button type="button" className="garden-rub-target" data-name-target={egg.id}
                    aria-label="Inspect egg" aria-pressed={inspectedPet === egg.id}
                    onPointerDown={event => {
                      if (rubMode) event.stopPropagation()
                      startRub(event, event.currentTarget, undefined, egg.id)
                    }}>
                    <GardenEgg id={egg.animalId} />
                  </button>
                  {laidEgg === egg.id && <span className="garden-hearts garden-breeding-hearts" aria-hidden="true">
                    <Heart weight="fill" /><Heart weight="fill" /><Heart weight="fill" />
                  </span>}
                </div>
              ))}
            </div>
          )}
          </div>
        </div>

        <footer className="garden-actions">
          <p className="garden-hint" role="status">{hint || (treat ? `Tap an animal to give it ${SHOP[treat].name}.` : '')}</p>
          <div className="garden-hotbar" role="group" aria-label="Garden actions">
            <button ref={rubButton} type="button" className="garden-slot" disabled={!state} aria-pressed={rubMode}
              onClick={() => selectTool('rub')}>
              <HandPalm weight="fill" aria-hidden="true" /> <span>Rub</span>
            </button>
            <button type="button" className="garden-slot" disabled={state?.kind !== 'pet'} aria-pressed={feedMode}
              onClick={() => selectTool('feed')}>
              <img src={foodBag} alt="" /> <span>Feed</span>
            </button>
            {TREATS.map(item => (
              <button key={item} type="button" className="garden-slot garden-treat-slot" aria-pressed={treat === item}
                disabled={state?.kind !== 'pet' || !progressData.stock[item]}
                aria-label={`${SHOP[item].name}, ${progressData.stock[item]} owned`} onClick={() => selectTool(item)}>
                <TreatIcon item={item} /> <span>{SHOP[item].short}</span>
                <span className="garden-slot-count" aria-hidden="true">{progressData.stock[item]}</span>
              </button>
            ))}
            {Array.from({ length: 2 }, (_, index) => <span key={index} className="garden-slot" aria-hidden="true" />)}
          </div>
          <span className="sr-only" role="status">{adoptionNotice}</span>
          <span className="sr-only" role="status">{laidEgg ? 'An egg was laid.' : ''}</span>
          <span className="sr-only" role="status">{happyName ? `${happyName} is happy!` : ''}</span>
        </footer>
        {watching && <CompetitionView key={watching.at} result={watching} renderAnimal={renderAnimal} returnFocus={competeButton}
          onDone={() => { setWatching(undefined); setNow(Date.now()) }} />}
    </main>
  )
}
