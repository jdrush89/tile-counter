import { useId, type CSSProperties, type ReactNode } from 'react'
import { SHOP, type Furniture } from '@/lib/garden-game'

const WOOD = '#b5794a'
const LIGHT_WOOD = '#c98b58'
const DARK_WOOD = '#6b4528'
const IRON = '#394746'
const STONE = '#77736b'

// Where each piece stands in the Garden (in screen widths of 100cqw) and its relative size, about a tenth of
// its width in cqw on mid-sized screens. Pieces keep a minimum size on phones so they stay in proportion with the animals.
const PLACES: Record<Furniture, readonly [left: number, size: number]> = {
  gnome: [20.5, 3],
  toadstool: [39.5, 4.5],
  sofa: [66, 10],
  rocker: [85, 5.5],
  birdbath: [97, 4.5],
  planter: [105, 6.5],
  cafe: [139, 7],
  wheelbarrow: [147.5, 7],
  haybale: [205.5, 6.5],
  lamp: [233, 2.4],
  swing: [240.5, 9],
  hammock: [261, 12],
  firepit: [308, 5.5],
  picnic: [319.5, 10],
  lounger: [335.5, 9],
}

export const FURNITURE_NOTES: Record<Furniture, string> = {
  gnome: 'Stands guard by the gate.',
  toadstool: 'A sturdy mushroom to perch on.',
  sofa: 'Room for a whole family to lounge.',
  rocker: 'A comfy seat by the rose arch.',
  birdbath: 'Animals perch on the rim.',
  planter: 'A box of blooms to stand in.',
  cafe: 'A shady table for afternoon tea.',
  wheelbarrow: 'Animals climb in to rest.',
  haybale: 'A soft bale to sit on.',
  lamp: 'Lights up at dusk.',
  swing: 'A bench swing beside the park bench.',
  hammock: 'Strung up in the forest.',
  firepit: 'Crackles near the tree house and glows at night.',
  picnic: 'A forest picnic spot by the lake.',
  lounger: 'Sunbathe on the lakeshore.',
}

export const furnitureSize = (item: Furniture) => PLACES[item][1]

export function furnitureStyle(item: Furniture): CSSProperties {
  const [left, size] = PLACES[item]
  return { left: `calc(${left}cqw + var(--garden-gate-room))`, width: `clamp(${size * 0.4}rem, ${size * 1.1}cqw, ${size * 0.95}rem)` }
}

// An invisible block from a seat's top down to the ground, measured by the Garden so animals can climb up and sit.
export function Seat({ x, y, width, height }: { x: number; y: number; width: number; height: number }) {
  return <rect data-garden-seat="1" x={x} y={y} width={width} height={height - y} fill="none" />
}

function Art({ item, viewBox, children }: { item: Furniture; viewBox: string; children: ReactNode }) {
  return (
    <svg viewBox={viewBox} aria-label={SHOP[item].name} role="img" strokeLinejoin="round" strokeLinecap="round">
      {children}
    </svg>
  )
}

export function Glow({ id, cx, cy, rx, ry, color }: { id: string; cx: number; cy: number; rx: number; ry: number; color: string }) {
  return <>
    <defs>
      <radialGradient id={id}>
        <stop offset="0" stopColor={color} stopOpacity="0.75" />
        <stop offset="1" stopColor={color} stopOpacity="0" />
      </radialGradient>
    </defs>
    <ellipse className="garden-glow" cx={cx} cy={cy} rx={rx} ry={ry} fill={`url(#${id})`} />
  </>
}

export function FurnitureArt({ item, seat = false }: { item: Furniture; seat?: boolean }) {
  const id = useId()
  switch (item) {
    case 'gnome': return (
      <Art item={item} viewBox="0 0 40 64">
        <ellipse cx="14" cy="60.5" rx="5.5" ry="3" fill="#5b3a24" />
        <ellipse cx="26" cy="60.5" rx="5.5" ry="3" fill="#5b3a24" />
        <path d="M9 59Q8 40 20 37q12 3 11 22Z" fill="#3f73b8" stroke="#24467a" strokeWidth="1.5" />
        <path d="M9.4 48h21.2v3.4H9.4z" fill="#4a3020" />
        <path d="M18 48.2h4v3h-4z" fill="#f2c45a" />
        <circle cx="20" cy="28" r="6.5" fill="#f2c9a0" />
        <path d="M12.5 29q7.5 22 15 0q-3 4-7.5 4t-7.5-4Z" fill="#f6f3ec" stroke="#bdb5a5" strokeWidth="1" />
        <circle cx="17.2" cy="27" r="0.9" fill="#2a2a2a" />
        <circle cx="22.8" cy="27" r="0.9" fill="#2a2a2a" />
        <circle cx="20" cy="30.2" r="2.1" fill="#e8907a" />
        <path d="M11 25.5Q15 11 24 2q4 13 5.5 23.5Q20 28 11 25.5Z" fill="#d23b33" stroke="#8a221d" strokeWidth="1.5" />
      </Art>
    )
    case 'toadstool': return (
      <Art item={item} viewBox="0 0 60 50">
        <path d="M23 24Q21 38 19 49h22q-2-11-4-25Z" fill="#f3e6cc" stroke="#b39d7a" strokeWidth="1.5" />
        <path d="M2 24Q4 4 30 3q26 1 28 21-28 5-56 0Z" fill="#d8443b" stroke="#7d241f" strokeWidth="1.8" />
        <path d="M5 24q25 5 50 0" stroke="#f2dfc0" strokeWidth="2.4" fill="none" />
        <g fill="#fff6ea">
          <ellipse cx="18" cy="12" rx="4" ry="3" /><ellipse cx="33" cy="8" rx="3.5" ry="2.4" />
          <ellipse cx="45" cy="15" rx="4.2" ry="3" /><ellipse cx="9" cy="19" rx="2.2" ry="1.8" /><ellipse cx="29" cy="17" rx="2.4" ry="1.8" />
        </g>
        {seat && <Seat x={12} y={6} width={36} height={50} />}
      </Art>
    )
    case 'sofa': return (
      <Art item={item} viewBox="0 0 130 72">
        <path d="M14 62v9M116 62v9" stroke="#5b3a24" strokeWidth="4" />
        <rect x="12" y="6" width="106" height="40" rx="10" fill="#b98049" stroke={DARK_WOOD} strokeWidth="2.5" />
        <path d="M18 14h94M16 22h98M16 30h98M16 38h98" stroke="#8f5f31" strokeWidth="1.4" />
        <rect x="18" y="12" width="45" height="27" rx="7" fill="#4fb3a9" stroke="#2b7a73" strokeWidth="2" />
        <rect x="67" y="12" width="45" height="27" rx="7" fill="#4fb3a9" stroke="#2b7a73" strokeWidth="2" />
        <rect x="6" y="44" width="118" height="19" rx="4" fill="#a8743f" stroke={DARK_WOOD} strokeWidth="2.5" />
        <path d="M10 50h110M10 56h110" stroke="#8f5f31" strokeWidth="1.4" />
        <rect x="18" y="35" width="46" height="12" rx="4" fill="#5cc4b9" stroke="#2b7a73" strokeWidth="2" />
        <rect x="66" y="35" width="46" height="12" rx="4" fill="#5cc4b9" stroke="#2b7a73" strokeWidth="2" />
        <rect x="2" y="26" width="18" height="37" rx="7" fill="#b98049" stroke={DARK_WOOD} strokeWidth="2.5" />
        <rect x="110" y="26" width="18" height="37" rx="7" fill="#b98049" stroke={DARK_WOOD} strokeWidth="2.5" />
        {seat && <Seat x={18} y={35} width={94} height={72} />}
      </Art>
    )
    case 'rocker': return (
      <Art item={item} viewBox="0 0 70 92">
        <path d="M2 84q33 13 66-3" stroke={DARK_WOOD} strokeWidth="4" fill="none" />
        <path d="M13 86 15 52M55 84l-2-32" stroke="#8a5a36" strokeWidth="4" />
        <path d="M10 52 6 8q10-7 20 0l-4 44Z" fill={WOOD} stroke={DARK_WOOD} strokeWidth="2.5" />
        <path d="M11 14l1.5 34M16 11v38M21 14l-1.5 34" stroke="#8a5a36" strokeWidth="1.5" />
        <path d="M8 48h52v7H8z" fill={LIGHT_WOOD} stroke={DARK_WOOD} strokeWidth="2.5" />
        <path d="M23 41h33q3 0 3 3v4H21v-4q0-3 2-3Z" fill="#d9534f" stroke="#8e2c29" strokeWidth="1.6" />
        <path d="M28 41v7m8-7v7m8-7v7m8-7v7" stroke="#f5b5b0" strokeWidth="1.4" />
        <path d="M17 31h36v4H17z" fill={WOOD} stroke={DARK_WOOD} strokeWidth="2" />
        <path d="M51 35v13" stroke="#8a5a36" strokeWidth="3" />
        {seat && <Seat x={22} y={41} width={36} height={92} />}
      </Art>
    )
    case 'birdbath': return (
      <Art item={item} viewBox="0 0 60 70">
        <path d="M14 70h32l-3-7H17Z" fill="#a9a59c" stroke={STONE} strokeWidth="1.5" />
        <path d="M25 28q2 18-3 35h16q-5-17-3-35Z" fill="#c3bfb6" stroke={STONE} strokeWidth="1.5" />
        <path d="M3 13h54q-3 16-27 16T3 13Z" fill="#c9c5bc" stroke={STONE} strokeWidth="1.5" />
        <ellipse cx="30" cy="13.5" rx="25" ry="3.2" fill="#8fd3f0" stroke={STONE} strokeWidth="1.2" />
        <path d="M16 13h8m10 1h6" stroke="#e8f8ff" strokeWidth="1.2" />
        {seat && <Seat x={4} y={13} width={52} height={70} />}
      </Art>
    )
    case 'planter': return (
      <Art item={item} viewBox="0 0 100 64">
        <g stroke="#4f8f3a" strokeWidth="2.5" fill="none">
          <path d="M18 30V13M34 30V8M50 30V15M66 30V9M82 30V14" />
          <path d="M18 24q-6-2-8-7m24 10q6-3 8-8m8 8q-6-1-8-6m24 8q6-2 8-8m8 9q-5-1-7-5" />
        </g>
        {[[18, 12, '#ff7aa8'], [34, 7, '#ffd447'], [50, 14, '#9366de'], [66, 8, '#ff8a4c'], [82, 13, '#ff7aa8']].map(([x, y, color]) => (
          <g key={x}>
            <circle cx={x} cy={y} r="5" fill={color as string} stroke="#00000033" strokeWidth="1" />
            <circle cx={x} cy={y} r="1.8" fill="#fff2b0" />
          </g>
        ))}
        <path d="M6 32h88v24H6z" fill={WOOD} stroke={DARK_WOOD} strokeWidth="2.5" />
        <path d="M8 40h84M8 48h84" stroke="#9a6438" strokeWidth="1.5" />
        <path d="M3 28h94v6H3z" fill={LIGHT_WOOD} stroke={DARK_WOOD} strokeWidth="2.5" />
        <path d="M11 56v7M89 56v7" stroke={DARK_WOOD} strokeWidth="4" />
        {seat && <Seat x={3} y={28} width={94} height={64} />}
      </Art>
    )
    case 'cafe': return (
      <Art item={item} viewBox="0 0 90 112">
        <defs><clipPath id={`${id}-canopy`}><path d="M4 30Q10 6 45 4q35 2 41 26Z" /></clipPath></defs>
        <path d="M45 6v88" stroke="#6b6f70" strokeWidth="2.5" />
        <path d="M4 30Q10 6 45 4q35 2 41 26Z" fill="#f6f1e7" />
        <path d="M45 3 4 30h10.25ZM45 3l-20.5 27h10.25ZM45 3v27h10.25ZM45 3l20.5 27h10.25Z" fill="#e4574a" clipPath={`url(#${id}-canopy)`} />
        <path d="M4 30Q10 6 45 4q35 2 41 26" fill="none" stroke="#9c3a2c" strokeWidth="2" />
        <path d="M4 30q5 5 10 0 5 5 10.5 0 5 5 10.5 0 5 5 10 0 5 5 10 0 5 5 10.5 0 5 5 10.5 0 5 5 10 0" fill="#f6f1e7" stroke="#9c3a2c" strokeWidth="1.5" />
        <circle cx="45" cy="3" r="2.2" fill="#6b6f70" />
        <path d="M54 61h7v4q0 2.4-3.5 2.4T54 65Z" fill="#fffaf0" stroke="#8a8274" strokeWidth="1" />
        <path d="M61 62.5q2.2 0 2.2 1.6T61 65.6" fill="none" stroke="#8a8274" strokeWidth="1" />
        <path d="M16 66h58v5H16z" fill="#e8e2d4" stroke="#7c7466" strokeWidth="1.8" />
        <path d="M43 71h4v31h-4z" fill="#6b6f70" />
        <path d="M33 102h24l3 9H30Z" fill="#4a4f50" stroke="#2f3335" strokeWidth="1.5" />
        {seat && <Seat x={16} y={66} width={58} height={112} />}
      </Art>
    )
    case 'wheelbarrow': return (
      <Art item={item} viewBox="0 0 100 62">
        <path d="M3 21l30 7" stroke={DARK_WOOD} strokeWidth="3.5" />
        <path d="M31 34l-4 24h6" stroke={IRON} strokeWidth="3.5" fill="none" />
        {[[34, 11, '#ff8a4c'], [46, 8, '#ffd447'], [60, 10, '#ff7aa8']].map(([x, y, color]) => (
          <circle key={x} cx={x} cy={y} r="4.6" fill={color as string} stroke="#00000033" strokeWidth="1" />
        ))}
        <path d="M27 12q4-6 8 0m18-1q5-6 9 0" stroke="#4f8f3a" strokeWidth="2.4" fill="none" />
        <path d="M16 14h66l-10 28H28Z" fill="#4f8fbf" stroke="#2b5577" strokeWidth="2.5" />
        <path d="M19 18h60" stroke="#8ec3e6" strokeWidth="2" />
        <path d="M66 40l8 10" stroke={IRON} strokeWidth="3.5" />
        <circle cx="74" cy="50" r="11" fill="#2f3a3c" />
        <circle cx="74" cy="50" r="5.5" fill="#9aa5a8" stroke="#2f3a3c" strokeWidth="1.5" />
        <path d="M74 44.5v11M68.5 50h11" stroke="#2f3a3c" strokeWidth="1.2" />
        {seat && <Seat x={17} y={14} width={64} height={62} />}
      </Art>
    )
    case 'haybale': return (
      <Art item={item} viewBox="0 0 90 54">
        <path d="M10 12l-2-4m6 4 1-5m19 5-1-4m22 4 2-5m12 5 3-4" stroke="#d1aa45" strokeWidth="1.8" />
        <rect x="3" y="12" width="84" height="41" rx="5" fill="#e3bd55" stroke="#a37b2c" strokeWidth="2.5" />
        <path d="M8 20q10 3 20-1m10 4q12 2 22-2m8 3q8 2 14-1M8 32q12 3 24 0m10 2q10 2 20-1m6 1q8 1 13-1M8 44q12 2 22 0m12 1q12 2 22-1" stroke="#c29a3c" strokeWidth="1.5" fill="none" />
        <path d="M27 12v41M63 12v41" stroke="#8b5a2b" strokeWidth="2.5" />
        {seat && <Seat x={4} y={12} width={82} height={54} />}
      </Art>
    )
    case 'lamp': return (
      <Art item={item} viewBox="0 0 30 120">
        <Glow id={`${id}-glow`} cx={15} cy={16} rx={15} ry={16} color="#ffd95a" />
        <path d="M7 120l2-8h12l2 8Z" fill="#2f3a3c" />
        <path d="M13.5 112V25h3v87Z" fill={IRON} />
        <path d="M11 44q4-3 8 0m-8 50q4-3 8 0" stroke={IRON} strokeWidth="2" fill="none" />
        <path d="M8 23h14v3H8z" fill="#2f3a3c" />
        <path className="garden-lamp-glass" d="M9.5 9h11l-1 14h-9Z" fill="#fff3c4" stroke="#2f3a3c" strokeWidth="1.5" />
        <path d="M15 9v14" stroke="#2f3a3c" strokeWidth="1" />
        <path d="M7 9.5 15 2l8 7.5Z" fill="#2f3a3c" />
        <circle cx="15" cy="1.8" r="1.3" fill="#2f3a3c" />
      </Art>
    )
    case 'swing': return (
      <Art item={item} viewBox="0 0 120 100">
        <path d="M6 99 20 6l14 93M86 99l14-93 14 93" stroke="#8a5a36" strokeWidth="5" fill="none" />
        <path d="M12 6h96" stroke={DARK_WOOD} strokeWidth="6" />
        <path d="M34 9v50M86 9v50" stroke="#c9b48a" strokeWidth="2" />
        <path d="M30 40h60v5H30zM30 46h60v5H30z" fill={WOOD} stroke={DARK_WOOD} strokeWidth="1.8" />
        <path d="M31 51v8M89 51v8" stroke={DARK_WOOD} strokeWidth="2.5" />
        <path d="M28 58h64v7H28z" fill={LIGHT_WOOD} stroke={DARK_WOOD} strokeWidth="2.2" />
        {seat && <Seat x={28} y={58} width={64} height={100} />}
      </Art>
    )
    case 'hammock': return (
      <Art item={item} viewBox="0 0 140 72">
        <path d="M6 70q64-12 128 0" stroke="#8a5a36" strokeWidth="5" fill="none" />
        <path d="M10 68 16 12m114 56-6-56" stroke="#8a5a36" strokeWidth="5" />
        <path d="M2 70h14m108 0h14" stroke={DARK_WOOD} strokeWidth="4" />
        <path d="M16 13l2 3m106-3-2 3" stroke="#c9b48a" strokeWidth="2" />
        <path d="M17 15q53 40 106 0-53 30-106 0Z" fill="#e4574a" />
        <path d="M17 15q53 45 106 0-53 40-106 0Z" fill="#f6d365" />
        <path d="M17 15q53 49 106 0-53 45-106 0Z" fill="#4fb3a9" />
        <path d="M17 15q53 49 106 0M17 15q53 30 106 0" fill="none" stroke="#7d2e22" strokeWidth="1.2" />
        {seat && <Seat x={46} y={31} width={48} height={72} />}
      </Art>
    )
    case 'firepit': return (
      <Art item={item} viewBox="0 0 70 46">
        <Glow id={`${id}-glow`} cx={35} cy={22} rx={35} ry={22} color="#ff9f1c" />
        <path d="M18 35 52 27M18 27l34 8" stroke={DARK_WOOD} strokeWidth="5" />
        <g className="garden-flame">
          <path d="M35 5q12 14 6 25 3-8-3-12 2 10-3 14-5-4-3-14-6 4-3 12-6-11 6-25Z" fill="#ff9f1c" />
          <path d="M35 15q6 10 2 17h-4q-4-7 2-17Z" fill="#ffd447" />
        </g>
        {[10, 23, 36, 49, 62].map(cx => <ellipse key={cx} cx={cx} cy={40} rx={7} ry={5.4} fill="#9aa0a3" stroke="#5f6669" strokeWidth="1.5" />)}
      </Art>
    )
    case 'picnic': return (
      <Art item={item} viewBox="0 0 130 70">
        <path d="M24 28 40 70M40 28 24 70M90 28l16 42M106 28 90 70" stroke="#8a5a36" strokeWidth="4" />
        <path d="M0 46h130v6H0z" fill={WOOD} stroke={DARK_WOOD} strokeWidth="2" />
        <path d="M8 22h114v6H8z" fill={LIGHT_WOOD} stroke={DARK_WOOD} strokeWidth="2" />
        <path d="M10 20h110v9H10z" fill="#fffaf0" />
        <path d={Array.from({ length: 11 }, (_, i) => `M${10 + i * 10} ${i % 2 ? 24.5 : 20}h5v4.5h-5z`).join('')} fill="#e4574a" />
        <path d="M10 20h110v9H10z" fill="none" stroke="#9c3a2c" strokeWidth="1.2" />
        <path d="M88 12h16l-2 8H90Z" fill={LIGHT_WOOD} stroke={DARK_WOOD} strokeWidth="1.5" />
        <path d="M90 12q6-8 12 0" fill="none" stroke={DARK_WOOD} strokeWidth="1.5" />
        {seat && <>
          <Seat x={0} y={46} width={130} height={70} />
          <Seat x={8} y={20} width={114} height={70} />
        </>}
      </Art>
    )
    case 'lounger': return (
      <Art item={item} viewBox="0 0 120 52">
        <path d="M14 34v16M78 34v16M104 22v28" stroke="#8a5a36" strokeWidth="3.5" />
        <path d="M6 33h76l28-26" stroke={DARK_WOOD} strokeWidth="4" fill="none" />
        <path d="M8 26h74v7H8z" fill="#f6f1e7" stroke="#8a5a36" strokeWidth="1.8" />
        <path d="M16 26h9v7h-9zM36 26h9v7h-9zM56 26h9v7h-9z" fill="#3e8fd1" />
        <path d="M82 26 106 4l6 6-24 23Z" fill="#f6f1e7" stroke="#8a5a36" strokeWidth="1.8" />
        <path d="m90 18.6 6-5.5 6 6.2-6 5.5Z" fill="#3e8fd1" />
        {seat && <Seat x={8} y={26} width={74} height={52} />}
      </Art>
    )
  }
}
