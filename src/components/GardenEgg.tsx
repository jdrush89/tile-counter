import { useId, type CSSProperties } from 'react'
import { GARDEN_EGG_DESIGNS } from '@/lib/garden-eggs'

export function GardenEgg({ id }: { id: number }) {
  const clip = useId()
  const [shell, accent, shoulder, tilt, size, pattern] = GARDEN_EGG_DESIGNS[id]
  const shape = `M${32 + tilt} 5C${32 - shoulder} 5 ${32 - shoulder} 40 ${32 - shoulder} 55a${shoulder} 24 0 1 0 ${shoulder * 2} 0C${32 + shoulder} 38 ${43 + tilt} 5 ${32 + tilt} 5Z`
  return (
    <svg viewBox="0 0 64 84" className="garden-egg" aria-hidden="true"
      style={{ '--egg-shell': shell, '--egg-accent': accent, '--egg-size': size } as CSSProperties}>
      <defs><clipPath id={clip}><path d={shape} /></clipPath></defs>
      <path className="garden-egg-shell" d={shape} />
      <g clipPath={`url(#${clip})`}>
        <path className="garden-egg-shine" d="M18 40c1-10 5-19 11-24" />
        <path className="garden-egg-pattern" d={pattern} />
      </g>
    </svg>
  )
}
