import { useEffect, useState, type ReactNode } from 'react'
import { Coins, Storefront, Trophy } from '@phosphor-icons/react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { GARDEN_ANIMALS } from '@/lib/animals'
import { fightDuration } from '@/lib/garden-fight'
import { getGardenPetStats, getGardenResidents, type PetGarden } from '@/lib/garden'
import {
  abilities, DECORATIONS, enterCompetition, petKey, prize, SHOP, SPORTS, sportForDate, SPORT_STATS,
  standings, STAT_LABELS, TIERS, TREATS, TREAT_BONUS, TREAT_MS,
  type Competition, type Decoration, type GameAction, type GardenProgress, type Sport, type Treat,
} from '@/lib/garden-game'
import { getHistoryDateKey } from '@/lib/history'
import type { RenderAnimal } from './Garden'
import { FightArena } from './GardenFight'
import './GardenGames.css'

const TRACK_MS = 6000
const FIGHT_FINISH = ['Last one standing', 'Out in the final', 'Out in round 2', 'Out in round 1']

type GameProps = {
  garden?: PetGarden
  now: number
  progress: GardenProgress
  recordEvent: GameAction
  renderAnimal: RenderAnimal
}

export function TreatIcon({ item }: { item: Treat }) {
  return <svg viewBox="0 0 24 24" aria-hidden="true" strokeLinecap="round" strokeLinejoin="round">
    {item === 'apple' ? <>
      <path d="M12 7.2C9.6 5.3 4.8 6.6 4.8 11.7c0 4.3 2.9 8.8 5.6 8.8 1 0 1.2-.5 1.6-.5s.6.5 1.6.5c2.7 0 5.6-4.5 5.6-8.8 0-5.1-4.8-6.4-7.2-4.5Z"
        fill="#d9443f" stroke="#674129" strokeWidth="1.5" />
      <path d="M12 7.2c0-1.7.5-3 1.8-4" fill="none" stroke="#674129" strokeWidth="1.5" />
      <path d="M13.4 5c1.1-1.5 3-1.7 4.3-1-.6 1.7-2.5 2.4-4.3 1Z" fill="#6c9a48" stroke="#365332" strokeWidth="1" />
      <path d="M7.3 11c.2-1.3 1-2.1 2.1-2.4" fill="none" stroke="#fff" strokeOpacity=".65" strokeWidth="1.4" />
    </> : item === 'berries' ? <>
      <path d="M12 7.2c0-1.5.6-2.6 1.7-3.4" fill="none" stroke="#674129" strokeWidth="1.5" />
      <path d="M13 5.2c1.2-1.4 3.1-1.5 4.3-.8-.6 1.7-2.6 2.3-4.3.8Z" fill="#6c9a48" stroke="#365332" strokeWidth="1" />
      <circle cx="8.2" cy="15.2" r="4" fill="#7b4fc9" stroke="#674129" strokeWidth="1.5" />
      <circle cx="15.8" cy="15.2" r="4" fill="#7b4fc9" stroke="#674129" strokeWidth="1.5" />
      <circle cx="12" cy="10.6" r="4" fill="#9366de" stroke="#674129" strokeWidth="1.5" />
      <path d="M6.7 14c.3-.8.9-1.3 1.6-1.4M14.3 14c.3-.8.9-1.3 1.6-1.4M10.6 9.4c.3-.7.8-1.1 1.4-1.2"
        fill="none" stroke="#fff" strokeOpacity=".7" strokeWidth="1.2" />
    </> : <>
      <circle cx="12" cy="12" r="8.6" fill="#e4b46f" stroke="#674129" strokeWidth="1.5" />
      <circle cx="12" cy="12" r="5.8" fill="none" stroke="#b9823f" strokeWidth="1.1" strokeDasharray="1.6 2" />
      <path d="M13.2 6.8 9.4 12.6h2.7l-1.1 4.6 4-6h-2.8Z" fill="#fff3c4" stroke="#8a5a2b" strokeWidth="1" />
    </>}
  </svg>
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

function GardenShop({ progress, recordEvent }: GameProps) {
  const buy = (item: keyof typeof SHOP) =>
    recordEvent({ kind: 'buy', item, id: crypto.randomUUID(), at: Date.now() })
  return <>
    <DialogHeader>
      <DialogTitle>Garden shop</DialogTitle>
      <DialogDescription aria-live="polite">{progress.coins} coins · <a className="underline" href={`${import.meta.env.BASE_URL}daily/`}>Play Daily Animal Dash</a></DialogDescription>
    </DialogHeader>
    {progress.rejected > 0 && <p role="alert">Some offline purchases or treat uses couldn’t be applied after syncing. Check your balance and inventory.</p>}
    <section>
      <h3 className="font-semibold">Treats</h3>
      <p className="text-muted-foreground">Buy treats here, then give them to your animals from the action bar in the Garden. Each gives +{TREAT_BONUS} on its stats for {TREAT_MS / 60_000} minutes.</p>
      {TREATS.map(item => {
        const { name, cost, stats } = SHOP[item]
        return <div className="shop-row" key={item}>
          <TreatIcon item={item} />
          <div className="grow"><strong>{name}</strong>
            <p>{stats.map(stat => STAT_LABELS[stat]).join(', ')}</p>
            <p>Owned: {progress.stock[item]}</p>
          </div>
          <Button size="sm" variant="outline" disabled={progress.coins < cost} onClick={() => buy(item)}
            aria-label={`Buy ${name} for ${cost} coins`}>Buy {cost}</Button>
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

function Track({ result, renderAnimal, elapsed }: { result: Competition; renderAnimal: RenderAnimal; elapsed: number }) {
  const ranked = standings(result)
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

function DailyCompetition({ garden, progress, recordEvent, now, renderAnimal, debug }: GameProps & { debug: boolean }) {
  const [id, select] = useState('starter')
  const [started, setStarted] = useState<number>()
  const [elapsed, setElapsed] = useState(0)
  const [pick, setPick] = useState<Sport>()
  const [extra, setExtra] = useState<Competition>()
  const date = getHistoryDateKey(new Date(now))
  const sport = debug && pick ? pick : sportForDate(date)
  const result = debug ? extra : progress.competitions.get(date)
  const pet = garden && getGardenResidents(garden).find(entry => entry.id === id)?.pet
  const training = garden && progress.training.get(petKey(garden, id))
  const tier = training?.tiers[sport] ?? 0
  const stats = garden && pet && abilities(getGardenPetStats(pet, garden.hatchedAt), training, now)
  const duration = result?.sport === 'Fighting' ? fightDuration(result.field.length) : TRACK_MS
  const watching = result && result.at === started && elapsed < duration
  useEffect(() => {
    if (!watching) return
    const begin = performance.now()
    let frame = requestAnimationFrame(function tick(time) {
      setElapsed(Math.max(0, time - begin))
      frame = requestAnimationFrame(tick)
    })
    return () => cancelAnimationFrame(frame)
  }, [watching, started])
  function start() {
    if (!garden) return
    const entry = enterCompetition(garden, id, progress, Date.now(), debug ? { id: crypto.randomUUID(), sport } : undefined)
    if (!entry || (!debug && entry.date !== date)) return
    recordEvent(entry)
    if (debug) setExtra(entry)
    if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setElapsed(0)
      setStarted(entry.at)
    }
  }
  return <>
    <DialogHeader className="pr-5">
      <DialogTitle>Daily competition · {sport}</DialogTitle>
      <DialogDescription>{TIERS[result?.tier ?? tier]} · {result ? result.field[0].name : debug ? 'Choose a sport and an animal' : 'One entry for your whole Garden today'}</DialogDescription>
    </DialogHeader>
    {!result ? <>
      {debug && <div role="group" aria-label="Sport" className="grid grid-cols-2 gap-1 sm:grid-cols-4">
        {SPORTS.map(option => <Button key={option} type="button" size="sm" variant={option === sport ? 'default' : 'outline'}
          aria-pressed={option === sport} onClick={() => setPick(option)}>{option}</Button>)}
      </div>}
      <ResidentPicker garden={garden} id={id} select={select} renderAnimal={renderAnimal} />
      {stats && <div className="grid grid-cols-3 gap-1 text-center">
        {SPORT_STATS[sport].map(key => <div className="rounded-lg bg-secondary py-2" key={key}>
          {STAT_LABELS[key]}<strong className="block text-lg">{stats[key].current}</strong>
        </div>)}
      </div>}
      <p>Watch four animals {sport === 'Fighting' ? 'brawl in the ring until only one is left standing' : 'compete to finish first'}. Every place earns coins and XP. Win a trophy
        {tier < TIERS.length - 1 && ` and unlock ${TIERS[tier + 1]} in ${sport} for this animal`}.</p>
      <Button disabled={!pet} onClick={start}>Enter {TIERS[tier]} {sport}</Button>
    </> : watching ? <>
      {result.sport === 'Fighting' ? <FightArena result={result} elapsed={elapsed} renderAnimal={renderAnimal} /> :
        <Track result={result} elapsed={elapsed} renderAnimal={renderAnimal} />}
      <Button variant="ghost" size="sm" className="justify-self-end" onClick={() => setElapsed(duration)}>Skip</Button>
    </> : <Results result={result} renderAnimal={renderAnimal}
      again={debug ? () => { setExtra(undefined); setStarted(undefined) } : undefined} />}
  </>
}

function Results({ result, renderAnimal, again }: { result: Competition; renderAnimal: RenderAnimal; again?: () => void }) {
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
        {result.sport === 'Fighting' && <span className="ml-auto whitespace-nowrap text-xs">{FIGHT_FINISH[rank]}</span>}
      </li>)}</ol>
    <p>{SPORT_STATS[result.sport].map(key => `${STAT_LABELS[key]} +${result.xp[key]} XP`).join(' · ')}</p>
    {again ? <Button onClick={again}>Compete again</Button> :
      <p className="text-muted-foreground">Today’s entry is complete. Come back tomorrow for a different sport.</p>}
  </>
}

function MenuDialog({ trigger, onOpen, children }: { trigger: ReactNode; onOpen: () => void; children: ReactNode }) {
  return <Dialog onOpenChange={open => { if (open) onOpen() }}>
    <DialogTrigger asChild>{trigger}</DialogTrigger>
    <DialogContent className="max-h-[90dvh] overflow-y-auto p-4 text-sm sm:p-6">{children}</DialogContent>
  </Dialog>
}

export function GardenMenu({ onOpen, debug = false, ...props }: GameProps & { onOpen: () => void; debug?: boolean }) {
  const { coins } = props.progress
  return <div className="garden-menu" role="group" aria-label="Shop and competitions">
    <MenuDialog onOpen={onOpen} trigger={
      <Button type="button" variant="outline" className="garden-menu-coins" aria-label={`${coins} coins. Open the shop`}>
        <Coins weight="fill" color="#e9a800" aria-hidden="true" />{coins}
      </Button>}>
      <GardenShop {...props} />
    </MenuDialog>
    <MenuDialog onOpen={onOpen} trigger={
      <Button type="button" variant="outline" aria-label="Shop" title="Shop">
        <Storefront weight="fill" aria-hidden="true" /><span className="garden-menu-label">Shop</span>
      </Button>}>
      <GardenShop {...props} />
    </MenuDialog>
    <MenuDialog onOpen={onOpen} trigger={
      <Button type="button" variant="outline" aria-label="Compete" title="Compete">
        <Trophy weight="fill" aria-hidden="true" /><span className="garden-menu-label">Compete</span>
      </Button>}>
      <DailyCompetition {...props} debug={debug} />
    </MenuDialog>
  </div>
}
