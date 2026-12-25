import { useId, type CSSProperties, type ReactNode } from 'react'
import { SHOP } from '@/lib/garden-game'
import { HOLIDAY_NAMES, type Holiday, type HolidayItem } from '@/lib/garden-holiday'
import { Glow, Seat } from './GardenFurniture'

const WOOD = '#8a5a36'
const DARK_WOOD = '#6b4528'

// Where each piece stands in the Garden (in screen widths of 100cqw) and its relative size.
// Every holiday uses the same two or three spots, so they never crowd one another.
const PLACES: Record<HolidayItem, readonly [left: number, size: number]> = {
  reindeer: [101, 12], candycane: [74.5, 5.2], snowman: [17.5, 6.5],
  cauldron: [101, 7.5], ghost: [74.5, 6],
  teddy: [101, 11], heartballoons: [74.5, 6.5],
  potofgold: [101, 6.5], clover: [74.5, 6],
  basket: [101, 10.5], eggtree: [74.5, 7],
  flagpole: [74.5, 7], grill: [101, 7.5],
  turkey: [101, 10.5], cornucopia: [74.5, 8],
  bigclock: [101, 7.5], partyballoons: [74.5, 6.5],
}

const NOTES: Record<HolidayItem, string> = {
  reindeer: 'Puffed up in the meadow with a glowing nose. Animals climb on its back.',
  candycane: 'A towering peppermint stick.',
  snowman: 'Guards the gate in a top hat and scarf.',
  cauldron: 'Bubbles and steams all season.',
  ghost: 'A friendly, floppy ghost on a leash.',
  teddy: 'Big enough to sit on.',
  heartballoons: 'Float over the meadow on a ribbon.',
  potofgold: 'Sparkles at the end of the rainbow.',
  clover: 'Four leaves of luck.',
  basket: 'Full of eggs. Animals perch on top.',
  eggtree: 'Pastel eggs hang from every branch.',
  flagpole: 'Stars and stripes, flying proud.',
  grill: 'Smoking away and glowing at dusk.',
  turkey: 'Struts about in a pilgrim hat.',
  cornucopia: 'Spills over with the harvest.',
  bigclock: 'Counting down to midnight.',
  partyballoons: 'Gold, silver and pink for the party.',
}

export const holidayNote = (item: HolidayItem, holiday: Holiday) => `${NOTES[item]} Comes out every ${HOLIDAY_NAMES[holiday]}.`
// Height over width of each piece's art, so a tall piece still fits on its shelf.
const RATIO: Record<HolidayItem, number> = {
  reindeer: 112 / 124, candycane: 164 / 72, snowman: 128 / 96, cauldron: 94 / 90, ghost: 114 / 104, teddy: 122 / 110,
  heartballoons: 148 / 90, potofgold: 84 / 100, clover: 126 / 100, basket: 94 / 120, eggtree: 132 / 84, flagpole: 172 / 104,
  grill: 116 / 100, turkey: 112 / 120, cornucopia: 96 / 128, bigclock: 132 / 80, partyballoons: 148 / 90,
}
export const holidayShelfWidth = (item: HolidayItem) => Math.min(PLACES[item][1] * 0.66, 6.2 / RATIO[item])

export function holidayStyle(item: HolidayItem): CSSProperties {
  const [left, size] = PLACES[item]
  return { left: `${left}cqw`, width: `clamp(${size * 0.4}rem, ${size * 1.1}cqw, ${size * 0.95}rem)` }
}

function Art({ item, viewBox, children }: { item: HolidayItem; viewBox: string; children: ReactNode }) {
  return <svg viewBox={viewBox} aria-label={SHOP[item].name} role="img" strokeLinejoin="round" strokeLinecap="round">{children}</svg>
}

const HEART = 'M0 14C-6 2-22 4-20 18C-18 30-4 38 0 46C4 38 18 30 20 18C22 4 6 2 0 14Z'
const EGG = 'M10 1C4 1 1 12 1 17a9 9 0 0 0 18 0C19 12 16 1 10 1Z'

function Balloon({ x, y, color, turn = 0, round }: { x: number; y: number; color: string; turn?: number; round?: boolean }) {
  return <g transform={`translate(${x} ${y}) rotate(${turn})`}>
    {round
      ? <><ellipse cy="22" rx="19" ry="23" fill={color} stroke="#00000033" strokeWidth="1.5" /><path d="M-3 46 0 51 3 46Z" fill={color} /></>
      : <><path d={HEART} fill={color} stroke="#00000033" strokeWidth="1.5" /><path d="M-3 44 0 49 3 44Z" fill={color} /></>}
    <ellipse cx="-8" cy="14" rx="4" ry="6.5" transform="rotate(25 -8 14)" fill="#fff" opacity=".55" />
  </g>
}

export function HolidayArt({ item, seat = false }: { item: HolidayItem; seat?: boolean }) {
  const id = useId()
  switch (item) {
    case 'reindeer': return (
      <Art item={item} viewBox="0 -12 124 112">
        <rect x="2" y="76" width="15" height="13" rx="2.5" fill="#394746" />
        <path d="M17 80Q25 76 31 66" stroke="#4a5557" strokeWidth="4" fill="none" />
        <g fill="#a8692d" stroke="#6b3d1c" strokeWidth="2">
          <rect x="43" y="62" width="12" height="33" rx="6" /><rect x="80" y="62" width="12" height="33" rx="6" />
        </g>
        <circle cx="21" cy="46" r="7" fill="#fff" stroke="#b9bfd0" strokeWidth="1.5" />
        <path d="M80 44Q90 24 98 18l14 10Q106 40 100 54Z" fill="#c9893f" stroke="#6b3d1c" strokeWidth="2" />
        <ellipse cx="58" cy="52" rx="38" ry="23" fill="#c9893f" stroke="#6b3d1c" strokeWidth="2.2" />
        <g fill="#c9893f" stroke="#6b3d1c" strokeWidth="2">
          <rect x="27" y="62" width="13" height="35" rx="6.5" /><rect x="64" y="62" width="13" height="35" rx="6.5" />
        </g>
        <g fill="#5b3a24"><ellipse cx="33.5" cy="96" rx="8" ry="3.2" /><ellipse cx="70.5" cy="96" rx="8" ry="3.2" /></g>
        <path d="M40 34Q36 52 42 74M76 34Q80 52 74 74" stroke="#a46c2e" strokeWidth="1.4" fill="none" />
        <path d="M44 38Q58 30 72 38" stroke="#fff" strokeOpacity=".5" strokeWidth="5" fill="none" />
        <ellipse cx="108" cy="25" rx="14" ry="11" transform="rotate(-12 108 25)" fill="#c9893f" stroke="#6b3d1c" strokeWidth="2" />
        <ellipse cx="96" cy="14" rx="4" ry="8" transform="rotate(-35 96 14)" fill="#c9893f" stroke="#6b3d1c" strokeWidth="1.6" />
        <path d="M102 16Q99 0 106-8M103 6Q112 4 116-4M101 2Q94-4 92-10" stroke="#e8d3a2" strokeWidth="4.5" fill="none" />
        <path d="M87 41Q98 48 106 38" stroke="#2f9e5a" strokeWidth="5" fill="none" />
        <circle cx="97" cy="47" r="3" fill="#f4b41a" stroke="#8a6a10" strokeWidth="1" />
        <Glow id={`${id}-nose`} cx={120} cy={28} rx={10} ry={10} color="#ff4b4b" />
        <circle cx="120" cy="28" r="5.5" fill="#e8353a" stroke="#8e1f24" strokeWidth="1.5" />
        <circle cx="118.5" cy="26.2" r="1.6" fill="#fff" />
        <circle cx="110" cy="21" r="2.6" fill="#2b1a0e" /><circle cx="110.8" cy="20.2" r=".9" fill="#fff" />
        {seat && <Seat x={34} y={32} width={48} height={100} />}
      </Art>
    )
    case 'candycane': return (
      <Art item={item} viewBox="0 0 72 164">
        <ellipse cx="22" cy="160" rx="17" ry="4.5" fill="#fff" stroke="#b9cad6" strokeWidth="1.5" />
        <path d="M22 160V50Q22 14 42 14Q62 14 62 42" stroke="#9e1b24" strokeWidth="21" fill="none" strokeLinecap="butt" />
        <path d="M22 160V50Q22 14 42 14Q62 14 62 42" stroke="#e8353a" strokeWidth="16" fill="none" strokeLinecap="butt" />
        <path d="M22 160V50Q22 14 42 14Q62 14 62 42" stroke="#fff" strokeWidth="16" fill="none" strokeDasharray="9 12" strokeDashoffset="3" strokeLinecap="butt" />
        <path d="M17 156V50Q17 19 40 19" stroke="#fff" strokeOpacity=".4" strokeWidth="2.5" fill="none" />
        <path d="M22 66q-13-10-15 3 9 8 15-3Zm0 0q13-10 15 3-9 8-15-3Z" fill="#2f9e5a" stroke="#1d6b3c" strokeWidth="1.5" />
        <circle cx="22" cy="67" r="3.4" fill="#d9443f" stroke="#8e1f24" strokeWidth="1" />
      </Art>
    )
    case 'snowman': return (
      <Art item={item} viewBox="-8 -16 96 128">
        <path d="M18 46 2 34M9 39 7 29M2 34-4 33M62 46l16-10M70 40l2-10M78 36l6 1" stroke={DARK_WOOD} strokeWidth="3" fill="none" />
        <g fill="#fff" stroke="#b9cad6" strokeWidth="2">
          <circle cx="40" cy="82" r="26" /><circle cx="40" cy="48" r="19" /><circle cx="40" cy="22" r="14" />
        </g>
        <path d="M27 33Q40 41 53 33l1 6Q40 47 26 39ZM48 40l6 17 5-3-3-15Z" fill="#d9443f" stroke="#8e1f24" strokeWidth="1.2" />
        <path d="M40 23l15 3-15 3Z" fill="#f08a24" stroke="#b25a0d" strokeWidth="1" />
        <g fill="#2a2a33">
          <circle cx="35" cy="19" r="1.9" /><circle cx="45" cy="19" r="1.9" />
          {[[32, 28], [35.5, 31], [40, 32], [44.5, 31], [48, 28]].map(([x, y]) => <circle key={x} cx={x} cy={y} r="1.1" />)}
          <circle cx="40" cy="48" r="2.2" /><circle cx="40" cy="58" r="2.2" /><circle cx="40" cy="69" r="2.2" />
        </g>
        <ellipse cx="40" cy="9" rx="17" ry="3.4" fill="#2a2a33" />
        <rect x="30" y="-10" width="20" height="19" rx="2" fill="#2a2a33" />
        <rect x="30" y="2" width="20" height="4.5" fill="#d9443f" />
      </Art>
    )
    case 'cauldron': return (
      <Art item={item} viewBox="0 -4 90 94">
        <Glow id={`${id}-fire`} cx={45} cy={80} rx={34} ry={14} color="#ff9f1c" />
        <g className="garden-flame">
          <path d="M45 62q12 12 6 22H39q-6-10 6-22Z" fill="#ff9f1c" /><path d="M45 72q5 6 2 12h-4q-3-6 2-12Z" fill="#ffd447" />
        </g>
        <path d="M24 70 14 88M66 70l10 18M45 74v14" stroke="#1f2026" strokeWidth="6" />
        <path d="M12 40Q6 76 45 76T78 40Z" fill="#2d2f38" stroke="#14151a" strokeWidth="2.5" />
        <path d="M17 50Q20 66 33 71" stroke="#5a5e70" strokeWidth="2.5" fill="none" />
        <path d="M8 46a6 6 0 0 0 0 9M82 46a6 6 0 0 1 0 9" stroke="#14151a" strokeWidth="3.5" fill="none" />
        <ellipse cx="45" cy="40" rx="35" ry="8.5" fill="#3a3d49" stroke="#14151a" strokeWidth="2.5" />
        <ellipse cx="45" cy="40" rx="30" ry="6" fill="#7be25a" />
        <g fill="#c8f7a8" className="garden-bubbles">
          <circle cx="32" cy="40" r="3.4" /><circle cx="50" cy="38" r="2.6" /><circle cx="60" cy="41" r="3" />
        </g>
        <path className="garden-steam" d="M36 30Q30 20 38 12M52 30Q58 20 50 10" stroke="#9be57a" strokeWidth="3.5" fill="none" opacity=".65" />
        {seat && <Seat x={14} y={34} width={62} height={90} />}
      </Art>
    )
    case 'ghost': return (
      <Art item={item} viewBox="-12 0 104 114">
        <path d="M14 100 2 110M66 100l12 10" stroke="#8a8fa8" strokeWidth="2" />
        <path d="M12 58Q-3 52-3 38" stroke="#aeb4d0" strokeWidth="11" fill="none" />
        <path d="M68 58Q83 52 83 38" stroke="#aeb4d0" strokeWidth="11" fill="none" />
        <path d="M12 58Q-3 52-3 38M68 58Q83 52 83 38" stroke="#f6f6ff" strokeWidth="7" fill="none" />
        <path d="M10 100V42Q10 6 40 6T70 42V100q-6-8-12 0-6 8-12 0-6-8-12 0-6 8-12 0-6-8-12 0Z" fill="#f6f6ff" stroke="#aeb4d0" strokeWidth="2.4" />
        <rect x="60" y="98" width="17" height="12" rx="2" fill="#394746" />
        <path d="M17 40Q17 18 34 12" stroke="#fff" strokeWidth="4.5" fill="none" opacity=".8" />
        <g fill="#26262e"><ellipse cx="30" cy="40" rx="4.6" ry="7.5" /><ellipse cx="50" cy="40" rx="4.6" ry="7.5" /><ellipse cx="40" cy="60" rx="5.5" ry="7.5" /></g>
        <g fill="#ffb3c7" opacity=".7"><ellipse cx="22" cy="52" rx="4.5" ry="3" /><ellipse cx="58" cy="52" rx="4.5" ry="3" /></g>
      </Art>
    )
    case 'teddy': return (
      <Art item={item} viewBox="0 0 110 122">
        <g fill="#b97a3e" stroke="#6b3d1c" strokeWidth="2"><ellipse cx="29" cy="108" rx="17" ry="10" /><ellipse cx="81" cy="108" rx="17" ry="10" /></g>
        <g fill="#ecd0a3"><circle cx="29" cy="109" r="6.5" /><circle cx="81" cy="109" r="6.5" /></g>
        <ellipse cx="55" cy="80" rx="37" ry="34" fill="#c98b4a" stroke="#6b3d1c" strokeWidth="2.2" />
        <ellipse cx="55" cy="86" rx="22" ry="23" fill="#ecd0a3" />
        <g fill="#c98b4a" stroke="#6b3d1c" strokeWidth="2">
          <ellipse cx="20" cy="76" rx="10" ry="19" transform="rotate(22 20 76)" /><ellipse cx="90" cy="76" rx="10" ry="19" transform="rotate(-22 90 76)" />
        </g>
        <path transform="translate(55 70) scale(.9)" d={HEART} fill="#e8353a" stroke="#8e1f24" strokeWidth="1.6" />
        <circle cx="55" cy="36" r="28" fill="#c98b4a" stroke="#6b3d1c" strokeWidth="2.2" />
        <g fill="#c98b4a" stroke="#6b3d1c" strokeWidth="2"><circle cx="30" cy="12" r="10" /><circle cx="80" cy="12" r="10" /></g>
        <g fill="#e8b8b0"><circle cx="30" cy="12" r="5" /><circle cx="80" cy="12" r="5" /></g>
        <ellipse cx="55" cy="46" rx="13" ry="10" fill="#ecd0a3" />
        <ellipse cx="55" cy="41" rx="5.4" ry="3.6" fill="#3a2418" />
        <path d="M55 44v5M49 51q6 4 12 0" stroke="#3a2418" strokeWidth="1.8" fill="none" />
        <g fill="#3a2418"><circle cx="43" cy="31" r="3.2" /><circle cx="67" cy="31" r="3.2" /></g>
        <g fill="#fff"><circle cx="44" cy="30" r="1" /><circle cx="68" cy="30" r="1" /></g>
        <path d="M55 64 40 57v14ZM55 64l15-7v14Z" fill="#e8353a" stroke="#8e1f24" strokeWidth="1.4" />
        <circle cx="55" cy="64" r="4" fill="#ff6b6f" stroke="#8e1f24" strokeWidth="1.2" />
        {seat && <Seat x={26} y={74} width={58} height={122} />}
      </Art>
    )
    case 'heartballoons': return (
      <Art item={item} viewBox="0 0 90 148">
        <path d="M28 64Q40 100 45 128M62 56Q50 96 45 128M45 98Q45 112 45 128" stroke="#8a8fa8" strokeWidth="1.4" fill="none" />
        <Balloon x={28} y={12} color="#e8353a" turn={-12} />
        <Balloon x={62} y={6} color="#ff7aa8" turn={12} />
        <Balloon x={45} y={42} color="#ff4f7e" />
        <rect x="35" y="128" width="20" height="16" rx="2" fill="#ffd447" stroke="#b8860b" strokeWidth="1.5" />
        <path d="M45 128v16M35 136h20" stroke="#e8353a" strokeWidth="3" />
      </Art>
    )
    case 'potofgold': return (
      <Art item={item} viewBox="0 0 100 84">
        <path d="M10 40Q4 78 45 80T86 40Z" fill="#2d2f38" stroke="#14151a" strokeWidth="2.5" />
        <path d="M16 50Q19 66 32 72" stroke="#5a5e70" strokeWidth="2.5" fill="none" />
        <ellipse cx="48" cy="40" rx="39" ry="9" fill="#3a3d49" stroke="#14151a" strokeWidth="2.5" />
        <path d="M14 40Q20 8 48 6Q76 8 82 40Z" fill="#ffd447" stroke="#b8860b" strokeWidth="2" />
        <g fill="#ffe680" stroke="#b8860b" strokeWidth="1.2">
          {[[28, 30], [42, 22], [58, 28], [70, 36], [38, 38], [54, 40], [24, 40], [48, 14]].map(([x, y]) => <ellipse key={x} cx={x} cy={y} rx="7" ry="4.2" />)}
        </g>
        <g fill="#ffe680" stroke="#b8860b" strokeWidth="1.2"><ellipse cx="88" cy="76" rx="7" ry="4.2" /><ellipse cx="96" cy="68" rx="6" ry="3.6" /><ellipse cx="76" cy="80" rx="6" ry="3.6" /></g>
        <g className="garden-sparkle" fill="#fff">
          {[[22, 14, 5], [80, 18, 4], [60, 4, 4], [12, 30, 3]].map(([x, y, r]) =>
            <path key={x} transform={`translate(${x} ${y})`} d={`M0 ${-r}Q1 -1 ${r} 0Q1 1 0 ${r}Q-1 1 ${-r} 0Q-1 -1 0 ${-r}Z`} />)}
        </g>
        {seat && <Seat x={14} y={20} width={68} height={84} />}
      </Art>
    )
    case 'clover': return (
      <Art item={item} viewBox="0 0 100 126">
        <path d="M50 62Q42 94 56 122" stroke="#3a8f4a" strokeWidth="5" fill="none" />
        {[0, 90, 180, 270].map(turn => (
          <g key={turn} transform={`translate(50 56) rotate(${turn})`}>
            <path d="M0 0C-4-6-22-12-20-27-18-38-6-38 0-29 6-38 18-38 20-27 22-12 4-6 0 0Z" fill={turn % 180 ? '#3fae5b' : '#2f9a4a'} stroke="#1f6b34" strokeWidth="2" />
            <path d="M0-2V-24" stroke="#1f6b34" strokeWidth="1.5" opacity=".6" />
            <path d="M-12-26Q-8-34-2-32" stroke="#fff" strokeWidth="2.5" fill="none" opacity=".45" />
          </g>
        ))}
        <circle cx="50" cy="56" r="3.2" fill="#1f6b34" />
      </Art>
    )
    case 'basket': return (
      <Art item={item} viewBox="0 -4 120 94">
        <path d="M16 40Q60-34 104 40" stroke={WOOD} strokeWidth="7" fill="none" />
        <path d="M18 38Q60-28 102 38" stroke="#e3b96b" strokeWidth="2.5" fill="none" />
        <path d="M20 36 16 20M32 34l-1-13M80 34l3-14M96 36l5-15" stroke="#6bc46a" strokeWidth="3" fill="none" />
        {[[34, 28, '#ff9bb8', 0], [56, 22, '#8fd3f0', -8], [78, 27, '#ffe27a', 8], [96, 33, '#c7a4ff', 14]].map(([x, y, color, turn]) => (
          <g key={x} transform={`translate(${x} ${y}) rotate(${turn})`}>
            <ellipse rx="9" ry="12" fill={color as string} stroke="#00000033" strokeWidth="1.2" />
            <path d="M-8-2q4 3 8 0t8 0M-9 5q4 3 9 0t9 0" stroke="#fff" strokeWidth="1.8" fill="none" opacity=".8" />
          </g>
        ))}
        <path d="M10 40H110L98 82Q60 92 22 82Z" fill="#d8a95e" stroke="#8a5a2b" strokeWidth="2.5" />
        <path d="M14 52H106M17 64H103M20 75H100" stroke="#b98138" strokeWidth="2" />
        <path d="M30 42l-4 40M50 42v47M70 42v47M90 42l4 40" stroke="#b98138" strokeWidth="2" />
        <rect x="5" y="33" width="110" height="11" rx="5.5" fill="#e3b96b" stroke="#8a5a2b" strokeWidth="2.5" />
        <path d="M60 8q-14-9-17 3 9 7 17-3Zm0 0q14-9 17 3-9 7-17-3Z" fill="#ff7aa8" stroke="#b8406a" strokeWidth="1.5" />
        <circle cx="60" cy="9" r="3.4" fill="#ffd447" stroke="#b8860b" strokeWidth="1" />
        {seat && <Seat x={10} y={32} width={100} height={90} />}
      </Art>
    )
    case 'eggtree': return (
      <Art item={item} viewBox="0 0 84 132">
        <ellipse cx="42" cy="128" rx="24" ry="4.5" fill="#6bc46a" />
        <path d="M42 128V68M42 92 20 62M42 82 64 52M42 72 28 38M42 66 54 32" stroke="#7a5038" strokeWidth="5" fill="none" />
        <path d="M20 62 10 56M64 52l10-6M28 38l-8-8M54 32l6-10" stroke="#7a5038" strokeWidth="3" fill="none" />
        <g stroke="#a08a70" strokeWidth="1">
          {[[20, 62], [64, 52], [28, 38], [54, 32], [42, 92]].map(([x, y]) => <path key={x} d={`M${x} ${y}v${x === 42 ? 12 : 10}`} />)}
        </g>
        {[[20, 74, '#ff9bb8'], [64, 63, '#8fd3f0'], [28, 49, '#ffe27a'], [54, 43, '#c7a4ff'], [42, 106, '#9be57a']].map(([x, y, color]) => (
          <g key={x} transform={`translate(${x} ${y})`}>
            <ellipse rx="6.5" ry="8.5" fill={color as string} stroke="#00000033" strokeWidth="1" />
            <path d="M-6-1q3 2 6 0t6 0M-6 4q3 2 6 0t6 0" stroke="#fff" strokeWidth="1.4" fill="none" opacity=".8" />
          </g>
        ))}
        <g fill="#ffc2d4">{[[12, 50], [70, 38], [38, 24], [26, 70], [60, 72]].map(([x, y]) => <circle key={x} cx={x} cy={y - 14} r="2.6" />)}</g>
        {seat && <Seat x={22} y={118} width={40} height={132} />}
      </Art>
    )
    case 'flagpole': return (
      <Art item={item} viewBox="0 0 104 172">
        <clipPath id={`${id}-flag`}><path d="M22 14Q40 8 58 16T96 14V64Q78 72 58 64T22 64Z" /></clipPath>
        <ellipse cx="20" cy="168" rx="14" ry="3.6" fill="#6bc46a" />
        <path d="M20 168V8" stroke="#d6dbe0" strokeWidth="4" />
        <circle cx="20" cy="6" r="4.5" fill="#f4b41a" stroke="#8a6a10" strokeWidth="1" />
        <g clipPath={`url(#${id}-flag)`}>
          <rect x="20" y="8" width="80" height="62" fill="#fff" />
          {[0, 2, 4, 6, 8, 10, 12].map(row => <rect key={row} x="20" y={8 + row * 4.8} width="80" height="4.8" fill="#d9443f" />)}
          <rect x="20" y="8" width="36" height="34" fill="#2f4aa8" />
          <g fill="#fff">{[[28, 17], [38, 17], [48, 17], [33, 25], [43, 25], [28, 33], [38, 33], [48, 33]].map(([x, y]) => <circle key={`${x}-${y}`} cx={x} cy={y} r="2.1" />)}</g>
        </g>
        <path d="M22 14Q40 8 58 16T96 14V64Q78 72 58 64T22 64Z" fill="none" stroke="#00000033" strokeWidth="1.5" />
      </Art>
    )
    case 'grill': return (
      <Art item={item} viewBox="0 -14 100 116">
        <Glow id={`${id}-coals`} cx={50} cy={56} rx={34} ry={22} color="#ff7a1a" />
        <path className="garden-steam" d="M40 4Q32-6 42-14M58 2Q66-8 56-16" stroke="#9aa0a3" strokeWidth="4" fill="none" opacity=".7" />
        <path d="M34 68 26 98M66 68l8 30" stroke="#2d2f38" strokeWidth="5" />
        <circle cx="76" cy="98" r="4" fill="#2d2f38" />
        <path d="M18 40Q18 8 50 8T82 40Z" fill="#d9443f" stroke="#7d1f24" strokeWidth="2.5" />
        <path d="M26 34Q28 16 44 12" stroke="#fff" strokeOpacity=".5" strokeWidth="4" fill="none" />
        <path d="M44 8h12" stroke="#2d2f38" strokeWidth="5" />
        <path d="M14 40h72L78 52H22Z" fill="#9aa0a3" stroke="#5f6669" strokeWidth="2" />
        <path d="M20 52h60Q80 74 50 76T20 52Z" fill="#2d2f38" stroke="#14151a" strokeWidth="2.5" />
        <path d="M86 44l14-6" stroke="#5f6669" strokeWidth="3.5" />
        {seat && <Seat x={20} y={8} width={62} height={102} />}
      </Art>
    )
    case 'turkey': return (
      <Art item={item} viewBox="0 0 120 112">
        <g transform="translate(60 66)">
          {[-72, -48, -24, 0, 24, 48, 72].map((turn, index) => (
            <g key={turn} transform={`rotate(${turn})`}>
              <ellipse cy="-36" rx="10" ry="30" fill={['#b8501f', '#d9791f', '#e8a024', '#c9893f'][index % 4]} stroke="#6b3d1c" strokeWidth="1.6" />
              <ellipse cy="-38" rx="4.5" ry="18" fill={['#ffcf5a', '#f6c545', '#fff0b0', '#e86a3a'][index % 4]} opacity=".85" />
            </g>
          ))}
        </g>
        <path d="M44 102l-4 8m4-8h8m-8 0-8 6m46-6 4 8m-4-8h-8m8 0 8 6" stroke="#f08a24" strokeWidth="3" fill="none" />
        <ellipse cx="60" cy="82" rx="25" ry="23" fill="#8a5a36" stroke="#4d3122" strokeWidth="2.2" />
        <path d="M44 76q4 10 12 8M76 76q-4 10-12 8M50 90q10 6 20 0" stroke="#a46c2e" strokeWidth="2" fill="none" />
        <circle cx="60" cy="52" r="12" fill="#9a6a40" stroke="#4d3122" strokeWidth="2" />
        <path d="M60 62q-7 6-3 14 4 3 6 0 4-8-3-14Z" fill="#e8353a" stroke="#8e1f24" strokeWidth="1.2" />
        <path d="M60 54l-4 6h8Z" fill="#f4b41a" stroke="#b8860b" strokeWidth="1" />
        <g fill="#26262e"><circle cx="55" cy="49" r="2.2" /><circle cx="65" cy="49" r="2.2" /></g>
        <ellipse cx="60" cy="41" rx="17" ry="3.6" fill="#26262e" />
        <rect x="50" y="22" width="20" height="19" rx="2" fill="#26262e" />
        <rect x="50" y="34" width="20" height="4.5" fill="#d6b84a" />
        <rect x="56.5" y="33" width="7" height="6.5" rx="1" fill="none" stroke="#f4d03f" strokeWidth="1.6" />
      </Art>
    )
    case 'cornucopia': return (
      <Art item={item} viewBox="0 0 128 96">
        <path d="M6 26Q-2 10 12 12Q40 22 84 34L100 78Q64 76 38 50Q14 40 6 26Z" fill="#d8a95e" stroke="#8a5a2b" strokeWidth="2.5" />
        <path d="M22 22Q38 40 62 50M40 28Q56 46 82 56M62 34Q74 50 92 62" stroke="#b98138" strokeWidth="2" fill="none" />
        <ellipse cx="94" cy="56" rx="13" ry="27" transform="rotate(-14 94 56)" fill="#a8742f" stroke="#8a5a2b" strokeWidth="2.5" />
        <g stroke="#00000033" strokeWidth="1.3">
          <circle cx="92" cy="44" r="10" fill="#f08a24" /><path d="M92 34q-2-6 2-8" stroke="#2f6b34" strokeWidth="2" fill="none" />
          <circle cx="100" cy="62" r="9" fill="#d9443f" />
          <circle cx="82" cy="58" r="8" fill="#7b4fc9" /><circle cx="74" cy="64" r="6.5" fill="#9366de" />
          <ellipse cx="112" cy="46" rx="6" ry="9" fill="#e8d44d" transform="rotate(24 112 46)" />
        </g>
        <g stroke="#00000033" strokeWidth="1.3">
          <circle cx="108" cy="82" r="9" fill="#f08a24" /><circle cx="94" cy="86" r="7" fill="#d9443f" />
          <ellipse cx="120" cy="86" rx="6" ry="4.5" fill="#9be57a" /><circle cx="78" cy="82" r="5.5" fill="#7b4fc9" />
        </g>
        <path d="M100 34q8-12 18-10-4 10-18 10Z" fill="#c9561f" stroke="#7d2e22" strokeWidth="1" />
        {seat && <Seat x={86} y={74} width={30} height={96} />}
      </Art>
    )
    case 'bigclock': return (
      <Art item={item} viewBox="0 0 80 132">
        <path d="M36 74h8v50h-8z" fill="#3a3d49" stroke="#14151a" strokeWidth="2" />
        <path d="M26 124h28l4 8H22Z" fill="#2d2f38" stroke="#14151a" strokeWidth="2" />
        <circle cx="40" cy="40" r="35" fill="#2a2f5a" stroke="#14151a" strokeWidth="2.5" />
        <circle cx="40" cy="40" r="30" fill="#fff9e6" stroke="#d6b84a" strokeWidth="4" />
        <g stroke="#2a2f5a" strokeWidth="2.2">
          {Array.from({ length: 12 }, (_, index) => <path key={index} transform={`rotate(${index * 30} 40 40)`} d="M40 13v5" />)}
        </g>
        <path d="M40 40V18M40 40V24" stroke="#2a2f5a" strokeWidth="3.4" />
        <circle cx="40" cy="40" r="3.5" fill="#d9443f" />
        <path d="M40 2l3 4h-6Z" fill="#f4b41a" />
        <g className="garden-sparkle" fill="#ffd447">
          {[[8, 8, 5], [72, 14, 4], [66, 64, 3.5]].map(([x, y, r]) =>
            <path key={x} transform={`translate(${x} ${y})`} d={`M0 ${-r}Q1 -1 ${r} 0Q1 1 0 ${r}Q-1 1 ${-r} 0Q-1 -1 0 ${-r}Z`} />)}
        </g>
      </Art>
    )
    case 'partyballoons': return (
      <Art item={item} viewBox="0 0 90 148">
        <path d="M24 70Q40 104 45 128M66 62Q52 100 45 128M45 92V128" stroke="#8a8fa8" strokeWidth="1.4" fill="none" />
        <path d="M45 128q-14 8-10 16M45 128q12 6 14 16" stroke="#ff7aa8" strokeWidth="2.4" fill="none" />
        <Balloon x={24} y={10} color="#f4c542" round turn={-8} />
        <Balloon x={66} y={4} color="#cfd8e3" round turn={8} />
        <Balloon x={45} y={30} color="#ff7aa8" round />
        <rect x="35" y="126" width="20" height="12" rx="2" fill="#2f4aa8" stroke="#1d2f6b" strokeWidth="1.5" />
      </Art>
    )
  }
}
