import { memo, type CSSProperties, type ReactNode } from 'react'
import type { Competition } from '@/lib/garden-game'
import { HALF_PIPE, HALF_PIPE_DROP, halfPipeAt, SKATE_INTRO_MS, skaterAt, type SkateContest } from '@/lib/garden-skate'
import type { GardenRestPose, RenderAnimal } from './Garden'
import { CONTESTANT_COLORS as COLORS, dp, pulse, STAR, vars } from './contest-shared'
import './GardenSkate.css'

const BOARD_COLORS = ['#e0413f', '#3f72e0', '#35a862', '#f4b41a', '#b455d6', '#ff8a3d'] as const
export const boardColor = (key: string) => BOARD_COLORS[[...key].reduce((sum, char) => sum + char.charCodeAt(0), 0) % BOARD_COLORS.length]

// Side-on, with kicked-up ends. Its deck takes the colour it is given.
export function SkateBoard({ color = '#e0413f', className, style }: { color?: string; className?: string; style?: CSSProperties }) {
  return <svg className={className} style={style} viewBox="0 0 100 24" aria-hidden="true" focusable="false">
    <path d="M22 13h10l-2 4h-6zM68 13h10l-2 4h-6z" fill="#8d96a3" stroke="#4a515c" strokeWidth="1.2" strokeLinejoin="round" />
    <path d="M3 4Q6 11 15 11H85Q94 11 97 4" fill="none" stroke="#2b2230" strokeWidth="6.5" strokeLinecap="round" />
    <path d="M3 4Q6 11 15 11H85Q94 11 97 4" fill="none" stroke={color} strokeWidth="4" strokeLinecap="round" />
    <circle cx="27" cy="19" r="4.3" fill="#f6f0dc" stroke="#4a515c" strokeWidth="1.4" />
    <circle cx="73" cy="19" r="4.3" fill="#f6f0dc" stroke="#4a515c" strokeWidth="1.4" />
  </svg>
}

const W = 400
const LIP = HALF_PIPE.deck * W
const BOTTOM = (HALF_PIPE.deck + HALF_PIPE_DROP) * W
const R = HALF_PIPE.radius * W
const DECK = HALF_PIPE.height * W
const n = (value: number) => Math.round(value * 100) / 100
const SIDES = `M0 ${DECK}V0H${n(LIP)}A${n(R)} ${n(R)} 0 0 0 ${n(BOTTOM)} ${DECK}ZM${W} ${DECK}V0H${n(W - LIP)}A${n(R)} ${n(R)} 0 0 1 ${n(W - BOTTOM)} ${DECK}Z`
const SURFACE = `M0 0H${n(LIP)}A${n(R)} ${n(R)} 0 0 0 ${n(BOTTOM)} ${DECK}H${n(W - BOTTOM)}A${n(R)} ${n(R)} 0 0 0 ${n(W - LIP)} 0H${W}`
// The viewBox that fits the pipe with its deck rails: x runs 0 to 400 and the flat bottom sits on y = 90.
export const HALF_PIPE_VIEWBOX = `0 -34 ${W} ${DECK + 34}`

// The half-pipe's drawing in its own units, shared by the Garden's skate park and the competition.
export function HalfPipeArt({ id }: { id: string }) {
  return <g className="half-pipe">
    <clipPath id={`${id}-sides`}><path d={SIDES} /></clipPath>
    <path className="half-pipe-side" d={SIDES} />
    <g clipPath={`url(#${id}-sides)`}>
      <path className="half-pipe-studs" d="M12 0V90M40 30V90M68 60V90M332 60V90M360 30V90M388 0V90M0 44H120M280 44H400" />
      <path className="half-pipe-paint" data-tone="pink" d="M2 56q14-16 30-4t24 2q6 16-8 24T14 84Q-2 78 2 56Z" />
      <path className="half-pipe-paint" data-tone="blue" d="M330 58q18-14 36-2t28 6v24H334q-14-10-4-28Z" />
      <text className="half-pipe-tag" x="6" y="70" transform="rotate(-6 6 70)">SK8</text>
      <path className="half-pipe-paint" data-tone="yellow" d="M352 20l5 11 12 1-9 8 3 12-11-6-10 6 3-12-9-8 12-1z" />
    </g>
    <path className="half-pipe-edge" d={SIDES} />
    <path className="half-pipe-surface" d={SURFACE} />
    <path className="half-pipe-rail" d="M3 0V-28M27 0V-28M1 -28H29M3 -14H27M373 0V-28M397 0V-28M371 -28H399M373 -14H397" />
    <circle className="half-pipe-coping" cx={n(LIP)} cy="0" r="4" />
    <circle className="half-pipe-coping" cx={n(W - LIP)} cy="0" r="4" />
  </g>
}

const Sprite = memo(function Sprite({ render, animalId, phase, pose, paletteId }: {
  render: RenderAnimal; animalId: number; phase: number; pose?: GardenRestPose; paletteId?: number
}) {
  return <>{render(animalId, phase, pose, paletteId)}</>
})

// The arena is 100 wide; the pipe spans 5 to 95 with its flat bottom on the ground line.
const ARENA_HEIGHT = 68
const GROUND = 58
const PIPE_LEFT = 5
const PIPE_WIDTH = 90
const place = (share: number, lift: number) => ({
  x: PIPE_LEFT + share * PIPE_WIDTH,
  y: GROUND - (halfPipeAt(share).height + lift) * PIPE_WIDTH,
})
const CROWD = ['#e0413f', '#3f72e0', '#f4b41a', '#35a862', '#b455d6', '#ff8a3d']
// The stands run past both sides of the arena, so wide screens see a full crowd.
const FANS = Array.from({ length: 114 }, (_, index) => ({
  x: (index % 57 - 13) * 3.2 + (index >= 57 ? 1.6 : 0.4), y: index >= 57 ? 31 : 27.6, color: CROWD[(index * 7 + (index >> 3)) % CROWD.length],
}))

const VIEW = `0 0 100 ${ARENA_HEIGHT}`

const Backdrop = memo(function Backdrop() {
  return <svg className="skate-layer" viewBox={VIEW} aria-hidden="true">
    <path className="skate-city" d="M-40 40V22h8v-6h7v10h6V12h9v14h5v-8h8v22ZM8 40V18h7v-5h6v9h5v-7h9v25ZM38 40V20h6v-8h8v6h6v-4h8v26ZM70 40V16h9v8h6V10h8v14h6v-6h7v22ZM106 40V19h8v-6h9v27Z" />
    <path className="skate-banner-rope" d="M18 3Q50 8 82 3" />
    <g className="skate-banner">
      <path d="M30 4.6h40l-1.5 3 1.5 3H30l1.5-3z" />
      <text x="50" y="9.1">SKATE JAM</text>
    </g>
    <rect className="skate-stands" x="-40" y="25.5" width="180" height="14" />
  </svg>
})

// Only the fans jump when they cheer; the pipe the riders follow stays put.
const Crowd = memo(function Crowd() {
  return <svg className="skate-layer" viewBox={VIEW} aria-hidden="true">
    {FANS.map(({ x, y, color }, index) => <g key={index} transform={`translate(${dp(x)} ${y})`}>
      <rect x="-1.1" y="0.6" width="2.2" height="2.4" rx="0.8" fill={color} />
      <circle r="1" fill="#e3b78f" />
    </g>)}
  </svg>
})

const Ground = memo(function Ground() {
  return <svg className="skate-layer" viewBox={VIEW} aria-hidden="true">
    <path className="skate-fence" d="M-40 34H140M-40 39.5H140" />
    <rect className="skate-concrete" x="-40" y={GROUND - 0.4} width="180" height="200" />
    <path className="skate-joints" d={`M-40 ${GROUND + 3.5}H140M12 ${GROUND}l-3 10M38 ${GROUND}l-2 10M64 ${GROUND}l2 10M90 ${GROUND}l3 10`} />
    <g transform={`translate(${PIPE_LEFT} ${GROUND - DECK * PIPE_WIDTH / W}) scale(${PIPE_WIDTH / W})`}><HalfPipeArt id="skate-arena" /></g>
  </svg>
})

// Four animals take turns in the half-pipe, two airs each, while the judges' scores go up on the board.
export function SkateArena({ result, contest, renderAnimal, elapsed }: {
  result: Competition; contest: SkateContest; renderAnimal: RenderAnimal; elapsed: number
}) {
  const time = Math.max(0, Math.min(elapsed, contest.duration))
  const run = time < contest.finale ? contest.runs.filter(other => time >= other.start).at(-1) : undefined
  const frame = run && skaterAt(run, time)
  const entry = run && result.field[run.skater]
  const scored = contest.runs.filter(other => time >= other.end + 150)
  const latest = scored.at(-1)
  const winner = result.field[contest.winner]

  const banner = time < SKATE_INTRO_MS ? { text: 'Skate jam!', age: time, kind: 'ready' }
    : time >= contest.finale ? { text: `${winner.name} wins!`, age: time - contest.finale, kind: 'win' } : undefined
  const announcement = time >= contest.finale ? `${winner.name} wins the skate jam.`
    : latest ? `${result.field[latest.skater].name} scored ${latest.score.toFixed(1)}${latest.bail !== undefined ? ' after a bail' : ''}.`
      : entry ? `${entry.name} drops in.` : ''

  let rider: ReactNode = null
  let effects: ReactNode = null
  if (run && frame && entry) {
    const at = place(frame.share, frame.lift)
    const tilt = -frame.angle * 180 / Math.PI
    rider = <div className="skate-rider" data-fallen={frame.fallen || undefined}
      style={vars({ left: `${dp(at.x)}cqw`, top: `${dp(at.y)}cqw`, rotate: `${dp(tilt)}deg`, '--mark': COLORS[run.skater] })}>
      <div className="skate-marker">{run.skater === 0 && <b>YOU</b>}<i /></div>
      <div className="skate-body" style={{ rotate: `${dp(frame.roll)}deg` }}>
        <div className="skate-pose" style={{ scale: `${dp(frame.facing)} ${frame.crouch ? 0.88 : 1}` }}>
          <Sprite render={renderAnimal} animalId={entry.animalId} paletteId={entry.paletteId} phase={0} pose={frame.fallen ? 'sleep' : undefined} />
        </div>
        {!frame.board && <SkateBoard className="skate-board" color={COLORS[run.skater]} style={{ scale: `1 ${dp(frame.flip)}` }} />}
      </div>
    </div>
    const board = frame.board && place(frame.board.share, frame.board.lift)
    const trickAge = frame.trick ? time - (run.bail ?? 0) : 0
    effects = <>
      {board && <SkateBoard className="skate-loose-board" color={COLORS[run.skater]}
        style={vars({ left: `${dp(board.x)}cqw`, top: `${dp(board.y)}cqw`, rotate: `${dp(frame.board!.spin)}deg` })} />}
      {frame.trick && <span className="skate-burst" data-bail={frame.trick === 'Bail!' || undefined}
        style={vars({ left: `${dp(at.x)}cqw`, top: `${dp(Math.max(9, at.y - 17))}cqw`, rotate: `${frame.trick === 'Bail!' ? -6 : 4}deg`,
          scale: dp(frame.trick === 'Bail!' ? 0.7 + 0.3 * Math.min(1, trickAge / 150) : 1) })}>
        <svg viewBox="-50 -50 100 100"><polygon points={STAR} /></svg>
        <b>{frame.trick}</b>
      </span>}
    </>
  }

  const cheer = Math.max(0, ...contest.runs.map(other => 1.2 * pulse(time - other.end, 600)), time >= contest.finale ? Math.abs(Math.sin((time - contest.finale) / 140)) : 0)
  return <div className="skate">
    <div className="skate-stage">
      <div className="skate-arena" aria-hidden="true" style={vars({ '--height': ARENA_HEIGHT })}>
        <Backdrop />
        <div className="skate-crowd-bounce" style={vars({ translate: `0 ${dp(-cheer * 0.6)}cqw` })}><Crowd /></div>
        <Ground />
        {rider}
        <div className="skate-effects">
          {effects}
          {latest && time < latest.end + 1400 && time < contest.finale && <div className="skate-score"
            style={vars({ opacity: dp(Math.min(1, (time - latest.end - 150) / 150, (latest.end + 1400 - time) / 250)) })}>
            <span>{result.field[latest.skater].name}</span>
            <b>{latest.score.toFixed(1)}</b>
          </div>}
          {time >= contest.finale && Array.from({ length: 28 }, (_, piece) => {
            const age = (time - contest.finale) / Math.max(1, contest.duration - contest.finale)
            return <i key={piece} className="skate-confetti" style={vars({
              left: `${(piece * 37 + 11) % 100}cqw`, top: `${dp(-4 + age * (ARENA_HEIGHT * 0.8 + (piece * 13) % 34))}cqw`,
              rotate: `${dp(age * 540 * (piece % 2 ? 1 : -1) + piece * 40)}deg`,
              background: COLORS[piece % 4], opacity: dp(Math.min(1, 3 * (1 - age))),
            })} />
          })}
          {banner && <div className="skate-banner-text" data-kind={banner.kind} style={vars({
            opacity: dp(banner.kind === 'ready' ? Math.min(1, banner.age / 120, (SKATE_INTRO_MS - banner.age) / 200) : Math.min(1, banner.age / 160)),
            scale: dp(0.6 + 0.4 * Math.min(1, banner.age / 200)),
          })}>{banner.text}</div>}
        </div>
      </div>
    </div>
    <ul className="contest-roster" aria-label="Skaters">
      {result.field.map((entry, index) => {
        const done = scored.find(other => other.skater === index)
        const up = run?.skater === index && !done
        return <li key={index} data-up={up || undefined} style={vars({ '--mark': COLORS[index] })}>
          <i aria-hidden="true" />
          <span>{entry.name}{index === 0 && <strong> (you)</strong>}</span>
          {done ? <em>{done.score.toFixed(1)}</em> : up && <em>Skating</em>}
        </li>
      })}
    </ul>
    <p className="sr-only" role="status">{announcement}</p>
  </div>
}
