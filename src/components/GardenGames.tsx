import { useEffect, useState } from 'react'
import { Coins, Storefront, Trophy } from '@phosphor-icons/react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { GARDEN_ANIMALS } from '@/lib/animals'
import { getGardenPetStats, getGardenResidents, type PetGarden } from '@/lib/garden'
import {
  abilities, DECORATIONS, enterCompetition, petKey, prize, SHOP, sportForDate, SPORT_STATS,
  standings, STAT_LABELS, TIERS, TREATS, TREAT_BONUS, TREAT_MS,
  type Competition, type Decoration, type GameAction, type GardenProgress,
} from '@/lib/garden-game'
import { getHistoryDateKey } from '@/lib/history'
import type { RenderAnimal } from './Garden'
import './GardenGames.css'

type GameProps = {
  garden?: PetGarden
  now: number
  progress: GardenProgress
  recordEvent: GameAction
  renderAnimal: RenderAnimal
}

function Ornament({ item }: { item: Decoration }) {
  return item === 'bench' ? (
    <svg viewBox="0 0 120 66" aria-label={SHOP.bench.name} role="img" strokeLinejoin="round">
      <path d="M19 6v39l-5 19m88-58v39l5 19M6 32v12h108V32" stroke="#394746" strokeWidth="6" fill="none" />
      <path d="M6 3h108v11H6zM6 17h108v11H6zM3 38h114v9H3z" fill="#e39247" stroke="#804524" strokeWidth="3" />
      <path d="M10 6h100M10 20h100M7 41h106" stroke="#ffce80" strokeWidth="2" />
    </svg>
  ) : (
    <svg viewBox="0 0 120 140" aria-label={SHOP.arch.name} role="img">
      <path d="M14 139V60a46 46 0 0 1 92 0v79" stroke="#8e5c49" strokeWidth="16" fill="none" />
      <path d="M14 139V60a46 46 0 0 1 92 0v79" stroke="#ffe0a3" strokeWidth="10" fill="none" />
      <path d="M13 121q-16-20 2-35T16 54Q28-1 69 15t37 64q-15 13 1 27" stroke="#397451" strokeWidth="6" fill="none" />
      {[[12, 81], [16, 49], [32, 24], [57, 13], [83, 20], [101, 40], [106, 76], [102, 106]].map(([x, y]) =>
        <g key={y} transform={`translate(${x} ${y})`}>
          <path d="M0 0Q-18 2-14-11Q-4-10 0 0Q18-7 14 9Q3 10 0 0" fill="#529342" />
          <circle r="8" fill="#cb3d63" /><circle r="5" cy="-2" fill="#ff94a5" /><circle r="2" fill="#ffdc81" />
        </g>)}
    </svg>
  )
}

const metals = ['#df9255', '#dce6ec', '#ffd447', '#a9f1db', '#8fe1ff']

export function GardenAwards({ progress }: { progress: GardenProgress }) {
  return <>
    {DECORATIONS.map(item => progress.decorations.has(item) &&
      <div key={item} className={`garden-ornament garden-${item}`}><Ornament item={item} /></div>)}
    {progress.trophies.length > 0 && <div className="garden-ornament garden-trophies" aria-label="Garden trophies">
      {TIERS.map((tier, i) => {
        const count = progress.trophies.filter(result => result.tier === i).length
        return count > 0 && <span key={tier} aria-label={`${count} ${tier} trophies`}>
          <Trophy weight="fill" color={metals[i]} />{count}
        </span>
      })}
    </div>}
  </>
}

function ResidentPicker({ garden, id, select, renderAnimal }: Pick<GameProps, 'garden' | 'renderAnimal'> & {
  id: string; select: (id: string) => void
}) {
  if (!garden) return <p className="text-sm">Hatch your first egg to choose an animal.</p>
  const residents = getGardenResidents(garden)
  const selected = residents.find(entry => entry.id === id)
  return <label className="flex items-center gap-3 text-sm font-semibold">
    {selected && <span className="contest-avatar">{renderAnimal(selected.pet.animalId, 0, undefined, selected.pet.paletteId)}</span>}
    <span className="min-w-0 flex-1">Choose an animal
      <select value={id} onChange={event => select(event.target.value)}
        className="mt-1 block w-full rounded-md border bg-background p-2">
        {residents.map(({ id, pet }) => <option key={id} value={id}>
          {pet.name ?? 'Unnamed'} · {GARDEN_ANIMALS.find(animal => animal.id === pet.animalId)?.name}
        </option>)}
      </select>
    </span>
  </label>
}

function GardenShop({ garden, progress, now, recordEvent, renderAnimal }: GameProps) {
  const [id, select] = useState('starter')
  const key = garden && petKey(garden, id)
  const training = key ? progress.training.get(key) : undefined
  const buy = (item: keyof typeof SHOP) =>
    recordEvent({ kind: 'buy', item, id: crypto.randomUUID(), at: Date.now() })
  return <>
    <DialogHeader>
      <DialogTitle>Garden shop</DialogTitle>
      <DialogDescription aria-live="polite">{progress.coins} coins · <a className="underline" href={`${import.meta.env.BASE_URL}daily/`}>Play Daily Animal Dash</a></DialogDescription>
    </DialogHeader>
    {progress.rejected > 0 && <p role="alert">Some offline purchases or treat uses couldn’t be applied after syncing. Check your balance and inventory.</p>}
    <ResidentPicker garden={garden} id={id} select={select} renderAnimal={renderAnimal} />
    <section>
      <h3 className="font-semibold">Treats</h3>
      <p className="text-muted-foreground">Use one for +{TREAT_BONUS} on each listed stat for {TREAT_MS / 60_000} minutes.</p>
      {TREATS.map(item => {
        const { name, cost, stats } = SHOP[item]
        const remaining = (training?.boosts[item] ?? 0) - now
        return <div className="shop-row" key={item}>
          <div className="grow"><strong>{name} × {progress.stock[item]}</strong>
            <p>{stats.map(stat => STAT_LABELS[stat]).join(', ')}</p>
            {remaining > 0 && <p role="status">Active · {Math.ceil(remaining / 60_000)} min left</p>}
          </div>
          <Button size="sm" variant="outline" disabled={progress.coins < cost} onClick={() => buy(item)}
            aria-label={`Buy ${name} for ${cost} coins`}>Buy {cost}</Button>
          <Button size="sm" disabled={!key || !progress.stock[item] || remaining > 0} aria-label={`Use ${name}`}
            onClick={() => key && recordEvent({ kind: 'use', id: crypto.randomUUID(), at: Date.now(), item, pet: key })}>Use</Button>
        </div>
      })}
    </section>
    <section>
      <h3 className="font-semibold">Decorations</h3>
      <p className="text-muted-foreground">Placed in the meadow when you buy them.</p>
      {DECORATIONS.map(item => {
        const { name, cost } = SHOP[item]
        return <div className="shop-row" key={item}>
          <Ornament item={item} /><strong className="grow">{name}</strong>
          {progress.decorations.has(item) ? <span>In garden</span> :
            <Button size="sm" variant="outline" disabled={progress.coins < cost} onClick={() => buy(item)}
              aria-label={`Buy ${name} for ${cost} coins`}>Buy {cost}</Button>}
        </div>
      })}
    </section>
  </>
}

function Arena({ result, renderAnimal, elapsed }: { result: Competition; renderAnimal: RenderAnimal; elapsed: number }) {
  const ranked = standings(result)
  if (result.sport === 'Fighting') {
    const round = Math.min(2, Math.floor(elapsed / 2000))
    const pairs = [[0, 1, 2, 3], [0, 2, 3, 1], [0, 3, 1, 2]][round]
    const time = elapsed % 2000
    return <div className="contest-arena sparring">
      <strong>Round {round + 1} of 3</strong>
      {[0, 2].map(start => <div className="sparring-ring" key={start}>
        {pairs.slice(start, start + 2).map((index, side) => {
          const animal = result.field[index]
          const winner = ranked.findIndex(a => a.index === index) < ranked.findIndex(a => a.index === pairs[start + 1 - side])
          const step = time < 1400 ? Math.abs(Math.sin(time / 225)) * 36 : winner ? 30 : 0
          return <div key={index} style={{ transform: `translateX(${side ? -step : step}%)` }}>
            <span className="contest-avatar" style={{ scale: side ? '-1 1' : '1' }}>
              {renderAnimal(animal.animalId, time / 64, time >= 1400 && !winner ? 'sit' : undefined, animal.paletteId)}
            </span>
            <b>{index === 0 ? 'You' : animal.name}{time >= 1400 && winner && ' +1'}</b>
          </div>
        })}
      </div>)}
    </div>
  }
  const climbing = result.sport === 'Climbing'
  return <div className="contest-arena track" data-sport={result.sport}>
    {result.field.map((animal, index) => {
      const rank = ranked.findIndex(entry => entry.index === index)
      const pace = Math.min(1, elapsed / (4250 + rank * 490))
      const distance = pace + Math.sin(pace * Math.PI) * Math.sin(pace * 9 + index * 2) * 0.055
      const position = `${10 + 80 * distance}%`
      return <div key={index} className="contest-lane">
        <b>{index === 0 ? 'You' : animal.name}</b>
        <span className="contest-avatar" style={climbing ? { bottom: position } : { left: position }}>
          {renderAnimal(animal.animalId, distance < 1 ? elapsed / 60 + index : 0, undefined, animal.paletteId)}
        </span>
      </div>
    })}
  </div>
}

function DailyCompetition({ garden, progress, recordEvent, now, renderAnimal }: GameProps) {
  const [id, select] = useState('starter')
  const [started, setStarted] = useState<number>()
  const [elapsed, setElapsed] = useState(0)
  const date = getHistoryDateKey(new Date(now))
  const sport = sportForDate(date)
  const result = progress.competitions.get(date)
  const pet = garden && getGardenResidents(garden).find(entry => entry.id === id)?.pet
  const training = garden && progress.training.get(petKey(garden, id))
  const tier = training?.tiers[sport] ?? 0
  const stats = garden && pet && abilities(getGardenPetStats(pet, garden.hatchedAt), training, now)
  const watching = result && result.at === started && elapsed < 6000
  useEffect(() => {
    if (!watching) return
    const begin = performance.now()
    const timer = window.setInterval(() => setElapsed(performance.now() - begin), 40)
    return () => window.clearInterval(timer)
  }, [watching, started])
  function start() {
    if (!garden) return
    const entry = enterCompetition(garden, id, progress, Date.now())
    if (!entry || entry.date !== date) return
    recordEvent(entry)
    if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setElapsed(0)
      setStarted(entry.at)
    }
  }
  return <>
    <DialogHeader>
      <DialogTitle>Daily competition · {sport}</DialogTitle>
      <DialogDescription>{TIERS[result?.tier ?? tier]} · {result ? result.field[0].name : 'One entry for your whole Garden today'}</DialogDescription>
    </DialogHeader>
    {!result ? <>
      <ResidentPicker garden={garden} id={id} select={select} renderAnimal={renderAnimal} />
      {stats && <div className="grid grid-cols-3 gap-1 text-center">
        {SPORT_STATS[sport].map(key => <div className="rounded-lg bg-secondary py-2" key={key}>
          {STAT_LABELS[key]}<strong className="block text-lg">{stats[key].current}</strong>
        </div>)}
      </div>}
      <p>Watch four animals {sport === 'Fighting' ? 'spar in three rounds' : 'compete to finish first'}. Every place earns coins and XP. Win a trophy
        {tier < TIERS.length - 1 && ` and unlock ${TIERS[tier + 1]} in ${sport} for this animal`}.</p>
      <Button disabled={!pet} onClick={start}>Enter {TIERS[tier]} {sport}</Button>
    </> : watching ? <Arena result={result} elapsed={elapsed} renderAnimal={renderAnimal} /> :
      <Results result={result} renderAnimal={renderAnimal} />}
  </>
}

function Results({ result, renderAnimal }: { result: Competition; renderAnimal: RenderAnimal }) {
  const { place, coins } = prize(result)
  return <>
    <div role="status" className="rounded-lg bg-secondary p-3 text-center">
      <strong className="text-lg">{['1st', '2nd', '3rd', '4th'][place - 1]} place · +{coins} coins</strong>
      {place === 1 && <p>{TIERS[result.tier]} trophy earned{TIERS[result.tier + 1] && ` · ${TIERS[result.tier + 1]} unlocked`}</p>}
    </div>
    <ol>{standings(result).map(({ index, name, animalId, paletteId }, rank) =>
      <li key={index} className="flex items-center gap-3 border-b py-1">
        {rank + 1}<span className="contest-avatar">{renderAnimal(animalId, 0, undefined, paletteId)}</span>
        <span className="break-all">{name}{index === 0 && <strong> (you)</strong>}</span>
        {result.sport === 'Fighting' && <span className="ml-auto whitespace-nowrap">{3 - rank} {rank === 2 ? 'pt' : 'pts'}</span>}
      </li>)}</ol>
    <p>{SPORT_STATS[result.sport].map(key => `${STAT_LABELS[key]} +${result.xp[key]} XP`).join(' · ')}</p>
    <p className="text-muted-foreground">Today’s entry is complete. Come back tomorrow for a different sport.</p>
  </>
}

export function GardenGames({ onOpen, ...props }: GameProps & { onOpen: () => void }) {
  return <>
    {(['Shop', 'Compete'] as const).map(label =>
      <Dialog key={label} onOpenChange={open => { if (open) onOpen() }}>
        <DialogTrigger asChild>
          <button type="button" className="garden-slot">
            {label === 'Shop' ? <Storefront weight="fill" /> : <Trophy weight="fill" />}{label}
          </button>
        </DialogTrigger>
        <DialogContent className="max-h-[90dvh] overflow-y-auto p-4 text-sm sm:p-6">
          {label === 'Shop' ? <GardenShop {...props} /> : <DailyCompetition {...props} />}
        </DialogContent>
      </Dialog>)}
    <span className="garden-slot" aria-label={`${props.progress.coins} coins`}>
      <Coins weight="fill" color="#ffda59" />{props.progress.coins}
    </span>
  </>
}
