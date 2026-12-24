import { memo, useEffect, useMemo, useState, type ReactNode } from 'react'
import type { Sport } from '@/lib/garden-game'
import type { ObstacleKind } from '@/lib/garden-race'
import { ART_SIZE, CAVE, CLOUDS, HILLS, ObstacleArt, SharkArt, TREES, WALL } from './GardenRaceArt'
import { dp, vars } from './contest-shared'
import './GardenContest.css'

// Fish, bees and whirlpools move with time unless the player prefers reduced motion.
function useClock() {
  const [time, setTime] = useState(0)
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const begin = performance.now()
    const timer = window.setInterval(() => setTime(performance.now() - begin), 66)
    return () => window.clearInterval(timer)
  }, [])
  return time
}

type PropProps = { left: number; bottom: string; scale?: number; flip?: boolean }

// A strip of scenery along the top or bottom edge. It is repeated across the screen rather than stretched, so wide screens keep the proportions.
function Row({ viewBox, edge, height, children }: { viewBox: string; edge: 'top' | 'bottom'; height: string; children: ReactNode }) {
  const [, , width, tall] = viewBox.split(' ').map(Number)
  return <div className="contest-row" style={{ [edge]: edge === 'bottom' ? 'var(--row-bottom, 0px)' : 0, height }}>
    {Array.from({ length: 4 }, (_, index) =>
      <svg key={index} viewBox={viewBox} preserveAspectRatio="none" style={{ aspectRatio: `${width} / ${tall}` }}>{children}</svg>)}
  </div>
}

// Hazard artwork is sized in units of one fifth of the animal's width, so it keeps its proportions on every screen.
function Hazard({ kind, left, bottom, scale = 1, flip, time }: PropProps & { kind: Exclude<ObstacleKind, 'shark' | 'rockslide' | 'snowfall'>; time: number }) {
  const [w, h] = ART_SIZE[kind]
  return <div className="contest-prop" style={vars({
    left: `${left}%`, bottom, width: `calc(var(--u) * ${dp(w * scale)})`, aspectRatio: `${w} / ${h}`, scale: flip ? '-1 1' : '1 1',
  })}>
    <ObstacleArt kind={kind} state={{ time, age: -1000, hit: false, scatter: 0 }} width="100%" height="100%" />
  </div>
}

function Shark({ left, bottom, scale = 1, flip, time }: PropProps & { time: number }) {
  return <div className="contest-prop" style={vars({
    left: `${left}%`, bottom, width: `calc(var(--u) * ${dp(4.6 * scale)})`, aspectRatio: '92 / 44', scale: flip ? '-1 1' : '1 1',
  })}>
    <SharkArt time={time} bite={0.25 + 0.2 * Math.sin(time / 600)} snap={false} width="100%" height="100%" />
  </div>
}

function Racing({ time, calm }: { time: number; calm?: boolean }) {
  return <>
    <Row viewBox="0 0 600 80" edge="top" height="30%">{CLOUDS}</Row>
    <div style={vars({ '--row-bottom': 'var(--ground)' })}>
      <Row viewBox="0 0 600 60" edge="bottom" height="26%">{HILLS}</Row>
      <Row viewBox="0 -20 800 120" edge="bottom" height="34%">{TREES}</Row>
    </div>
    <div className="contest-ground"><i /><b /></div>
    {!calm && <>
      <Hazard kind="thorns" left={22} bottom="calc(var(--ground) * 0.62)" scale={0.9} time={time} />
      <Hazard kind="hurdle" left={9} bottom="calc(var(--ground) * 0.12)" scale={1.25} time={time} />
      <Hazard kind="log" left={91} bottom="calc(var(--ground) * 0.1)" scale={1.3} time={time} />
      <Hazard kind="bees" left={80} bottom="calc(var(--ground) + 12cqh)" scale={0.9} time={time} />
    </>}
  </>
}

const BUBBLES = Array.from({ length: 16 }, (_, index) => ({
  x: (index * 37 + 11) % 97, size: 0.35 + ((index * 53) % 70) / 100, duration: 7 + (index * 31) % 8, delay: -((index * 17) % 11),
}))

function Swimming({ time, calm }: { time: number; calm?: boolean }) {
  return <>
    <Row viewBox="0 0 800 400" edge="top" height="100%">{CAVE.rays}</Row>
    <Row viewBox="0 0 800 130" edge="top" height="18%">{CAVE.farTop}</Row>
    <Row viewBox="0 0 800 130" edge="bottom" height="18%">{CAVE.farBottom}</Row>
    <Row viewBox="0 0 800 190" edge="top" height="25%">{CAVE.nearTop}</Row>
    <Row viewBox="0 0 800 190" edge="bottom" height="25%">{CAVE.nearBottom}</Row>
    {BUBBLES.map(({ x, size, duration, delay }) => <i key={x} className="contest-bubble"
      style={vars({ '--x': `${x}%`, '--size': `${size}rem`, '--duration': `${duration}s`, '--delay': `${delay}s` })} />)}
    {!calm && <>
      <Hazard kind="fish" left={13} bottom="40cqh" scale={1.5} time={time} />
      <Hazard kind="whirlpool" left={90} bottom="22cqh" scale={0.8} time={time} />
      <Shark left={82} bottom="64cqh" scale={0.75} time={time} />
    </>}
  </>
}

const FLAKES = Array.from({ length: 22 }, (_, index) => ({
  x: (index * 43 + 7) % 99, size: 0.18 + ((index * 29) % 40) / 100, duration: 6 + (index * 19) % 7, delay: -((index * 13) % 9),
}))

function Climbing({ time, calm }: { time: number; calm?: boolean }) {
  return <>
    <div className="contest-peaks" data-far />
    <div className="contest-peaks" />
    {FLAKES.map(({ x, size, duration, delay }) => <i key={x} className="contest-flake"
      style={vars({ '--x': `${x}%`, '--size': `${size}rem`, '--duration': `${duration}s`, '--delay': `${delay}s` })} />)}
    <div className="contest-ground">
      <svg className="contest-wall" aria-hidden="true">
        <defs><pattern id="contest-wall" width="300" height="248" viewBox="0 0 400 330" patternUnits="userSpaceOnUse">{WALL}</pattern></defs>
        <rect width="100%" height="100%" fill="url(#contest-wall)" />
      </svg>
      <b className="contest-ledge" />
    </div>
    {!calm && <>
      <Hazard kind="rock" left={86} bottom="calc(var(--ground) + 22cqh)" scale={0.8} time={time} />
      <Hazard kind="rock" left={93} bottom="calc(var(--ground) + 34cqh)" scale={0.55} time={time} flip />
      <Hazard kind="rock" left={14} bottom="calc(var(--ground) + 4cqh)" scale={1.2} time={time} />
      <Hazard kind="drift" left={90} bottom="calc(var(--ground) - 1.4rem)" scale={1.3} time={time} />
    </>}
  </>
}

const seeded = (seed: number) => {
  let state = seed
  return () => (state = (state * 16807) % 2147483647) / 2147483647
}
const CROWD_COLORS = ['#e0413f', '#3f72e0', '#f4b41a', '#35a862', '#b455d6', '#ff8a3d']

function Crowd() {
  const rows = useMemo(() => {
    const random = seeded(7)
    // 27 spectators per 360-wide tile. Staggered rows put one on the tile edge, so it is drawn at both ends and the repeats join up.
    const step = 360 / 27
    return [[108, 0.5], [78, 0.62], [48, 0.76], [18, 0.9]].flatMap(([y, shade], row) =>
      Array.from({ length: 27 }, (_, index) => {
        const color = CROWD_COLORS[Math.floor(random() * CROWD_COLORS.length)]
        const waves = random() < 0.16
        const xs = row % 2 ? (index ? [index * step] : [0, 360]) : [(index + 0.5) * step]
        return xs.map(x => <g key={`${row}-${index}-${x}`} transform={`translate(${dp(x)} ${y})`} opacity={shade}>
          <rect x="-5.5" y="-1" width="11" height="12" rx="4" fill={color} />
          <circle cy="-6" r="5" fill="#e3b78f" />
          {waves && <path d="M-5 2L-9 -11M5 2L9 -11" stroke="#e3b78f" strokeWidth="2.6" strokeLinecap="round" />}
        </g>)
      }))
  }, [])
  return <div style={vars({ '--row-bottom': 'calc(var(--ground) + 4cqh)' })}>
    <Row viewBox="0 0 360 130" edge="bottom" height="42%">{rows}</Row>
  </div>
}

function Fighting() {
  return <>
    <svg className="contest-layer" viewBox="0 0 100 100" preserveAspectRatio="none" style={{ top: 0, height: '100%' }}>
      <defs>
        <linearGradient id="contest-beam" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff6c4" stopOpacity=".5" /><stop offset="1" stopColor="#fff6c4" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d="M16 0H26L56 88H4Z" fill="url(#contest-beam)" />
      <path d="M74 0H84L96 88H44Z" fill="url(#contest-beam)" />
    </svg>
    <Crowd />
    <svg className="contest-layer" viewBox="0 0 100 40" preserveAspectRatio="none" style={{ bottom: 'var(--ground)', height: '22%' }}>
      <g fill="none" strokeLinecap="round" strokeWidth="6" vectorEffect="non-scaling-stroke">
        <path d="M3 8H97" stroke="#e0413f" vectorEffect="non-scaling-stroke" />
        <path d="M3 20H97" stroke="#f6f6f6" vectorEffect="non-scaling-stroke" />
        <path d="M3 32H97" stroke="#3f72e0" vectorEffect="non-scaling-stroke" />
      </g>
    </svg>
    <i className="contest-post" data-side="left" /><i className="contest-post" data-side="right" />
    <div className="contest-ground"><b /></div>
  </>
}

// What the Garden's competition screen looks like behind the animal, chosen by the day's sport. A calm scene leaves out the hazards.
export const ContestScene = memo(function ContestScene({ sport, calm }: { sport: Sport; calm?: boolean }) {
  const time = useClock()
  return <div className="contest-scene" data-sport={sport} aria-hidden="true">
    {sport === 'Racing' ? <Racing time={time} calm={calm} /> : sport === 'Swimming' ? <Swimming time={time} calm={calm} />
      : sport === 'Climbing' ? <Climbing time={time} calm={calm} /> : <Fighting />}
  </div>
})
