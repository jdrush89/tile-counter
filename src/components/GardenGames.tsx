import { useMemo, useRef, useState, type ReactNode, type Ref } from 'react'
import { CaretDown, Coins, Storefront, Trophy } from '@phosphor-icons/react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { GARDEN_ANIMALS } from '@/lib/animals'
import { getGardenPetStats, getGardenResidents, type PetGarden } from '@/lib/garden'
import {
  abilities, DECORATIONS, enterCompetition, FURNITURE, furnitureForDate, petKey, SHOP, SPORTS, sportForDate, SPORT_STATS,
  STAT_LABELS, TIERS, TREATS, TREAT_BONUS, TREAT_MS,
  type Competition, type Decoration, type GameAction, type GardenProgress, type Sport, type Treat,
} from '@/lib/garden-game'
import { getHistoryDateKey } from '@/lib/history'
import type { RenderAnimal } from './Garden'
import { finishNotes, Results } from './GardenCompetition'
import { FurnitureArt, furnitureStyle, FURNITURE_NOTES } from './GardenFurniture'
import './GardenGames.css'

const PITCH: Record<Sport, string> = {
  Racing: 'race across a field of logs, hurdles, bees and thorn bushes',
  Swimming: 'swim through an underwater cave together, dodging fish, sharks and whirlpools',
  Climbing: 'scale a mountain together, dodging rockslides, snowfall and drifts',
  Fighting: 'brawl in the ring until only one is left standing',
}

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
    </> : item === 'love' ? <>
      <path d="M12 20.6S3.4 15.3 3.4 9.3c0-2.9 2.1-4.9 4.6-4.9 1.7 0 3.1.9 4 2.3.9-1.4 2.3-2.3 4-2.3 2.5 0 4.6 2 4.6 4.9 0 6-8.6 11.3-8.6 11.3Z"
        fill="#e4b46f" stroke="#674129" strokeWidth="1.5" />
      <path d="M12 16.6s-4.9-3-4.9-6.4c0-1.6 1.1-2.7 2.5-2.7 1 0 1.8.5 2.4 1.3.6-.8 1.4-1.3 2.4-1.3 1.4 0 2.5 1.1 2.5 2.7 0 3.4-4.9 6.4-4.9 6.4Z"
        fill="#ff7aa8" stroke="#c23f70" strokeWidth=".9" />
      <path d="M9.2 9.6h.01M14.6 9.4h.01M12 12.6h.01" stroke="#fff" strokeWidth="1.3" />
    </> : <>
      <circle cx="12" cy="12" r="8.6" fill="#e4b46f" stroke="#674129" strokeWidth="1.5" />
      <circle cx="12" cy="12" r="5.8" fill="none" stroke="#b9823f" strokeWidth="1.1" strokeDasharray="1.6 2" />
      <path d="M13.2 6.8 9.4 12.6h2.7l-1.1 4.6 4-6h-2.8Z" fill="#fff3c4" stroke="#8a5a2b" strokeWidth="1" />
    </>}
  </svg>
}

// In the garden, animals can climb onto the bench and the tree house deck and sit there.
function Ornament({ item, seat }: { item: Decoration; seat?: boolean }) {
  if (item === 'treehouse') return (
    <svg viewBox="0 0 160 200" aria-label={SHOP.treehouse.name} role="img" strokeLinejoin="round" strokeLinecap="round"
      {...seat && { 'data-garden-seat': 0.45, 'data-garden-seat-inset': 0.1 }}>
      <g fill="#4f8f3a">
        <circle cx="40" cy="54" r="30" /><circle cx="80" cy="34" r="32" /><circle cx="120" cy="52" r="30" />
        <circle cx="20" cy="92" r="18" /><circle cx="140" cy="92" r="18" />
      </g>
      <g fill="#6aab48"><circle cx="58" cy="30" r="17" /><circle cx="106" cy="32" r="16" /></g>
      <path d="M64 200c6-20 8-50 8-130h16c0 80 2 110 8 130Z" fill="#7a5038" stroke="#4d3122" strokeWidth="3" />
      <path d="M72 158 30 119m58 39 42-39" stroke="#6b4630" strokeWidth="5" fill="none" />
      <path d="M36 62h88v48H36z" fill="#c99560" stroke="#6b4528" strokeWidth="2.5" />
      <path d="M38 74h84M38 86h84M38 98h84" stroke="#a8784a" strokeWidth="1.5" />
      <path d="M48 72h18v16H48z" fill="#8fd3f0" stroke="#6b4528" strokeWidth="2.5" />
      <path d="M57 72v16M48 80h18" stroke="#6b4528" strokeWidth="2" />
      <path d="M96 110V86a8 8 0 0 1 16 0v24Z" fill="#7a4b2e" stroke="#5b3a24" strokeWidth="2.5" />
      <circle cx="108" cy="99" r="1.6" fill="#f2c45a" />
      <path d="M26 67 80 33l54 34Z" fill="#c0503c" stroke="#7d2e22" strokeWidth="3" />
      <path d="M44 56h72M62 45h36" stroke="#9c3a2c" strokeWidth="2" />
      <path d="M16 110h128v9H16z" fill="#b07a4c" stroke="#5b3a24" strokeWidth="2.5" />
      <path d="M20 119q-4 40 2 81m12-81q-4 40 2 81" stroke="#b99a68" strokeWidth="2" fill="none" />
      <path d="M19 136h14m-13 18h14m-13 18h14m-12 18h14" stroke="#8a6a44" strokeWidth="2.5" />
      <path d="M122 200l4-81m12 81 4-81" stroke="#8a5a36" strokeWidth="3.5" />
      <path d="M123 188h16m-15-14h15m-14-14h15m-14-14h15m-14-14h15" stroke="#a06c42" strokeWidth="3" />
      <g fill="#4f8f3a"><circle cx="28" cy="64" r="10" /><circle cx="134" cy="66" r="9" /></g>
    </svg>
  )
  return item === 'bench' ? (
    <svg viewBox="0 0 120 66" aria-label={SHOP.bench.name} role="img" strokeLinejoin="round"
      {...seat && { 'data-garden-seat': 0.42, 'data-garden-seat-inset': 0.03 }}>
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
      <div key={item} className={`garden-ornament garden-${item}`}><Ornament item={item} seat /></div>)}
    {FURNITURE.map(item => progress.decorations.has(item) &&
      <div key={item} className={`garden-ornament garden-furniture garden-furniture-${item}`} style={furnitureStyle(item)}>
        <FurnitureArt item={item} seat />
      </div>)}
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
      <span className="relative mt-1 block">
        <select value={id} onChange={event => select(event.target.value)}
          className="block w-full appearance-none rounded-md border bg-background py-2 pl-3 pr-10">
          {residents.map(({ id, pet }) => <option key={id} value={id}>
            {pet.name ?? 'Unnamed'} · {GARDEN_ANIMALS.find(animal => animal.id === pet.animalId)?.name}
          </option>)}
        </select>
        <CaretDown aria-hidden weight="bold"
          className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
      </span>
    </span>
  </label>
}

function GardenShop({ progress, recordEvent, now }: GameProps) {
  const buy = (item: keyof typeof SHOP) =>
    recordEvent({ kind: 'buy', item, id: crypto.randomUUID(), at: Date.now() })
  const offers = furnitureForDate(getHistoryDateKey(new Date(now)))
  const collected = FURNITURE.filter(item => progress.decorations.has(item)).length
  return <>
    <DialogHeader>
      <DialogTitle>Garden shop</DialogTitle>
      <DialogDescription aria-live="polite">{progress.coins} coins · <a className="underline" href={`${import.meta.env.BASE_URL}daily/`}>Play Daily Animal Dash</a></DialogDescription>
    </DialogHeader>
    {progress.rejected > 0 && <p role="alert">Some offline purchases or treat uses couldn’t be applied after syncing. Check your balance and inventory.</p>}
    <section>
      <h3 className="font-semibold">Treats</h3>
      <p className="text-muted-foreground">Buy treats here, then give them to your animals from the action bar in the Garden. Stat treats give +{TREAT_BONUS} on their stats for {TREAT_MS / 60_000} minutes.</p>
      {TREATS.map(item => {
        const { name, cost, stats } = SHOP[item]
        return <div className="shop-row" key={item}>
          <TreatIcon item={item} />
          <div className="grow"><strong>{name}</strong>
            <p>{item === 'love' ? 'Falls in love. A male and a female in love will mate and lay an egg.' : stats.map(stat => STAT_LABELS[stat]).join(', ')}</p>
            <p>Owned: {progress.stock[item]}</p>
          </div>
          <Button size="sm" variant="outline" disabled={progress.coins < cost} onClick={() => buy(item)}
            aria-label={`Buy ${name} for ${cost} coins`}>Buy {cost}</Button>
        </div>
      })}
    </section>
    <section>
      <h3 className="font-semibold">Decorations</h3>
      <p className="text-muted-foreground">Placed in the Garden when you buy them. The tree house goes in the forest.</p>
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
    <section>
      <h3 className="font-semibold">Today’s furniture</h3>
      <p className="text-muted-foreground">Three of the {FURNITURE.length} pieces are for sale each day, and new ones arrive tomorrow. Each piece has its own spot in the Garden. You’ve collected {collected} of {FURNITURE.length}.</p>
      {offers.map(item => {
        const { name, cost } = SHOP[item]
        return <div className="shop-row" key={item}>
          <FurnitureArt item={item} />
          <div className="grow"><strong>{name}</strong><p>{FURNITURE_NOTES[item]}</p></div>
          {progress.decorations.has(item) ? <span>In garden</span> :
            <Button size="sm" variant="outline" disabled={progress.coins < cost} onClick={() => buy(item)}
              aria-label={`Buy ${name} for ${cost} coins`}>Buy {cost}</Button>}
        </div>
      })}
    </section>
  </>
}

function DailyCompetition({ garden, progress, now, renderAnimal, debug, id, select, pick, choose, enter }: Pick<GameProps, 'garden' | 'now' | 'progress' | 'renderAnimal'> & {
  debug: boolean; id: string; select: (id: string) => void; pick?: Sport; choose: (sport: Sport) => void; enter: () => void
}) {
  const date = getHistoryDateKey(new Date(now))
  const sport = debug && pick ? pick : sportForDate(date)
  const result = debug ? undefined : progress.competitions.get(date)
  const pet = garden && getGardenResidents(garden).find(entry => entry.id === id)?.pet
  const training = garden && progress.training.get(petKey(garden, id))
  const tier = training?.tiers[sport] ?? 0
  const stats = garden && pet && abilities(getGardenPetStats(pet, garden.hatchedAt), training, now)
  const notes = useMemo(() => result ? finishNotes(result) : [], [result])
  return <>
    <DialogHeader className="pr-5">
      <DialogTitle>Daily competition · {sport}</DialogTitle>
      <DialogDescription>{TIERS[result?.tier ?? tier]} · {result ? result.field[0].name : debug ? 'Choose a sport and an animal' : 'One entry for your whole Garden today'}</DialogDescription>
    </DialogHeader>
    {!result ? <>
      {debug && <div role="group" aria-label="Sport" className="grid grid-cols-2 gap-1 sm:grid-cols-4">
        {SPORTS.map(option => <Button key={option} type="button" size="sm" variant={option === sport ? 'default' : 'outline'}
          aria-pressed={option === sport} onClick={() => choose(option)}>{option}</Button>)}
      </div>}
      <ResidentPicker garden={garden} id={id} select={select} renderAnimal={renderAnimal} />
      {stats && <div className="grid grid-cols-3 gap-1 text-center">
        {SPORT_STATS[sport].map(key => <div className="rounded-lg bg-secondary py-2" key={key}>
          {STAT_LABELS[key]}<strong className="block text-lg">{stats[key].current}</strong>
        </div>)}
      </div>}
      <p>Watch four animals {PITCH[sport]}. Every place earns coins and XP. Win a trophy
        {tier < TIERS.length - 1 && ` and unlock ${TIERS[tier + 1]} in ${sport} for this animal`}.</p>
      <Button disabled={!pet} onClick={enter}>Enter {TIERS[tier]} {sport}</Button>
    </> : <Results result={result} renderAnimal={renderAnimal} notes={notes}>
      <p className="text-muted-foreground">Today’s entry is complete. Come back tomorrow for a different sport.</p>
    </Results>}
  </>
}

function MenuDialog({ trigger, onOpen, open, onOpenChange, children }: {
  trigger: ReactNode; onOpen: () => void; open?: boolean; onOpenChange?: (open: boolean) => void; children: ReactNode
}) {
  return <Dialog open={open} onOpenChange={next => { onOpenChange?.(next); if (next) onOpen() }}>
    <DialogTrigger asChild>{trigger}</DialogTrigger>
    <DialogContent className="max-h-[90dvh] overflow-y-auto p-4 text-sm sm:p-6">{children}</DialogContent>
  </Dialog>
}

export function GardenMenu({ onOpen, onWatch, competeRef, debug = false, ...props }: GameProps & {
  onOpen: () => void; onWatch: (entry: Competition) => void; competeRef: Ref<HTMLButtonElement>; debug?: boolean
}) {
  const { coins } = props.progress
  const [competing, setCompeting] = useState(false)
  const [id, select] = useState('starter')
  const [pick, choose] = useState<Sport>()
  const entering = useRef(false)

  // The Compete dialog stays mounted while it fades out, so a second tap can't enter twice.
  function enter() {
    if (!props.garden || entering.current) return
    const date = getHistoryDateKey(new Date(props.now))
    const entry = enterCompetition(props.garden, id, props.progress, Date.now(),
      debug ? { id: crypto.randomUUID(), sport: pick ?? sportForDate(date) } : undefined)
    if (!entry || (!debug && entry.date !== date)) return
    entering.current = true
    props.recordEvent(entry)
    setCompeting(false)
    onWatch(entry)
  }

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
    <MenuDialog onOpen={onOpen} open={competing} onOpenChange={next => { setCompeting(next); if (next) entering.current = false }} trigger={
      <Button ref={competeRef} type="button" variant="outline" aria-label="Compete" title="Compete">
        <Trophy weight="fill" aria-hidden="true" /><span className="garden-menu-label">Compete</span>
      </Button>}>
      <DailyCompetition {...props} debug={debug} id={id} select={select} pick={pick} choose={choose} enter={enter} />
    </MenuDialog>
  </div>
}
