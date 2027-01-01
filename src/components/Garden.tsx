import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type FormEvent, type MouseEvent, type PointerEvent, type ReactNode } from 'react'
import { ArrowLeft, HandGrabbing, HandPalm, Heart, X } from '@phosphor-icons/react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { GARDEN_ANIMALS } from '@/lib/animals'
import { adoptGardenVisitor, BREED_INTERVAL_MS, careForGardenPets, drawGardenEggs, GARDEN_DAY_MS, getGardenCare, getGardenEggHatchTime, getGardenEggWarmth, getGardenGender, getGardenGrowth, getGardenPetStats, getGardenResidents, getGardenVisitor, GARDEN_WIDEST_VISITOR, getNextGardenEggTime, getRubProgress, hatchGardenBroods, hatchGardenPet, HATCH_TIME_MS, layGardenEgg, MAX_GARDEN_NAME_LENGTH, releaseGardenPet, rubGardenEgg, tryGardenBreeding, validateGardenName, type GardenBrood, type GardenCare, type GardenPet, type GardenState } from '@/lib/garden'
import { canGardenFly, courtGardenPets, getGardenFlight, getGardenJump, getGardenNoise, getGardenSkate, isGardenSpeaking, startGardenActivity, stepGardenActivity, unstackGardenPets, type GardenActivity } from '@/lib/garden-activity'
import { dropGardenPet, fallGardenPet, grabGardenPet, holdGardenPet, type GardenCarry } from '@/lib/garden-grab'
import { parkFor, riseAt, seatsFor, swimAt, SWIM_DEPTH, walkerCenter, walkerPosition, type GardenPark, type GardenSeat, type GardenTerrain } from '@/lib/garden-terrain'
import { HALF_PIPE, halfPipeAt } from '@/lib/garden-skate'
import { stepGardenFeeding, type GardenFood } from '@/lib/garden-feeding'
import { getGardenTime, isGardenBedtime, isGardenNocturnal, setGardenSleep } from '@/lib/garden-clock'
import { GARDEN_STAT_KEYS } from '@/lib/garden-stats'
import { HOLIDAYS, HOLIDAY_NAMES, holidayForDate, type Holiday } from '@/lib/garden-holiday'
import { WEATHERS, WEATHER_NAMES, weatherForDate, type Weather } from '@/lib/garden-weather'
import { clampGardenCamera, gardenFocus, zoomGardenCamera } from '@/lib/garden-camera'
import { getHistoryDateKey } from '@/lib/history'
import { abilities, findGardenMates, giveTreat, isTreat, petKey, SHOP, STAT_LABELS, TREATS, TREAT_BONUS, TREAT_MS, type Competition, type GameAction, type GardenProgress, type Training, type Treat } from '@/lib/garden-game'
import { CompetitionView } from './GardenCompetition'
import { GardenAwards, GardenMenu, TreatIcon } from './GardenGames'
import { HolidayBackdrop, HolidayScenery, HolidaySky, HolidayWeather, NewYearBall } from './GardenHoliday'
import { GardenWeather, SnowDefs, WeatherSky } from './GardenWeather'
import { ContestView } from './GardenContest'
import { ShopView } from './GardenShop'
import { boardColor, HalfPipeArt, HALF_PIPE_VIEWBOX, SkateBoard } from './GardenSkate'
import foodBag from './garden-food.svg'
import { GardenEgg } from './GardenEgg'
import './Garden.css'

export type GardenRestPose = 'sit' | 'sleep'
export type RenderAnimal = (animalId: number, phase: number, pose?: GardenRestPose, paletteId?: number) => ReactNode
const RUB_GRACE_MS = 180
type GardenTool = 'rub' | 'feed' | 'grab' | Treat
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

function GardenStats({ pet, now, visitor, starterHatchedAt, training, inLove, onlyAnimal, onRelease, onClose }: {
  training?: Training
  inLove: boolean
  onlyAnimal: boolean
  onRelease?: () => void
  pet: GardenPet & { visitDay?: number }; now: number; visitor: boolean; starterHatchedAt: number; onClose: () => void
}) {
  const [confirming, setConfirming] = useState(false)
  const releaseButton = useRef<HTMLButtonElement>(null)
  const cancelButton = useRef<HTMLButtonElement>(null)
  const asked = useRef(false)
  useEffect(() => {
    if (confirming) cancelButton.current?.focus()
    else if (asked.current) releaseButton.current?.focus()
    asked.current = confirming
  }, [confirming])
  const species = GARDEN_ANIMALS.find(animal => animal.id === pet.animalId)?.name
  const name = pet.name ?? species
  const days = Math.max(0, now - pet.hatchedAt) / GARDEN_DAY_MS
  const age = days >= 1 ? Math.floor(days) : Math.floor(days * 24)
  const ageUnit = days >= 1 ? 'day' : 'hour'
  const gender = getGardenGender(pet)
  const { happiness, hunger } = visitor ? { happiness: 100, hunger: 100 } : getGardenCare(pet, now)
  const stats = abilities(getGardenPetStats(pet, starterHatchedAt), training, now)
  return (
    <aside className="garden-stats" aria-label="Animal stats">
      <div className="garden-stats-title">
        <h2>{name}</h2>
        <Button type="button" size="icon" variant="ghost" onClick={onClose} aria-label="Close animal stats"><X /></Button>
      </div>
      <dl>
        <div><dt>Type</dt><dd>{species}</dd></div>
        <div><dt>Sleep schedule</dt><dd>{isGardenNocturnal(pet.animalId) ? 'Nocturnal' : 'Diurnal'}</dd></div>
        <div><dt>Gender</dt><dd>{gender === 'female' ? '♀ Female' : '♂ Male'}</dd></div>
        <div><dt>Age</dt><dd>{age === 0 ? 'Under an hour' : `${age} ${ageUnit}${age === 1 ? '' : 's'}`}</dd></div>
        <div><dt>Stage</dt><dd>{getGardenGrowth(pet, now).stage}</dd></div>
        {inLove && <div><dt>Mood</dt><dd>♥ In love</dd></div>}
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
      {onRelease && (confirming
        ? <div className="garden-release" role="group" aria-labelledby="garden-release-question">
          <p id="garden-release-question">Release {name} back into the wild? This can't be undone.</p>
          <div className="garden-release-actions">
            <Button type="button" size="sm" variant="destructive" onClick={onRelease}>Release</Button>
            <Button ref={cancelButton} type="button" size="sm" variant="outline" onClick={() => setConfirming(false)}>Cancel</Button>
          </div>
        </div>
        : <div className="garden-release">
          <Button ref={releaseButton} type="button" size="sm" variant="outline" disabled={onlyAnimal}
            aria-describedby={onlyAnimal ? 'garden-release-note' : undefined} onClick={() => setConfirming(true)}>Release {name}</Button>
          {onlyAnimal && <p id="garden-release-note">{name} is your only animal, so they can't be released.</p>}
        </div>)}
    </aside>
  )
}

const GARDEN_WIDTH = 5.4 // In viewport widths.
// Animal speeds are shares of the walking track, tuned for a Garden 3.4 viewports wide.
const GARDEN_PACE = 3.4 / GARDEN_WIDTH
// A walker's width before it has been laid out.
const WALKER_GUESS = 60
// How far up an animal's box its back is, where a rider sits.
const GARDEN_BACK = 0.6

function gardenPetName(pet: GardenPet | undefined) {
  return pet?.name ?? GARDEN_ANIMALS.find(animal => animal.id === pet?.animalId)?.name ?? 'Your animal'
}

function clampGardenLeft(left: number, zoom: number) {
  return clampGardenCamera(left, zoom, GARDEN_WIDTH)
}

// Measures the walking track and the things animals can stand on or swim in, in the garden's unscaled pixels.
function measureGardenTerrain(residents: HTMLDivElement | null): GardenTerrain | undefined {
  const scene = residents?.closest<HTMLElement>('.garden-scene')
  const track = scene?.querySelector<HTMLElement>('.garden-track')
  if (!residents || !scene || !track || !residents.clientWidth) return
  const area = residents.getBoundingClientRect()
  const scale = area.width / residents.clientWidth
  if (!scale) return
  const box = (element: Element) => {
    const rect = element.getBoundingClientRect()
    return { left: (rect.left - area.left) / scale, right: (rect.right - area.left) / scale, top: (rect.top - area.top) / scale, width: rect.width / scale, height: rect.height / scale }
  }
  const line = box(track)
  if (line.width <= 0) return
  const fountain = scene.querySelector('.garden-fountain')
  const spring = fountain && box(fountain)
  return {
    edge: line.left,
    width: line.width,
    ground: line.top,
    fountain: spring ? { center: spring.left + spring.width / 2, width: spring.width } : undefined,
    // Each pond or lake says how much of its width is shallow bank on either side.
    waters: Array.from(scene.querySelectorAll<SVGElement>('[data-garden-water]'), element => {
      const water = box(element)
      return { left: water.left, right: water.right, bank: water.width * Number(element.dataset.gardenWater) }
    }),
    seats: Array.from(scene.querySelectorAll<SVGElement>('[data-garden-seat]'), element => {
      const bench = box(element)
      const inset = bench.width * Number(element.dataset.gardenSeatInset ?? 0)
      return { left: bench.left + inset, right: bench.right - inset, height: bench.height * Number(element.dataset.gardenSeat) }
    }),
    ramps: Array.from(scene.querySelectorAll<SVGElement>('[data-garden-ramp]'), element => {
      const { left, right } = box(element)
      return { left, right }
    }),
  }
}

// Where the next egg's nest sits along the walking track.
function nestPosition(residents: HTMLDivElement | null) {
  const terrain = measureGardenTerrain(residents)
  const spot = residents?.closest('.garden-scene')?.querySelector('.garden-nest-spot')
  if (!residents || !terrain || !spot) return 0.25
  const scale = residents.getBoundingClientRect().width / residents.clientWidth || 1
  return walkerPosition(terrain, (spot.getBoundingClientRect().left - residents.getBoundingClientRect().left) / scale + 24, WALKER_GUESS)
}

function toGardenPoint(residents: HTMLElement, clientX: number, clientY: number) {
  const rect = residents.getBoundingClientRect()
  const scale = rect.width / residents.clientWidth || 1
  return { x: (clientX - rect.left) / scale, y: (clientY - rect.top) / scale }
}

function GardenHeat() {
  return (
    <svg className="garden-heat" viewBox="0 0 64 36" aria-hidden="true">
      <path d="M16 32c-9-13 9-13 0-27m16 27c-9-13 9-13 0-27m16 27c-9-13 9-13 0-27" />
    </svg>
  )
}

const GARDEN_SUN_RAYS = Array.from({ length: 12 }, (_, index) => {
  const [x, y] = [Math.cos(index * Math.PI / 6), Math.sin(index * Math.PI / 6)]
  return `M${(652 + x * 33).toFixed(1)} ${(106 + y * 33).toFixed(1)}L${(652 + x * 45).toFixed(1)} ${(106 + y * 45).toFixed(1)}`
}).join('')

function GardenSky() {
  return (
      <svg className="garden-sky" viewBox="0 0 800 240" preserveAspectRatio="xMidYMin meet" aria-hidden="true">
        <path className="garden-sun-rays" d={GARDEN_SUN_RAYS} />
        <circle className="garden-sun" cx="652" cy="106" r="24" />
        <path className="garden-moon" d="M653 80a26 26 0 1 0 26 36 24 24 0 0 1-26-36Z" />
        <path className="garden-stars" d="M76 45h.1m61 55h.1m45-60h.1m63 117h.1m28-75h.1m54-57h.1m68 100h.1m55-76h.1m62 44h.1m55-62h.1m24 138h.1m107-112h.1m39 75h.1m25-88h.1" />
        <path className="garden-cloud" d="M65 130q-15-17 13-21 7-21 30-10 23-10 33 8 28 1 19 23ZM370 83q-10-13 13-17 9-17 30-8 22-4 28 10 19 4 15 15ZM517 184q-12-17 12-20 8-18 29-11 20-7 32 9 23 3 19 22Z" />
      </svg>
  )
}

const GARDEN_LAKE_BASIN = 'M6 0Q26 53 68 54H332Q374 53 394 0Z'
// Each forest tree's center and height, as percentages of the forest's width and height.
const GARDEN_FOREST_FAR = [[5, 65], [19, 85], [34, 72], [49, 99], [64, 77], [79, 94], [95, 78]] as const
const GARDEN_FOREST_NEAR = [[0, 49], [13, 61], [27, 55], [42, 69], [55, 55], [70, 65], [85, 52], [100, 63]] as const

function GardenLandscape({ holiday, snowy }: { holiday?: Holiday; snowy: boolean }) {
  return (
    <div className="garden-landscape" aria-hidden="true">
      {snowy && <SnowDefs />}
      {holiday && <HolidayBackdrop holiday={holiday} />}
      <svg className="garden-hedge" viewBox="0 0 800 100" preserveAspectRatio="none">
        <path d="M0 100V58q20-26 50-8 22-38 58-19 38-42 71 3 35-12 63 22 38-14 66 14 32-19 66-3 29-19 62 1 32-32 73-16 26-35 61-19 39-41 74 1 38-17 63 14 41-15 67 21 15-12 26-11v42Z" />
        <path className="garden-grass" d="M121 98l-5-7m5 7 3-10m77 10 6-7m100 7-4-9m4 9 6-6m173 6 5-7m119 7-5-8m5 8 7-6m68 6 5-10" />
      </svg>
      {holiday === 'newyear' && <NewYearBall />}
      <div className="garden-ground">
        {/* One strip per screen width, so the plants don't stretch across the whole garden. */}
        {Array.from({ length: Math.ceil(GARDEN_WIDTH) }, (_, index) => (
          <svg key={index} className="garden-plants" viewBox="0 0 800 88" preserveAspectRatio="none">
            <path className="garden-grass" d="M28 34l-6-10m6 10 5-13m35 42 5-9m91-25 2-11m-2 11-7-7m121 36 7-11m-7 11-5-7m104-19 6-12m96 40-6-9m6 9 5-12m71-30 6-10m116 37-6-9m6 9 5-13m72-16 7-9" />
            <path className="garden-stems" d="M105 46V19m0 20-10-8m10 5 10-9m99 44V48m0 17 10-8m124-14V21m0 16-10-8m252 35V35m0 22-10-8m10 4 10-9m132-3V19m0 16-10-8" />
            <path className="garden-flowers" d="M105 18h.1m109 29h.1m134-27h.1m242 14h.1m142-16h.1" vectorEffect="non-scaling-stroke" />
          </svg>
        ))}
      </div>
      <div className="garden-gate-arch">
        <span className="garden-arch-ring" />
        <svg className="garden-arch-ivy" viewBox="0 0 100 50" overflow="visible">
          <path className="garden-arch-vine" d="M11 50C9 28 22 9 43 6c17-3 37 6 44 22 4 9 3 17 3 22M11 50c-3 9 1 18-2 27M90 47c3 7 0 14 2 21" />
          {[[11, 40, -80], [12, 28, -60], [19, 17, -40], [29, 9, -20], [42, 5, 0], [55, 6, 15], [67, 10, 35],
            [78, 18, 55], [85, 29, 70], [89, 40, 85], [10, 60, -95], [9, 72, -80], [91, 58, 95]].map(([x, y, turn]) => (
            <path key={`${x}-${y}`} className="garden-arch-leaf" transform={`translate(${x} ${y}) rotate(${turn})`}
              d="M0 0c-4-1-6-4-5-7 2 0 4 1 5 3 1-2 3-3 5-3 1 3-1 6-5 7Z" />
          ))}
        </svg>
      </div>
      <div className="garden-gate" />
      <div className="garden-track" />
      <svg className="garden-pond" viewBox="0 0 200 50" preserveAspectRatio="none" data-garden-water="0.2">
        <path className="garden-pond-bank" d="M0 0Q6 50 100 50T200 0Z" />
        <path className="garden-pond-deep" d="M5 0Q12 44 100 45T195 0Z" />
        <path className="garden-pond-shine" d="M30 12h34m40 9h44M52 30h30" vectorEffect="non-scaling-stroke" />
        <path className="garden-lily" d="M38 1.5a9 2.4 0 1 0 18 0zM141 1.5a7 2 0 1 0 14 0z" />
      </svg>
      {(['pond-left', 'pond-right', 'lake', 'lake-right'] as const).map(place => { const side = place === 'pond-right' || place === 'lake-right'; return (
        <svg key={place} className={`garden-reeds garden-reeds-${place}`} viewBox="0 0 60 70" preserveAspectRatio="xMidYMax meet">
          <path className="garden-reed-stem" d={side ? 'M12 70Q14 40 10 18M24 70q1-30 6-44M38 70Q35 46 44 30M50 70q-2-20 6-34' : 'M10 70q2-22-4-36M22 70Q25 44 18 28M36 70q-1-30 4-48M48 70Q46 42 52 20'} />
          {(side ? [[10, 18], [30, 26]] : [[18, 28], [40, 22]]).map(([x, y]) =>
            <rect key={x} className="garden-reed-head" x={x - 3} y={y - 4} width="6" height="15" rx="3" />)}
        </svg>
      )})}
      <svg className="garden-park-bench" viewBox="0 0 160 80" data-garden-seat="0.475" data-garden-seat-inset="0.03">
        <path className="garden-park-bench-wood" d="M22 42V4m116 38V4" strokeWidth="7" />
        <path className="garden-park-bench-wood" d="M12 6h136v9H12zM12 19h136v9H12zM4 42h152v10H4z" strokeWidth="2.5" />
        <path className="garden-park-bench-grain" d="M16 10h128M16 23h128M8 46h144" />
        <path className="garden-park-bench-stone" d="M16 52h26l3 28H13zM118 52h26l3 28h-32z" />
      </svg>
      <svg className="garden-fountain" viewBox="0 0 180 130">
        <path className="garden-fountain-spray" d="M90 76V20M89 36Q64 10 46 57M91 36q25-26 43 21M89 40Q47 20 32 94m59-54q42-20 57 54" />
        <path className="garden-fountain-stone" d="M45 60h90q-5 21-45 21T45 60Z" />
        <ellipse className="garden-fountain-water" cx="90" cy="60" rx="44" ry="7" />
        <path className="garden-fountain-stone" d="M48 82h84v8H48zM66 90h48l-8 22H74zM8 112h164v18H8z" />
        <path className="garden-fountain-ripple" d="M56 62q34 8 68 0m-87 55h106" />
      </svg>
      <svg className="garden-lake" viewBox="0 0 400 60" preserveAspectRatio="none" data-garden-water="0.1">
        <defs>
          <linearGradient id="garden-lake-depth" x1="0" y1="0" x2="0" y2="1">
            <stop className="garden-lake-shallows" offset="0" />
            <stop className="garden-lake-depths" offset="1" />
          </linearGradient>
        </defs>
        <path className="garden-lake-bed" d="M0 0Q22 60 64 60H336Q378 60 400 0Z" />
        <path className="garden-lake-fill" d={GARDEN_LAKE_BASIN} />
        <path className="garden-lake-stones" d="M118 55a8 3.5 0 0 1 16 0zM248 55a11 5 0 0 1 22 0zm24 0a5 2.5 0 0 1 10 0zM352 55a7 3 0 0 1 14 0z" />
        <path className="garden-pond-shine" d="M80 9h46m70 15h60M290 7h54M150 33h40m130-3h44" vectorEffect="non-scaling-stroke" />
        <path className="garden-lily" d="M96 1.5a8 2.4 0 1 0 16 0zM232 1.5a6 2 0 1 0 12 0zM338 1.5a8 2.4 0 1 0 16 0z" />
      </svg>
      {/* The skate park, past the lake at the far end of the Garden. */}
      <div className="garden-skate-pad" />
      <svg className="garden-skate-sign" viewBox="0 0 120 126">
        <path className="garden-skate-post" d="M24 126V50M96 126V50" />
        <rect className="garden-skate-board" x="4" y="4" width="112" height="60" rx="9" />
        <text x="60" y="31">SKATE</text>
        <text x="60" y="55">PARK</text>
        <path className="garden-skate-icon" d="M30 78q2 5 8 5h44q6 0 8-5" />
        <circle className="garden-skate-wheel" cx="44" cy="90" r="5" />
        <circle className="garden-skate-wheel" cx="76" cy="90" r="5" />
      </svg>
      <svg className="garden-half-pipe" viewBox={HALF_PIPE_VIEWBOX} data-garden-ramp="">
        <HalfPipeArt id="garden-pipe" />
        <g className="garden-skate-lean">
          <rect x="-15" y="34" width="8" height="56" rx="4" transform="rotate(-9 -11 90)" fill="#3f72e0" />
          <rect x="-27" y="40" width="8" height="50" rx="4" transform="rotate(-12 -23 90)" fill="#ffd23f" />
        </g>
      </svg>
      <div className="garden-forest">
        {[...GARDEN_FOREST_FAR, ...GARDEN_FOREST_NEAR].map(([left, height], index) => (
          <svg key={left} className={index < GARDEN_FOREST_FAR.length ? 'garden-tree garden-tree-distant' : 'garden-tree'}
            style={{ left: `${left}%`, height: `${height}%` }} viewBox="0 0 80 114" preserveAspectRatio="xMidYMax meet">
            <path className="garden-tree-trunk" d="M35 113l2-42h6l3 42Z" />
            <path d="M40 1 61 39H52L70 63H59L79 91Q40 108 1 91l20-28H10l18-24H19Z" />
          </svg>
        ))}
      </div>
      {holiday && <HolidayScenery holiday={holiday} trees={GARDEN_FOREST_NEAR} />}
    </div>
  )
}

function GardenAnimal({ state, motion, now, happy, treat, inspected, inLove, carried, renderAnimal, rise, swim: depth, tilt = 0, ridingOn, level = 0 }: {
  state: GardenPet
  motion: GardenActivity
  now: number
  happy: boolean
  treat?: GardenTreated
  inspected: boolean
  inLove: boolean
  carried?: GardenCarry
  renderAnimal: RenderAnimal
  rise: number
  swim: number
  // How far a skater leans to follow the half-pipe, in degrees.
  tilt?: number
  // The name of the animal this one is standing on, and how high up the stack it is.
  ridingOn?: string
  level?: number
}) {
  const { id, action, x, facing, stride } = motion
  const growth = getGardenGrowth(state, now)
  const gender = getGardenGender(state)
  const genderSymbol = gender === 'female' ? '♀' : '♂'
  // A carried animal's legs flop against the swing.
  const phase = carried ? Math.round(-carried.angle * facing * 6) / 4
    : action === 'walk' || action === 'run' || action === 'fly' ? Math.floor(stride * 4) / 4 : 0
  const pose = action === 'sleep' ? action : (action === 'sit' || action === 'ride') && !carried ? 'sit' : undefined
  const sprite = useMemo(() => renderAnimal(state.animalId, phase, pose, state.paletteId),
    [renderAnimal, state.animalId, state.paletteId, phase, pose])
  const name = GARDEN_ANIMALS.find(animal => animal.id === state.animalId)?.name
  const flop = carried ? Math.max(-16, Math.min(16, -carried.spin * 2.5)) : 0
  const flight = getGardenFlight(motion)
  // A flier over the pond only touches the water as it takes off or lands.
  const swim = depth * Math.max(0, 1 - flight / 0.12)
  const skate = carried ? undefined : getGardenSkate(motion)

  return (
    <div className="garden-walker" data-walker={id} data-action={action} data-carried={carried?.state} data-swimming={swim > 0 && !carried} style={{
      '--animal-size': `${growth.width}px`,
      '--position': x,
      '--facing': facing,
      '--jump': swim > 0 ? 0 : getGardenJump(motion),
      '--fly': flight,
      '--rise': `${rise}px`,
      // Tall perches like the tree house take a moment to climb; riders keep pace with the animal under them.
      '--climb': level ? '260ms' : `${180 + Math.max(0, rise - 60) * 4}ms`,
      ...(level && !carried && { zIndex: 2 + level }),
      ...(skate && { '--facing': skate.spin, '--tilt': `${tilt}deg`, '--climb': '0ms' }),
      // Sleepers float rather than sink.
      '--swim': action === 'sleep' ? swim * 0.3 : swim,
      '--label-anchor': Math.max(0.5, (x - 0.65) / 0.35),
      ...(carried && {
        left: `${carried.center.x - carried.width / 2}px`,
        top: `${carried.center.y - carried.height / 2}px`,
        rotate: `${carried.angle}rad`,
        transform: `skewX(${flop}deg)`,
      }),
    } as CSSProperties}>
      <div className="garden-animal" data-pet-id={id} data-stage={growth.stage.toLowerCase()} data-happy={happy} data-treated={Boolean(treat)} role="button"
        tabIndex={0} data-name-target={id} data-inspected={inspected}
        aria-pressed={inspected}
        aria-label={`${state.name ? `${state.name}, ` : ''}${gender}, ${growth.stage} ${name}${action === 'sleep' ? ', asleep' : ''}${ridingOn ? `, riding on ${ridingOn}` : ''}${inLove ? ', in love' : ''}`}>
        {sprite}
        {action === 'eat' && <span className="garden-food-crumbs" aria-hidden="true" />}
      </div>
      {skate && <SkateBoard className="garden-board" color={boardColor(id)} style={{ scale: `1 ${skate.flip}` }} />}
      {state.name && (
        <span className="garden-name">{state.name} <span className="garden-gender" aria-label={gender}>{genderSymbol}</span></span>
      )}
      {isGardenSpeaking(motion) && <span className="garden-speech">{getGardenNoise(state.animalId)}</span>}
      {action === 'sleep' && <span className="garden-sleep-mark" aria-hidden="true">Z<span>z</span></span>}
      {swim > 0.3 && !carried && <span className="garden-ripple" aria-hidden="true" />}
      {inLove && !happy && <span className="garden-love" aria-hidden="true"><Heart weight="fill" /></span>}
      {treat && <span key={treat.at} className="garden-treat-pop" aria-hidden="true"><TreatIcon item={treat.item} /></span>}
      {happy && (
        <div className="garden-hearts" aria-hidden="true">
          <Heart weight="fill" /><Heart weight="fill" /><Heart weight="fill" />
        </div>
      )}
    </div>
  )
}

function GardenResidents({ pets, skills, entering, now, time, holding, happy, celebrating, treated, inspected, feeding, grabbing, lovers, courting, onCourted, onEat, renderAnimal }: {
  pets: readonly { id: string; pet: GardenPet }[]
  // Each animal's skateboarding skill.
  skills: ReadonlyMap<string, number>
  entering?: string
  now: number
  time: ReturnType<typeof getGardenTime>
  holding?: string
  happy?: string
  celebrating: readonly string[]
  treated?: GardenTreated
  inspected?: string
  feeding: boolean
  grabbing: boolean
  lovers: ReadonlySet<string>
  courting?: readonly [string, string]
  onCourted: () => void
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
  const walkerWidths = useRef(new Map<string, number>())
  const terrainCache = useRef<{ at: number; terrain?: GardenTerrain }>({ at: -Infinity })
  // The ground only changes when the garden is resized, so it is re-measured occasionally rather than every frame.
  const measure = useCallback(() => {
    const at = performance.now()
    if (at - terrainCache.current.at < 500) return terrainCache.current.terrain
    const terrain = measureGardenTerrain(area.current)
    area.current?.querySelectorAll<HTMLElement>('[data-walker]').forEach(walker => {
      if (walker.dataset.walker) walkerWidths.current.set(walker.dataset.walker, walker.offsetWidth)
    })
    terrainCache.current = { at: terrain ? at : -Infinity, terrain }
    return terrain
  }, [])
  const terrain = measure()
  const [carried, setCarried] = useState<ReadonlyMap<string, GardenCarry>>(new Map())
  const carries = useRef(new Map<string, GardenCarry>())
  const grip = useRef<{ pointer: number; x: number; y: number } | null>(null)
  const [physics, setPhysics] = useState(0)
  const courtship = useRef({ courting, onCourted, celebrating })
  useEffect(() => { courtship.current = { courting, onCourted, celebrating } }, [courting, onCourted, celebrating])

  const byId = new Map(motion.map(activity => [activity.id, activity]))
  // Where each animal stands: on the ground, or on the back of the animal under it, centred over it.
  function footing(activity: GardenActivity, level = 0): { x: number; rise: number; swim: number; level: number; tilt: number } {
    const width = walkerWidths.current.get(activity.id) ?? WALKER_GUESS
    const below = activity.action === 'ride' && activity.carrier !== undefined && level < 3 ? byId.get(activity.carrier) : undefined
    if (below) {
      const under = footing(below, level + 1)
      const belowWidth = walkerWidths.current.get(below.id) ?? WALKER_GUESS
      const x = terrain ? walkerPosition(terrain, walkerCenter(terrain, under.x, belowWidth), width) : under.x
      return { x, rise: under.rise + belowWidth * 0.8 * (GARDEN_BACK - under.swim * SWIM_DEPTH), swim: 0, level: under.level + 1, tilt: 0 }
    }
    if (!terrain) return { x: activity.x, rise: 0, swim: 0, level: 0, tilt: 0 }
    const center = walkerCenter(terrain, activity.x, width)
    const skate = getGardenSkate(activity)
    const ramp = skate && terrain.ramps?.[0]
    if (skate && ramp) {
      // Skaters follow the curve of the pipe, right up to the lips, and fly above them.
      const span = ramp.right - ramp.left
      const share = Math.max(HALF_PIPE.deck + 1e-4, Math.min(1 - HALF_PIPE.deck - 1e-4, (center - ramp.left) / span))
      const { height, angle } = halfPipeAt(share)
      return { x: activity.x, rise: (height + skate.lift) * span, swim: 0, level: 0, tilt: Math.round(-angle * 1800 / Math.PI) / 10 }
    }
    return { x: activity.x, rise: riseAt(terrain, center), swim: swimAt(terrain, center), level: 0, tilt: 0 }
  }
  const nameOf = (id?: string) => {
    const resident = pets.find(other => other.id === id)?.pet
    return resident && (resident.name || GARDEN_ANIMALS.find(animal => animal.id === resident.animalId)?.name)
  }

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
    previous.current = pets.map(({ id, pet }, index) => {
      const start = startGardenActivity(id, index, id === entering)
      const activity = setGardenSleep(saved.get(id) ?? { ...start, x: start.x / GARDEN_WIDTH }, sleeping.has(id))
      return { ...activity, flies: canGardenFly(pet.animalId), skill: skills.get(id) ?? 0 }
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
      const still = new Set(paused)
      for (const id of carries.current.keys()) {
        paused.add(id)
        still.add(id)
      }
      const { courting: pair, celebrating: cheering } = courtship.current
      for (const id of [...(pair ?? []), ...cheering]) paused.add(id)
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
      }, GARDEN_PACE)
      if (fed.eaters.length) onEat(fed.eaters, 'lastFedAt', at)
      if (fed.food.length !== foodRef.current.length) {
        foodRef.current = fed.food
        setFood(fed.food)
      }
      const ground = measure()
      const seats = new Map<string, GardenSeat[]>()
      if (ground?.seats.length) {
        for (const pet of fed.pets) seats.set(pet.id, seatsFor(ground, walkerWidths.current.get(pet.id) ?? WALKER_GUESS))
      }
      const parks = new Map<string, GardenPark>()
      for (const pet of ground?.ramps?.length ? fed.pets : []) {
        const park = parkFor(ground!, walkerWidths.current.get(pet.id) ?? WALKER_GUESS)
        if (park) parks.set(pet.id, park)
      }
      // Animals being carried or courting step out of any stack first.
      const leaving = new Set([...carries.current.keys(), ...(pair ?? [])])
      previous.current = stepGardenActivity(unstackGardenPets(fed.pets, leaving), dt, fed.busy, reduced.matches, Math.random, seats, GARDEN_PACE, parks)
      if (pair && !pair.some(id => still.has(id))) {
        const court = courtGardenPets(previous.current, pair, nestPosition(area.current), dt, reduced.matches, GARDEN_PACE)
        previous.current = court.pets
        if (court.met) courtship.current.onCourted()
      }
      setMotion(previous.current)
    }, 33)
    return () => window.clearInterval(timer)
  }, [pets, skills, entering, time, holding, happy, onEat, measure])

  useEffect(() => {
    if (!physics) return
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    let frame = 0
    let last = performance.now()
    const tick = (current: number) => {
      const dt = Math.min((current - last) / 1000, 1 / 30)
      last = current
      const residents = area.current
      const terrain = measure()
      if (!residents || !terrain) {
        frame = requestAnimationFrame(tick)
        return
      }
      const { edge, width, ground } = terrain
      for (const [id, carry] of carries.current) {
        if (carry.state === 'held') {
          const pointer = grip.current
          if (pointer) carries.current.set(id, holdGardenPet(carry, toGardenPoint(residents, pointer.x, pointer.y), dt, reduced))
          continue
        }
        const next = fallGardenPet(carry, dt, x => ground - riseAt(terrain, x) + swimAt(terrain, x) * SWIM_DEPTH * carry.height,
          { left: edge + carry.width / 2, right: edge + width - carry.width / 2 })
        if (next.state !== 'landed') {
          carries.current.set(id, next)
          continue
        }
        carries.current.delete(id)
        const x = walkerPosition(terrain, next.center.x, carry.width)
        previous.current = previous.current.map(pet => pet.id !== id ? pet : pet.action === 'sleep' ? { ...pet, x }
          : { ...pet, x, action: 'look', elapsed: 0, duration: 1.2, partner: undefined })
        setMotion(previous.current)
      }
      setCarried(new Map(carries.current))
      if (carries.current.size) frame = requestAnimationFrame(tick)
      else setPhysics(0)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [physics, measure])

  function pickUp(event: PointerEvent<HTMLDivElement>) {
    const residents = area.current
    if (!grabbing || !event.isPrimary || event.button !== 0 || grip.current || !residents) return
    const animal = event.target instanceof Element ? event.target.closest<HTMLElement>('[data-pet-id]') : null
    const walker = animal?.closest<HTMLElement>('.garden-walker')
    const id = animal?.dataset.petId
    if (!walker || !id) return
    event.stopPropagation()
    event.preventDefault()
    residents.setPointerCapture(event.pointerId)
    grip.current = { pointer: event.pointerId, x: event.clientX, y: event.clientY }
    const at = toGardenPoint(residents, event.clientX, event.clientY)
    const rect = walker.getBoundingClientRect()
    const corner = toGardenPoint(residents, rect.left, rect.top)
    // A falling animal is caught mid-tumble; otherwise its layout box is upright.
    const box = carries.current.get(id) ?? {
      center: { x: corner.x + walker.offsetWidth / 2, y: corner.y + walker.offsetHeight / 2 },
      width: walker.offsetWidth, height: walker.offsetHeight,
    }
    carries.current.set(id, grabGardenPet(id, event.pointerId, at, box))
    setCarried(new Map(carries.current))
    setPhysics(Date.now())
  }

  function moveGrip(event: PointerEvent<HTMLDivElement>) {
    if (grip.current?.pointer !== event.pointerId) return
    grip.current = { pointer: event.pointerId, x: event.clientX, y: event.clientY }
  }

  const release = useCallback((pointer?: number) => {
    if (!grip.current || (pointer !== undefined && grip.current.pointer !== pointer)) return
    grip.current = null
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    for (const [id, carry] of carries.current) {
      if (carry.state === 'held') carries.current.set(id, dropGardenPet(carry, reduced))
    }
    setCarried(new Map(carries.current))
  }, [])

  useEffect(() => {
    if (!grabbing) release()
  }, [grabbing, release])

  return (
    <div ref={area} className="garden-residents" onClick={dropFood}
      data-carrying={[...carried.values()].some(carry => carry.state === 'held')}
      onPointerDown={pickUp} onPointerMove={moveGrip}
      onPointerUp={event => release(event.pointerId)} onPointerCancel={event => release(event.pointerId)}
      onLostPointerCapture={event => release(event.pointerId)}>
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
        const { x, ...place } = footing(activity)
        return <GardenAnimal key={activity.id} state={resident.pet} motion={x === activity.x ? activity : { ...activity, x }} now={now}
          happy={happy === activity.id || celebrating.includes(activity.id)} treat={treated?.id === activity.id ? treated : undefined}
          inspected={inspected === activity.id} inLove={lovers.has(activity.id)} carried={carried.get(activity.id)}
          renderAnimal={renderAnimal} {...place} ridingOn={place.level ? nameOf(activity.carrier) : undefined} />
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
  const grabMode = tool === 'grab' && state?.kind === 'pet'
  const panning = !tool || treat !== undefined || grabMode
  const [hint, setHint] = useState('')
  const [debug, setDebug] = useState(false)
  const [debugVisitDay, setDebugVisitDay] = useState<number>()
  const [treated, setTreated] = useState<GardenTreated>()
  const scene = useRef<HTMLDivElement>(null)
  const [camera, setCamera] = useState({ left: 0, zoom: 1 })
  const [dragging, setDragging] = useState(false)
  const drag = useRef<{ pointer: number; x: number; left: number; moved: boolean } | null>(null)
  const ignoreClick = useRef(false)
  // Fingers on the landscape, and the zoom, spread, and spot between them when a pinch began.
  const touches = useRef(new Map<number, { x: number; y: number }>())
  const pinch = useRef<{ spread: number; zoom: number; focus: number } | null>(null)
  useEffect(() => {
    const viewport = scene.current
    if (!viewport) return
    const zoomAtPointer = (event: WheelEvent) => {
      if (event.ctrlKey || drag.current) return
      event.preventDefault()
      const { left, width, height } = viewport.getBoundingClientRect()
      const anchor = (event.clientX - left) / width
      const delta = event.deltaY * (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? height : 1)
      setCamera(current => zoomGardenCamera(gardenFocus(current, anchor), anchor, current.zoom * Math.exp(-delta * 0.002), GARDEN_WIDTH))
    }
    // Safari zooms the whole page on a pinch unless told not to; pinches here zoom the Garden instead.
    const keepPageZoom = (event: Event) => event.preventDefault()
    viewport.addEventListener('wheel', zoomAtPointer, { passive: false })
    viewport.addEventListener('gesturestart', keepPageZoom)
    return () => {
      viewport.removeEventListener('wheel', zoomAtPointer)
      viewport.removeEventListener('gesturestart', keepPageZoom)
    }
  }, [])
  useEffect(() => {
    const enable = (event: KeyboardEvent) => {
      if (event.key.toLowerCase() !== 'n' || event.repeat || event.isComposing || event.ctrlKey || event.metaKey || event.altKey) return
      const { target } = event
      if (target instanceof HTMLElement && (target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName))) return
      setDebug(true)
      // Each press brings the next earlier day's visitor to the gate, skipping days already let in.
      if (state?.kind !== 'pet') return
      setDebugVisitDay(previous => {
        let day = (previous ?? Math.floor(Date.now() / GARDEN_DAY_MS)) - 1
        while (state.adopted?.some(pet => pet.visitDay === day)) day--
        return day
      })
    }
    window.addEventListener('keydown', enable)
    return () => window.removeEventListener('keydown', enable)
  }, [state])
  const [hatchProgress, setHatchProgress] = useState(0)
  const [warm, setWarm] = useState(false)
  const [warmEgg, setWarmEgg] = useState<string>()
  const [now, setNow] = useState(Date.now)
  const [happyPet, setHappyPet] = useState<string>()
  const [holdingPet, setHoldingPet] = useState<string>()
  const [admittedPet, setAdmittedPet] = useState<string>()
  const [adoptionNotice, setAdoptionNotice] = useState('')
  const [petName, setPetName] = useState('')
  const [nameError, setNameError] = useState<string>()
  const [inspectedPet, setInspectedPet] = useState<string>()
  const [laidEgg, setLaidEgg] = useState<string>()
  const [courting, setCourting] = useState<[string, string]>()
  const [celebrating, setCelebrating] = useState<readonly string[]>([])
  const mated = useRef(false)
  const latestProgress = useRef(progressData)
  const latestRecord = useRef(recordEvent)
  const gesture = useRef<RubGesture | null>(null)
  const lastActive = useRef<{ petId: string; at: number } | null>(null)
  const total = useRef(0)
  const done = useRef(false)
  const latestChange = useRef(onChange)
  const latestState = useRef(state)
  const backButton = useRef<HTMLButtonElement>(null)
  const competeButton = useRef<HTMLButtonElement>(null)
  const [watching, setWatching] = useState<Competition>()
  const [shopping, setShopping] = useState(false)
  const [contesting, setContesting] = useState(false)
  const shopOpener = useRef<HTMLElement | null>(null)
  const rubButton = useRef<HTMLButtonElement>(null)
  const nameInput = useRef<HTMLInputElement>(null)
  useEffect(() => { latestChange.current = onChange }, [onChange])
  useEffect(() => { latestState.current = state }, [state])
  useEffect(() => { latestProgress.current = progressData }, [progressData])
  useEffect(() => { latestRecord.current = recordEvent }, [recordEvent])
  // The Garden re-renders many times a second, so the full-screen views get handlers that stay the same between renders.
  const recordGame = useCallback<GameAction>(event => { setNow(event.at); latestRecord.current(event) }, [])
  const closeShop = useCallback(() => setShopping(false), [])
  const closeContest = useCallback(() => setContesting(false), [])
  const enterContest = useCallback((entry: Competition) => {
    recordGame(entry)
    setContesting(false)
    setWatching(entry)
  }, [recordGame])
  const recordCare = useCallback((ids: readonly string[], field: GardenCare, at: number) => {
    latestChange.current(previous => careForGardenPets(previous, ids, field, at))
    setNow(at)
  }, [])
  useEffect(() => { (nameInput.current ?? backButton.current)?.focus({ preventScroll: true }) }, [])
  const kind = state?.kind
  const animalId = state?.animalId
  const name = GARDEN_ANIMALS.find(animal => animal.id === animalId)?.name
  const visitor = useMemo(() => state?.kind === 'pet' ? getGardenVisitor(state, now, debugVisitDay) : undefined, [state, now, debugVisitDay])
  const visitorName = GARDEN_ANIMALS.find(animal => animal.id === visitor?.animalId)?.name
  const pets = useMemo(() => state?.kind === 'pet' ? getGardenResidents(state) : [], [state])
  const skills = useMemo(() => new Map(state?.kind === 'pet'
    ? pets.map(({ id, pet }) => [id, getGardenPetStats(pet, state.hatchedAt).skateboarding.affinity]) : []), [state, pets])
  const unnamed = pets.find(({ pet }) => !pet.name)
  const unnamedSpecies = GARDEN_ANIMALS.find(animal => animal.id === unnamed?.pet.animalId)?.name
  const broods = state?.kind === 'pet' ? state.broods : undefined
  const incubating = useMemo(() => (broods ?? []).filter(egg => !egg.child), [broods])
  const selectedEgg = incubating.find(egg => egg.id === inspectedPet)
  const happyAnimal = pets.find(({ id }) => id === happyPet)?.pet
  const happyName = happyAnimal?.name ?? GARDEN_ANIMALS.find(animal => animal.id === happyAnimal?.animalId)?.name
  const lovers = useMemo(() => new Set(state?.kind === 'pet'
    ? pets.filter(({ id }) => progressData.love.has(petKey(state, id))).map(({ id }) => id) : []), [state, pets, progressData])
  const selectedPet = tool ? undefined
    : inspectedPet === 'visitor' ? visitor : pets.find(({ id }) => id === inspectedPet)?.pet
  const time = getGardenTime(now)
  const today = getHistoryDateKey(new Date(now))
  const [holidayPick, setHolidayPick] = useState<Holiday | 'none'>()
  const holiday = holidayPick === 'none' ? undefined : holidayPick ?? holidayForDate(today)
  const [weatherPick, setWeatherPick] = useState<Weather>()
  const weather = weatherPick ?? weatherForDate(today)
  const snowy = holiday === 'christmas' || weather === 'snowy'
  // Christmas snow gives way when the day's own weather brings rain or snow.
  const holidayDrift = holiday === 'christmas' && (weather === 'rainy' || weather === 'stormy' || weather === 'snowy') ? undefined : holiday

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

  const finishCourtship = useCallback(() => {
    if (mated.current) return
    mated.current = true
    setCourting(undefined)
    const garden = latestState.current
    if (garden?.kind !== 'pet') return
    const at = Date.now()
    const match = findGardenMates(garden, latestProgress.current, at, crypto.randomUUID())
    if (!match) return
    latestRecord.current(match.event)
    latestChange.current(previous => layGardenEgg(previous, match.egg))
    setNow(at)
    setLaidEgg(match.egg.id)
    setCelebrating([match.mother, match.father])
    const [mother, father] = [match.mother, match.father].map(id =>
      gardenPetName(getGardenResidents(garden).find(entry => entry.id === id)?.pet))
    setHint(`${mother} and ${father} laid an egg!`)
  }, [])

  // Lovers run to the nest together before the egg appears.
  useEffect(() => {
    if (courting || state?.kind !== 'pet' || document.hidden) return
    const match = findGardenMates(state, progressData, now, 'courting', () => 0.5)
    if (!match) return
    mated.current = false
    setCourting([match.mother, match.father])
  }, [courting, state, progressData, now])

  useEffect(() => {
    if (!courting) return
    const timer = window.setTimeout(finishCourtship, 12_000)
    return () => window.clearTimeout(timer)
  }, [courting, finishCourtship])

  useEffect(() => {
    if (!celebrating.length) return
    const timer = window.setTimeout(() => setCelebrating([]), 1800)
    return () => window.clearTimeout(timer)
  }, [celebrating])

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
      setWarmEgg(active ? gesture.current?.eggId : undefined)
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
    setWarmEgg(undefined)
    setHappyPet(undefined)
    lastActive.current = null
  }

  function giveTreatTo(item: Treat, id: string) {
    const resident = pets.find(entry => entry.id === id)
    if (state?.kind !== 'pet' || !resident) return
    const who = gardenPetName(resident.pet)
    const { name, stats } = SHOP[item]
    const at = Date.now()
    const given = giveTreat(progressData, petKey(state, id), item, at, crypto.randomUUID())
    if ('refused' in given) {
      setHint(given.refused === 'none' ? `You’re out of ${name}.`
        : item === 'love' ? `${who} is already in love.` : `${who} is still enjoying ${name}.`)
      return
    }
    setNow(at)
    recordEvent(given.event)
    setTreated({ id, item, at })
    const last = progressData.stock[item] <= 1 ? ' That was your last one.' : ''
    if (item !== 'love') {
      setHint(`${who} enjoyed ${name}! +${TREAT_BONUS} ${stats.map(stat => STAT_LABELS[stat]).join(', ')} for ${TREAT_MS / 60_000} min.${last}`)
      return
    }
    const gender = getGardenGender(resident.pet)
    const partner = pets.find(entry => lovers.has(entry.id) && getGardenGender(entry.pet) !== gender)
    const wait = Math.ceil((getNextGardenEggTime(state) - at) / 3_600_000)
    setHint(!partner ? `${who} is in love! Give a ${name} to a ${gender === 'female' ? 'male' : 'female'} too.${last}`
      : wait > 0 ? `${who} and ${gardenPetName(partner.pet)} are in love! They’ll lay an egg when the nest is free in about ${wait} hour${wait === 1 ? '' : 's'}.`
        : `${who} and ${gardenPetName(partner.pet)} are in love!`)
  }

  function releasePet(id: string) {
    const pet = pets.find(entry => entry.id === id)?.pet
    if (state?.kind !== 'pet' || !pet || pets.length < 2) return
    const releasedAt = Date.now()
    setInspectedPet(undefined)
    onChange(previous => releaseGardenPet(previous, id, releasedAt))
    setHint(`${gardenPetName(pet)} was released back into the wild.`)
    rubButton.current?.focus({ preventScroll: true })
  }

  function admitVisitor() {
    if (state?.kind !== 'pet' || !visitor) return
    const admittedAt = Date.now()
    const next = adoptGardenVisitor(state, visitor.visitDay, admittedAt, debugVisitDay)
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

  function pinchSpan(viewport: HTMLElement) {
    const [a, b] = touches.current.values()
    const { left, width } = viewport.getBoundingClientRect()
    return { anchor: ((a.x + b.x) / 2 - left) / width, spread: Math.max(1, Math.hypot(a.x - b.x, a.y - b.y)) }
  }

  // A second finger turns any drag, rub, or grab into a pinch that zooms around the spot between the fingers.
  function touchDown(event: PointerEvent<HTMLDivElement>) {
    if (event.pointerType !== 'touch') return
    if (event.isPrimary) {
      touches.current.clear()
      pinch.current = null
    }
    touches.current.set(event.pointerId, { x: event.clientX, y: event.clientY })
    if (pinch.current) event.stopPropagation()
    if (pinch.current || touches.current.size < 2) return
    event.stopPropagation()
    const viewport = event.currentTarget
    for (const id of touches.current.keys()) {
      // Taking both fingers ends whatever the first one was doing.
      try { viewport.setPointerCapture(id) } catch { touches.current.delete(id) }
    }
    if (touches.current.size < 2) return
    drag.current = null
    setDragging(false)
    ignoreClick.current = true
    const { anchor, spread } = pinchSpan(viewport)
    pinch.current = { spread, zoom: camera.zoom, focus: gardenFocus(camera, anchor) }
  }

  function touchMove(event: PointerEvent<HTMLDivElement>) {
    const start = pinch.current
    if (!start || !touches.current.has(event.pointerId)) return
    event.stopPropagation()
    touches.current.set(event.pointerId, { x: event.clientX, y: event.clientY })
    const { anchor, spread } = pinchSpan(event.currentTarget)
    setCamera(zoomGardenCamera(start.focus, anchor, start.zoom * spread / start.spread, GARDEN_WIDTH))
  }

  function touchUp(event: PointerEvent<HTMLDivElement>) {
    if (!touches.current.delete(event.pointerId) || !pinch.current) return
    event.stopPropagation()
    if (touches.current.size < 2) pinch.current = null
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
          <GardenMenu coins={progressData.coins} competeRef={competeButton}
            onShop={opener => { shopOpener.current = opener; setShopping(true) }} onCompete={() => setContesting(true)}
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
          {selectedPet && state?.kind === 'pet' && <GardenStats key={inspectedPet} pet={selectedPet} now={now} visitor={inspectedPet === 'visitor'} starterHatchedAt={state.hatchedAt}
            training={inspectedPet ? progressData.training.get(petKey(state, inspectedPet)) : undefined}
            inLove={inspectedPet !== undefined && lovers.has(inspectedPet)}
            onlyAnimal={pets.length < 2}
            onRelease={inspectedPet && inspectedPet !== 'visitor' ? () => releasePet(inspectedPet) : undefined}
            onClose={() => setInspectedPet(undefined)} />}
        </header>

        <div ref={scene} className="garden-scene" data-time={time}
          style={{ '--garden-widest-visitor': state?.kind === 'pet' ? `${GARDEN_WIDEST_VISITOR}px` : undefined } as CSSProperties} data-holiday={holiday} data-rub={rubMode} data-feed={feedMode} data-grab={grabMode}
          data-dragging={dragging} data-weather={weather} data-snow={snowy} tabIndex={0} role="region"
          aria-label={`Garden landscape, ${WEATHER_NAMES[weather].toLowerCase()} day`}
          onPointerDownCapture={touchDown} onPointerMoveCapture={touchMove}
          onPointerUpCapture={touchUp} onPointerCancelCapture={touchUp}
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
          <WeatherSky weather={weather} />
          {holiday && <HolidaySky holiday={holiday} />}
          <div className="garden-world" style={{
            width: `${GARDEN_WIDTH * 100}%`,
            transform: `translateX(${-camera.left * camera.zoom * 100 / GARDEN_WIDTH}%) scale(${camera.zoom})`,
            '--garden-zoom': camera.zoom,
            '--garden-width': GARDEN_WIDTH,
          } as CSSProperties}>
          <GardenLandscape holiday={holiday} snowy={snowy} />
          <GardenAwards progress={progressData} holiday={holiday} />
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
                {warm && <GardenHeat />}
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
              <GardenResidents pets={pets} skills={skills} entering={admittedPet} now={now} time={time} holding={holdingPet} happy={happyPet}
                celebrating={celebrating} treated={treated} inspected={inspectedPet} feeding={feedMode} grabbing={grabMode}
                lovers={lovers} courting={courting} onCourted={finishCourtship} onEat={recordCare} renderAnimal={renderAnimal} />
              <i className="garden-nest-spot" aria-hidden="true" />
              {incubating.map((egg, index) => (
                <div className="garden-nest" key={egg.id} style={{
                  '--nest-left': `${58 + (index % 5) * 7}cqw`, '--nest-rise': `${Math.floor(index / 5) * 2.5}rem`,
                } as CSSProperties}>
                  <button type="button" className="garden-rub-target" data-name-target={egg.id} data-warm={warmEgg === egg.id}
                    aria-label="Inspect egg" aria-pressed={inspectedPet === egg.id}
                    onPointerDown={event => {
                      if (rubMode) event.stopPropagation()
                      startRub(event, event.currentTarget, undefined, egg.id)
                    }}>
                    {warmEgg === egg.id && <GardenHeat />}
                    <GardenEgg id={egg.animalId} />
                  </button>
                  {laidEgg === egg.id && <span className="garden-hearts garden-breeding-hearts" aria-hidden="true">
                    <Heart weight="fill" /><Heart weight="fill" /><Heart weight="fill" />
                  </span>}
                </div>
              ))}
              <svg className="garden-pond-water" viewBox="0 0 200 50" preserveAspectRatio="none" aria-hidden="true">
                <path d="M5 0Q12 44 100 45T195 0Z" />
                <path className="garden-pond-surface" d="M5 0.5H195" vectorEffect="non-scaling-stroke" />
              </svg>
              <svg className="garden-lake-water" viewBox="0 0 400 60" preserveAspectRatio="none" aria-hidden="true">
                <path d={GARDEN_LAKE_BASIN} />
                <path className="garden-pond-surface" d="M6 0.5H394" vectorEffect="non-scaling-stroke" />
              </svg>
            </div>
          )}
          </div>
          <GardenWeather weather={weather} />
          {holidayDrift && <HolidayWeather holiday={holidayDrift} />}
        </div>

        <footer className="garden-actions">
          <p className="garden-hint" role="status">{hint || (treat ? `Tap an animal to give it ${SHOP[treat].name}.` : grabMode ? 'Drag an animal to pick it up.' : '')}</p>
          <div className="garden-hotbar" role="group" aria-label="Garden actions">
            <button ref={rubButton} type="button" className="garden-slot" disabled={!state} aria-pressed={rubMode}
              onClick={() => selectTool('rub')}>
              <HandPalm weight="fill" aria-hidden="true" /> <span>Rub</span>
            </button>
            <button type="button" className="garden-slot" disabled={state?.kind !== 'pet'} aria-pressed={feedMode}
              onClick={() => selectTool('feed')}>
              <img src={foodBag} alt="" /> <span>Feed</span>
            </button>
            <button type="button" className="garden-slot" disabled={state?.kind !== 'pet'} aria-pressed={grabMode}
              onClick={() => selectTool('grab')}>
              <HandGrabbing weight="fill" aria-hidden="true" /> <span>Grab</span>
            </button>
            {TREATS.map(item => (
              <button key={item} type="button" className="garden-slot garden-treat-slot" aria-pressed={treat === item}
                disabled={state?.kind !== 'pet' || !progressData.stock[item]}
                aria-label={`${SHOP[item].name}, ${progressData.stock[item]} owned`} onClick={() => selectTool(item)}>
                <TreatIcon item={item} /> <span>{SHOP[item].short}</span>
                <span className="garden-slot-count" aria-hidden="true">{progressData.stock[item]}</span>
              </button>
            ))}
            {Array.from({ length: Math.max(0, 7 - 3 - TREATS.length) }, (_, index) => <span key={index} className="garden-slot" aria-hidden="true" />)}
          </div>
          {debug && (
            <div className="garden-debug-pickers">
              <label className="garden-holiday-picker"><span>Holiday</span>
                <select aria-label="Holiday" className="h-8 rounded-md border border-input bg-background px-2 text-xs text-foreground" value={holidayPick ?? 'auto'}
                  onChange={event => setHolidayPick(event.target.value === 'auto' ? undefined : event.target.value as Holiday | 'none')}>
                  <option value="auto">Today ({HOLIDAY_NAMES[holidayForDate(today)!] ?? 'none'})</option>
                  <option value="none">None</option>
                  {HOLIDAYS.map(id => <option key={id} value={id}>{HOLIDAY_NAMES[id]}</option>)}
                </select>
              </label>
              <label className="garden-holiday-picker"><span>Weather</span>
                <select aria-label="Weather" className="h-8 rounded-md border border-input bg-background px-2 text-xs text-foreground" value={weatherPick ?? 'auto'}
                  onChange={event => setWeatherPick(event.target.value === 'auto' ? undefined : event.target.value as Weather)}>
                  <option value="auto">Today ({WEATHER_NAMES[weatherForDate(today)]})</option>
                  {WEATHERS.map(id => <option key={id} value={id}>{WEATHER_NAMES[id]}</option>)}
                </select>
              </label>
            </div>
          )}
          <span className="sr-only" role="status">{adoptionNotice}</span>
          <span className="sr-only" role="status">{laidEgg ? 'An egg was laid.' : ''}</span>
          <span className="sr-only" role="status">{happyName ? `${happyName} is happy!` : ''}</span>
        </footer>
        {watching && <CompetitionView key={watching.at} result={watching} renderAnimal={renderAnimal} returnFocus={competeButton}
          onDone={() => { setWatching(undefined); setNow(Date.now()) }} />}
        {contesting && <ContestView garden={state?.kind === 'pet' ? state : undefined} progress={progressData} now={now} debug={debug}
          renderAnimal={renderAnimal} returnFocus={competeButton} onDone={closeContest} onEnter={enterContest} />}
        {shopping && <ShopView progress={progressData} now={now} holiday={holiday} renderAnimal={renderAnimal} returnFocus={shopOpener}
          recordEvent={recordGame} onDone={closeShop} />}
    </main>
  )
}
