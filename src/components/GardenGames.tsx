import type { CSSProperties, Ref } from 'react'
import { Coins, Storefront, Trophy } from '@phosphor-icons/react'
import { Button } from '@/components/ui/button'
import { DECORATIONS, FURNITURE, SHOP, TIERS, type Competition, type Decoration, type GardenProgress, type Treat } from '@/lib/garden-game'
import { HOLIDAY_ITEMS, type Holiday } from '@/lib/garden-holiday'
import { FurnitureArt, furnitureStyle } from './GardenFurniture'
import { HolidayArt, holidayStyle } from './GardenHolidayArt'
import './GardenGames.css'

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
export function Ornament({ item, seat }: { item: Decoration; seat?: boolean }) {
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

const METALS = [['#df9255', '#8a4f22'], ['#dce6ec', '#7c8a96'], ['#ffd447', '#b8860b'], ['#a9f1db', '#3f8f7a'], ['#8fe1ff', '#2b84ad']] as const
const CUP = 16
const STACK = 14.5

// Every win adds a trophy to a pyramid on the far bank of the pond. The bottom row is as wide as the pile needs,
// each row above holds one fewer, and the best trophies end up on top.
function TrophyPyramid({ trophies }: { trophies: readonly Competition[] }) {
  const tiers = trophies.map(({ tier }) => tier).sort((a, b) => a - b)
  let base = 1
  while (base * (base + 1) / 2 < tiers.length) base++
  const rows: number[][] = []
  for (let size = base, next = 0; next < tiers.length; next += size--) rows.push(tiers.slice(next, next + size))
  const floor = (rows.length - 1) * STACK + 16.5
  const counts = TIERS.flatMap((tier, index) => {
    const count = tiers.filter(t => t === index).length
    return count ? [`${count} ${tier}`] : []
  })
  return <div className="garden-ornament garden-trophies" style={{ '--base': base } as CSSProperties}>
    <svg viewBox={`-3 0 ${base * CUP + 6} ${floor + 5}`} role="img" aria-label={`Garden trophies: ${counts.join(', ')}`}
      strokeLinejoin="round" strokeLinecap="round">
      {rows.map((row, level) => row.map((tier, index) => {
        const [fill, edge] = METALS[tier]
        const x = (base - row.length) * CUP / 2 + index * CUP
        return <g key={`${level}-${index}`} transform={`translate(${x} ${(rows.length - 1 - level) * STACK})`} fill={fill} stroke={edge} strokeWidth="1">
          <path d="M2.5 3.5H.8v1.6a3 3 0 0 0 2.6 3M13.5 3.5h1.7v1.6a3 3 0 0 1-2.6 3" fill="none" strokeWidth="1.3" />
          <path d="M2.5 2h11v4a5.5 5.5 0 0 1-11 0Z" />
          <path d="M7 11.3h2V14H7zM4.5 14h7v2.5h-7z" />
          <path d="M5 3.8v3" stroke="#fff" strokeOpacity=".7" fill="none" />
        </g>
      }))}
      <rect x="-3" y={floor} width={base * CUP + 6} height="5" rx="1.5" fill="#a5a9ae" stroke="#69717c" strokeWidth="1" />
    </svg>
  </div>
}

// Holiday pieces are bought once, then packed away until their season comes round again.
// They stand behind the furniture, so they never cover a piece the player bought for good.
export function GardenAwards({ progress, holiday }: { progress: GardenProgress; holiday?: Holiday }) {
  return <>
    {progress.trophies.length > 0 && <TrophyPyramid trophies={progress.trophies} />}
    {holiday && HOLIDAY_ITEMS[holiday].map(item => progress.decorations.has(item) &&
      <div key={item} className={`garden-ornament garden-holiday-item garden-holiday-item-${item}`} style={holidayStyle(item)}>
        <HolidayArt item={item} seat />
      </div>)}
    {DECORATIONS.map(item => progress.decorations.has(item) &&
      <div key={item} className={`garden-ornament garden-${item}`}><Ornament item={item} seat /></div>)}
    {FURNITURE.map(item => progress.decorations.has(item) &&
      <div key={item} className={`garden-ornament garden-furniture garden-furniture-${item}`} style={furnitureStyle(item)}>
        <FurnitureArt item={item} seat />
      </div>)}
  </>
}

export function GardenMenu({ coins, onOpen, onShop, onCompete, competeRef }: {
  coins: number; onOpen: () => void; onShop: (opener: HTMLElement) => void; onCompete: () => void; competeRef: Ref<HTMLButtonElement>
}) {
  const shop = (opener: HTMLElement) => { onOpen(); onShop(opener) }
  return <div className="garden-menu" role="group" aria-label="Shop and competitions">
    <Button type="button" variant="outline" className="garden-menu-coins" aria-haspopup="dialog"
      aria-label={`${coins} coins. Open the shop`} onClick={event => shop(event.currentTarget)}>
      <Coins weight="fill" color="#e9a800" aria-hidden="true" />{coins}
    </Button>
    <Button type="button" variant="outline" aria-haspopup="dialog" aria-label="Shop" title="Shop"
      onClick={event => shop(event.currentTarget)}>
      <Storefront weight="fill" aria-hidden="true" /><span className="garden-menu-label">Shop</span>
    </Button>
    <Button ref={competeRef} type="button" variant="outline" aria-haspopup="dialog" aria-label="Compete" title="Compete"
      onClick={() => { onOpen(); onCompete() }}>
      <Trophy weight="fill" aria-hidden="true" /><span className="garden-menu-label">Compete</span>
    </Button>
  </div>
}
