import type { ReactNode } from 'react'
import { Button } from '@/components/ui/button'
import { prize, SPORT_STATS, standings, STAT_LABELS, TIERS, type Competition } from '@/lib/garden-game'
import type { RenderAnimal } from './Garden'
import { ContestScene } from './GardenContestScene'
import { PLACES, vars } from './contest-shared'
import './GardenPodium.css'

const CONFETTI = ['#f4b41a', '#e0413f', '#3f72e0', '#35a862', '#b455d6', '#ff8a3d']
const PIECES = Array.from({ length: 18 }, (_, index) => ({
  x: (index * 37 + 11) % 97, delay: 1.4 + (index * 29) % 25 / 10, duration: 3 + (index * 7) % 20 / 10, color: CONFETTI[index % CONFETTI.length],
}))

// The end of every competition: the top three stand on a podium in front of the day's arena, with the player's own result underneath.
export function Podium({ result, renderAnimal, notes, onDone, children }: {
  result: Competition; renderAnimal: RenderAnimal; notes?: readonly string[]; onDone: () => void; children?: ReactNode
}) {
  const ranked = standings(result)
  const { place, coins } = prize(result)
  const fourth = ranked[3]
  return <div className="podium-screen" data-sport={result.sport}>
    <div className="contest-stage podium-stage" data-sport={result.sport}>
      <svg width="0" height="0" aria-hidden="true" focusable="false" style={{ position: 'absolute' }}>
        <filter id="podium-solid" colorInterpolationFilters="sRGB">
          <feComponentTransfer><feFuncA type="linear" slope="1.25" /></feComponentTransfer>
        </filter>
      </svg>
      <ContestScene sport={result.sport} calm />
      <p className="contest-pitch">Final standings</p>
      <div className="podium-confetti" aria-hidden="true">
        {PIECES.map(({ x, delay, duration, color }) => <i key={x}
          style={vars({ '--x': `${x}%`, '--delay': `${delay}s`, '--duration': `${duration}s`, '--color': color })} />)}
      </div>
      <ol className="podium" aria-label="Podium">
        {ranked.slice(0, 3).map(({ index, name, animalId, paletteId }, rank) =>
          <li key={index} data-place={rank + 1} data-you={index === 0 ? '' : undefined}>
            <span className="sr-only">{PLACES[rank]} place: </span>
            <span className="podium-tag">{name}{index === 0 && <em> (you)</em>}</span>
            <div className="podium-art" aria-hidden="true">
              <div className="podium-solid">{renderAnimal(animalId, 0, undefined, paletteId)}</div>
            </div>
            <div className="podium-block">
              <b className="podium-medal" aria-hidden="true">{rank + 1}</b>
              {notes?.[rank] && <span className="podium-note">{notes[rank]}</span>}
            </div>
          </li>)}
      </ol>
    </div>
    <section className="podium-panel" aria-label="Results">
      <div role="status" className="podium-summary" data-first={place === 1 ? '' : undefined}>
        <strong>{PLACES[place - 1]} place · +{coins} coins</strong>
        {place === 1 && <span>{TIERS[result.tier]} trophy earned{TIERS[result.tier + 1] && ` · ${TIERS[result.tier + 1]} unlocked`}</span>}
      </div>
      {fourth && <p className="podium-fourth">
        <b>{PLACES[3]}</b>
        <span className="podium-avatar" aria-hidden="true">{renderAnimal(fourth.animalId, 0, undefined, fourth.paletteId)}</span>
        <span className="podium-fourth-name">{fourth.name}{fourth.index === 0 && ' (you)'}</span>
        {notes?.[3] && <em>{notes[3]}</em>}
      </p>}
      <ul className="podium-xp">
        {SPORT_STATS[result.sport].map(key => <li key={key}>{STAT_LABELS[key]} <strong>+{result.xp[key]} XP</strong></li>)}
      </ul>
      {children}
      <Button autoFocus type="button" onClick={onDone}>Back to the garden</Button>
    </section>
  </div>
}
