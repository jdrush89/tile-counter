import { memo } from 'react'
import type { Weather } from '@/lib/garden-weather'
import { between, dp, Drifting, rnd, vars, type Drift } from './GardenHoliday'
import './GardenWeather.css'

// The gradients that cap the forest trees with snow.
export function SnowDefs() {
  return <svg width="0" height="0" className="garden-snow-defs" aria-hidden="true" focusable="false">
    {(['near', 'far'] as const).map(depth => (
      <linearGradient key={depth} id={depth === 'near' ? 'garden-snow-tree' : 'garden-snow-tree-far'} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#fff" /><stop offset=".2" stopColor="#f2f8fb" />
        <stop offset=".34" className={`garden-snow-${depth}`} /><stop offset="1" className={`garden-snow-${depth}`} />
      </linearGradient>
    ))}
  </svg>
}

// A ceiling of clouds, its lower edge a row of puffs of varying depth.
const puffs = (count: number, top: number, salt: number) => {
  const width = 800 / count
  return `M0 0H800V${top}` + Array.from({ length: count }, (_, index) =>
    `q${dp(-width / 2)} ${dp(between(index, salt, [14, 30]))} ${dp(-width)} ${dp(between(index, salt + 1, [-4, 4]))}`).join('') + 'Z'
}
const CLOUD_BACK = puffs(9, 52, 11)
const CLOUD_FRONT = puffs(13, 30, 21)
const BOLT = 'M26 0 10 66h13L4 150 36 54H22L34 0Z'

// Clouds that roll in for rain, storms and snow, and the storm's lightning, drawn behind the Garden.
export const WeatherSky = memo(function WeatherSky({ weather }: { weather: Weather }) {
  if (weather !== 'rainy' && weather !== 'stormy' && weather !== 'snowy') return null
  return <>
    <svg className="garden-overcast" viewBox="0 0 800 90" preserveAspectRatio="none" aria-hidden="true">
      <path className="garden-overcast-back" d={CLOUD_BACK} />
      <path className="garden-overcast-front" d={CLOUD_FRONT} />
    </svg>
    {weather === 'stormy' && <svg className="garden-bolt" viewBox="0 0 40 150" aria-hidden="true"><path d={BOLT} /></svg>}
  </>
})

type Rain = { count: number; seconds: readonly [number, number]; lean: number }
const RAIN: Partial<Record<Weather, Rain>> = {
  rainy: { count: 80, seconds: [0.6, 0.95], lean: 0.12 },
  stormy: { count: 140, seconds: [0.38, 0.6], lean: 0.32 },
}
const SNOW: Drift = { motion: 'fall', shape: 'dot', count: 90, colors: ['#ffffff'], size: [0.25, 0.75], seconds: [8, 16] }
const LEAVES: Drift = { motion: 'blow', shape: 'leaf', count: 16, colors: ['#6fae4a', '#a3c74a', '#c98a3a', '#8fbf5a'], size: [0.7, 1.2], seconds: [3.5, 6.5] }

// Rain, snow or wind blowing across the whole scene, in front of the animals.
export const GardenWeather = memo(function GardenWeather({ weather }: { weather: Weather }) {
  const rain = RAIN[weather]
  if (rain) return <div className="garden-rain" data-weather={weather} aria-hidden="true"
    style={vars({ '--lean': rain.lean, '--tilt': `${dp(Math.atan(rain.lean) * 180 / Math.PI)}deg` })}>
    {Array.from({ length: rain.count }, (_, index) => {
      const duration = between(index, 3, rain.seconds)
      return <i key={index} style={vars({
        '--x': `${dp(between(index, 1, [-2, 100 + rain.lean * 90]))}%`,
        '--y': `${dp(between(index, 2, [0, 95]))}%`,
        '--len': `${dp(between(index, 4, [0.8, 1.6]))}rem`,
        '--duration': `${dp(duration)}s`,
        '--delay': `${dp(-rnd(index, 5) * duration)}s`,
      })} />
    })}
    {Array.from({ length: 14 }, (_, index) => <s key={index} style={vars({
      '--x': `${dp(between(index, 8, [2, 98]))}%`,
      '--depth': dp(between(index, 9, [0.1, 0.85])),
      '--delay': `${dp(-rnd(index, 10) * 1.4)}s`,
    })} />)}
    {weather === 'stormy' && <b className="garden-flash" />}
  </div>
  if (weather === 'snowy') return <Drifting drift={SNOW} />
  if (weather === 'windy') return <>
    <Drifting drift={LEAVES} />
    <div className="garden-gusts" aria-hidden="true">
      {Array.from({ length: 9 }, (_, index) => <i key={index} style={vars({
        '--y': `${dp(between(index, 12, [8, 80]))}%`,
        '--len': `${dp(between(index, 13, [4, 9]))}rem`,
        '--duration': `${dp(between(index, 14, [2.2, 3.6]))}s`,
        '--delay': `${dp(-rnd(index, 15) * 3.6)}s`,
      })} />)}
    </div>
  </>
  return null
})
