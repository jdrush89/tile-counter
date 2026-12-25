import { memo, useId, useState, type CSSProperties, type RefObject } from 'react'
import * as DialogPrimitive from '@radix-ui/react-dialog'
import { ArrowLeft, Check, Coins } from '@phosphor-icons/react'
import { Button } from '@/components/ui/button'
import { GARDEN_ANIMALS } from '@/lib/animals'
import {
  DECORATIONS, FURNITURE, furnitureForDate, isTreat, SHOP, STAT_LABELS, TREATS, TREAT_BONUS, TREAT_MS,
  type Decoration, type Furniture, type GameAction, type GardenProgress, type Treat,
} from '@/lib/garden-game'
import { HOLIDAY_ITEMS, HOLIDAY_NAMES, holidayOfItem, type Holiday, type HolidayItem } from '@/lib/garden-holiday'
import { getHistoryDateKey } from '@/lib/history'
import type { RenderAnimal } from './Garden'
import { FurnitureArt, furnitureSize, FURNITURE_NOTES } from './GardenFurniture'
import { Ornament, TreatIcon } from './GardenGames'
import { HolidayArt, holidayNote, holidayShelfWidth } from './GardenHolidayArt'
import './GardenShop.css'

type Item = keyof typeof SHOP

const SHOPKEEPER = GARDEN_ANIMALS.find(animal => animal.name === 'Raccoon')?.id ?? 0

const LIDS: Record<Treat, string> = { apple: '#c0503c', berries: '#6b45b0', biscuit: '#b9823f', love: '#d0587e' }

const DECORATION_NOTES: Record<Decoration, string> = {
  bench: 'Stands in the meadow. Animals climb on to sit.',
  arch: 'Blooms in the meadow. Animals walk through it.',
  treehouse: 'Built in the forest. Animals climb the ladder and sit on the deck.',
}

const ART_WIDTHS: Record<Decoration, string> = { bench: '7rem', arch: '5rem', treehouse: '5.2rem' }

const list = (words: string[]) => words.length < 2 ? words.join('') : `${words.slice(0, -1).join(', ')} and ${words[words.length - 1]}`
const isDecoration = (item: Item): item is Decoration => (DECORATIONS as readonly Item[]).includes(item)
const isHoliday = (item: Item): item is HolidayItem => holidayOfItem(item) !== undefined

function describe(item: Item) {
  if (item === 'love') return 'Falls in love. A male and a female in love will mate and lay an egg.'
  if (isTreat(item)) {
    return `+${TREAT_BONUS} ${list(SHOP[item].stats.map(stat => STAT_LABELS[stat]))} for ${TREAT_MS / 60_000} minutes.`
  }
  if (isHoliday(item)) return holidayNote(item, holidayOfItem(item)!)
  return isDecoration(item) ? DECORATION_NOTES[item] : FURNITURE_NOTES[item as Furniture]
}

function Art({ item, stock }: { item: Item; stock: number }) {
  if (isTreat(item)) return <span className="shop-jar" style={{ '--lid': LIDS[item] } as CSSProperties}>
    <TreatIcon item={item} /><TreatIcon item={item} /><TreatIcon item={item} />
    {stock > 0 && <span className="shop-count">×{stock}</span>}
  </span>
  if (isDecoration(item)) return <span className="shop-art" style={{ '--w': ART_WIDTHS[item] } as CSSProperties}>
    <Ornament item={item} />
  </span>
  if (isHoliday(item)) return <span className="shop-art" style={{ '--w': `${holidayShelfWidth(item)}rem` } as CSSProperties}>
    <HolidayArt item={item} />
  </span>
  const piece = item as Furniture
  return <span className="shop-art" style={{ '--w': `${furnitureSize(piece) * 0.66}rem` } as CSSProperties}>
    <FurnitureArt item={piece} />
  </span>
}

// A storefront on a screen of its own: pick something off the shelves to look at it on the counter and buy it.
export const ShopView = memo(function ShopView({ progress, recordEvent, now, holiday, renderAnimal, onDone, returnFocus }: {
  progress: GardenProgress; recordEvent: GameAction; now: number; holiday?: Holiday; renderAnimal: RenderAnimal
  onDone: () => void; returnFocus: RefObject<HTMLElement | null>
}) {
  const [picked, pick] = useState<Item>()
  const [sold, setSold] = useState<{ item: Item; count: number }>()
  const ids = useId()
  const { coins } = progress
  const collected = FURNITURE.filter(item => progress.decorations.has(item)).length
  const shelves: { title: string; note: string; items: readonly Item[] }[] = [
    ...holiday ? [{ title: `${HOLIDAY_NAMES[holiday]} specials`, note: 'Only out in season, then packed away until next year', items: HOLIDAY_ITEMS[holiday] }] : [],
    { title: 'Treats', note: 'Hand them out from the Garden’s action bar', items: TREATS },
    { title: 'Decorations', note: 'Delivered straight to your Garden', items: DECORATIONS },
    { title: 'Today’s furniture', note: `New stock tomorrow · ${collected} of ${FURNITURE.length} collected`,
      items: furnitureForDate(getHistoryDateKey(new Date(now))) },
  ]
  const owned = (item: Item) => !isTreat(item) && progress.decorations.has(item)

  function buy(item: Item) {
    recordEvent({ kind: 'buy', item, id: crypto.randomUUID(), at: Date.now() })
    setSold(last => ({ item, count: (last?.count ?? 0) + 1 }))
  }

  function status(item: Item) {
    const thanks = sold?.item === item ? 'Thanks! ' : ''
    if (isTreat(item)) return `${thanks}You have ${progress.stock[item]}.`
    if (owned(item)) return thanks ? 'Thanks! It’s waiting in your Garden.' : 'Already in your Garden.'
    return coins < SHOP[item].cost ? `You need ${SHOP[item].cost - coins} more coins.` : ''
  }

  return <DialogPrimitive.Root open onOpenChange={open => { if (!open) onDone() }}>
    <DialogPrimitive.Portal>
      <DialogPrimitive.Content className="shop-view"
        onCloseAutoFocus={event => { event.preventDefault(); returnFocus.current?.focus() }}>
        <header className="shop-bar">
          <Button type="button" size="sm" variant="secondary" onClick={onDone}>
            <ArrowLeft weight="bold" /> Garden
          </Button>
          <DialogPrimitive.Title className="shop-sign">Garden Shop</DialogPrimitive.Title>
          <span className="shop-purse" aria-live="polite">
            <Coins weight="fill" color="#ffc928" aria-hidden="true" />{coins}<span className="sr-only"> coins</span>
          </span>
        </header>
        <DialogPrimitive.Description className="sr-only">
          Choose something on the shelves to see it at the counter, then buy it there.
        </DialogPrimitive.Description>
        <div className="shop-floor">
          {progress.rejected > 0 && <p role="alert" className="shop-alert">Some offline purchases or treat uses couldn’t be applied after syncing. Check your balance and inventory.</p>}
          <div className="shop-shelves">
            {shelves.map(({ title, note, items }, index) => <section key={title} className="shop-shelf" aria-labelledby={`${ids}-${index}`}>
              <h3 id={`${ids}-${index}`} className="shop-shelf-label">{title}<small>{note}</small></h3>
              <ul className="shop-shelf-items">
                {items.map(item => {
                  const { name, cost } = SHOP[item]
                  const stock = isTreat(item) ? progress.stock[item] : 0
                  const bought = sold && sold.item === item ? sold.count : 0
                  return <li key={item}>
                    <button type="button" className="shop-item" aria-pressed={picked === item} data-owned={owned(item) || undefined}
                      aria-label={`${name}, ${cost} coins${owned(item) ? ', in your Garden' : stock ? `, you have ${stock}` : ''}`}
                      onClick={() => pick(item)}>
                      <span key={bought} className="shop-item-art" data-bought={bought > 0 || undefined}><Art item={item} stock={stock} /></span>
                      <span className="shop-tag">
                        {owned(item) ? <><Check weight="bold" aria-hidden="true" />Sold</> : <><Coins weight="fill" color="#d69a00" aria-hidden="true" />{cost}</>}
                      </span>
                    </button>
                  </li>
                })}
              </ul>
            </section>)}
          </div>
        </div>
        <div className="shop-counter">
          <div className="shop-counter-inner">
            <span className="shop-keeper" aria-hidden="true"><span>{renderAnimal(SHOPKEEPER, 0)}</span></span>
            <div className="shop-note">
              {picked ? <>
                <p className="shop-note-head"><strong>{SHOP[picked].name}</strong>
                  <span><Coins weight="fill" color="#d69a00" aria-hidden="true" />{SHOP[picked].cost}<span className="sr-only"> coins</span></span>
                </p>
                <p>{describe(picked)}</p>
                <div className="shop-note-foot">
                  <span aria-live="polite">{status(picked)}</span>
                  {owned(picked) ? <span className="shop-note-sold"><Check weight="bold" aria-hidden="true" /> In your Garden</span> :
                    <Button type="button" disabled={coins < SHOP[picked].cost} onClick={() => buy(picked)}>
                      Buy {SHOP[picked].name}
                    </Button>}
                </div>
              </> : <>
                <p className="shop-note-head"><strong>Welcome in!</strong></p>
                <p>Tap anything on the shelves to take a closer look.</p>
                <p>Short on coins? <a href={`${import.meta.env.BASE_URL}daily/`}>Play Daily Animal Dash</a></p>
              </>}
            </div>
          </div>
        </div>
      </DialogPrimitive.Content>
    </DialogPrimitive.Portal>
  </DialogPrimitive.Root>
})
