import { useLayoutEffect, useState, type CSSProperties, type RefObject } from 'react'

// Gold is always the player; the others keep their colour through the whole competition.
export const CONTESTANT_COLORS = ['#f4b41a', '#e0413f', '#3f72e0', '#35a862'] as const
export const PLACES = ['1st', '2nd', '3rd', '4th'] as const

// The points of a comic-book burst.
export const STAR = Array.from({ length: 20 }, (_, i) => {
  const radius = i % 2 ? 30 : i % 4 ? 48 : 42
  const angle = i * Math.PI / 10
  return `${Math.round(Math.cos(angle) * radius * 10) / 10},${Math.round(Math.sin(angle) * radius * 10) / 10}`
}).join(' ')

export const dp = (value: number) => Math.round(value * 100) / 100
export const lerp = (a: number, b: number, mix: number) => a + (b - a) * mix
export const vars = (style: Record<string, string | number>) => style as CSSProperties
export const pulse = (age: number, length: number) => age >= 0 && age < length ? Math.sin(Math.PI * age / length) : 0

export function useSize(ref: RefObject<HTMLElement | null>) {
  const [size, setSize] = useState({ width: 0, height: 0 })
  useLayoutEffect(() => {
    const node = ref.current
    if (!node) return
    const update = () => setSize(current => current.width === node.clientWidth && current.height === node.clientHeight
      ? current : { width: node.clientWidth, height: node.clientHeight })
    update()
    const observer = new ResizeObserver(update)
    observer.observe(node)
    return () => observer.disconnect()
  }, [ref])
  return size
}
