import React, { useState, useRef, useEffect, useMemo } from 'react'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogDescription } from '@/components/ui/dialog'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger, DropdownMenuSeparator, DropdownMenuLabel } from '@/components/ui/dropdown-menu'
import { Plus, Trash, Minus, Check, PencilSimple, Lock, Megaphone, PersonSimpleTaiChi, CalendarBlank, CaretLeft, CaretRight, X, NotePencil, Trophy, CaretDown, CaretUp, Palette, GearSix, Sun, Moon, Camera, DownloadSimple, UploadSimple, FloppyDisk, Target, ChartLine, Plant } from '@phosphor-icons/react'
import { Textarea } from '@/components/ui/textarea'
import { motion, AnimatePresence } from 'framer-motion'
import { toast, Toaster } from 'sonner'
import { useIsMobile } from '@/hooks/use-mobile'
import { useStorage, useDeviceUserId } from '@/hooks/use-storage'
import { ScrollArea } from '@/components/ui/scroll-area'
import { DailyChallenge } from '@/DailyChallenge'
import { AccountDialog } from '@/components/AccountDialog'
import { SyncConflictDialog } from '@/components/SyncConflictDialog'
import { TallyGoalEditor, TallyGraph } from '@/components/TallyGoals'
import { useAuth } from '@/hooks/use-auth'
import { useAccountSync } from '@/hooks/use-account-sync'
import { supabase } from '@/lib/supabase'
import {
  DAILY_CHALLENGE_ATTEMPTS_KEY,
  type DailyChallengeAttempts,
} from '@/lib/daily-challenge-storage'
import type { Tally, TallyEvent, DailyTallyNote } from '@/lib/account-data'
import { applyHistoryEdits, getHistoryDateKey, searchHistory, type HistoryEdits } from '@/lib/history'
import { getGoal, getGoalTotals } from '@/lib/goals'
import { ANIMAL_OPTIONS, DAILY_ANIMALS, NO_ANIMAL, UNLOCKABLE_ANIMALS } from '@/lib/animals'
import { Garden, type GardenRestPose } from '@/components/Garden'
import { countingCoins, gardenProgress, mergeGameEvents, type GameEvent } from '@/lib/garden-game'
import type { GardenState } from '@/lib/garden'

const COLORS = [
  'oklch(0.65 0.2 250)',
  'oklch(0.65 0.2 150)',
  'oklch(0.65 0.2 30)',
  'oklch(0.65 0.2 330)',
  'oklch(0.65 0.2 200)',
  'oklch(0.65 0.2 80)',
]

function ColorPickerDialog({ 
  open, 
  onOpenChange, 
  currentColor, 
  onColorSelect 
}: { 
  open: boolean
  onOpenChange: (open: boolean) => void
  currentColor: string
  onColorSelect: (color: string) => void
}) {
  const parseOklch = (color: string) => {
    const match = color.match(/oklch\(([\d.]+)\s+([\d.]+)\s+([\d.]+)\)/)
    if (match) {
      return { l: parseFloat(match[1]), c: parseFloat(match[2]), h: parseFloat(match[3]) }
    }
    return { l: 0.65, c: 0.2, h: 250 }
  }

  const initialValues = parseOklch(currentColor)
  const [lightness, setLightness] = useState(initialValues.l)
  const [chroma, setChroma] = useState(initialValues.c)
  const [hue, setHue] = useState(initialValues.h)

  useEffect(() => {
    if (open) {
      const values = parseOklch(currentColor)
      setLightness(values.l)
      setChroma(values.c)
      setHue(values.h)
    }
  }, [open, currentColor])

  const previewColor = `oklch(${lightness} ${chroma} ${hue})`

  const hueGradient = Array.from({ length: 36 }, (_, i) => {
    const h = i * 10
    return `oklch(0.65 0.2 ${h})`
  }).join(', ')

  const chromaGradient = `oklch(${lightness} 0 ${hue}), oklch(${lightness} 0.15 ${hue}), oklch(${lightness} 0.3 ${hue})`
  const lightnessGradient = `oklch(0.3 ${chroma} ${hue}), oklch(0.5 ${chroma} ${hue}), oklch(0.7 ${chroma} ${hue}), oklch(0.9 ${chroma} ${hue})`

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Palette size={20} className="text-primary" weight="bold" />
            Custom Color
          </DialogTitle>
          <DialogDescription>
            Fine-tune your tile color with precision controls.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-6 pt-4">
          <div className="flex items-center justify-center">
            <div 
              className="w-24 h-24 rounded-2xl shadow-lg transition-colors duration-150"
              style={{ backgroundColor: previewColor }}
            />
          </div>

          <div className="space-y-4">
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="text-sm font-medium text-foreground">Hue</label>
                <span className="text-xs text-muted-foreground">{Math.round(hue)}°</span>
              </div>
              <div className="relative h-8 rounded-lg overflow-hidden">
                <div 
                  className="absolute inset-0"
                  style={{ background: `linear-gradient(to right, ${hueGradient})` }}
                />
                <input
                  type="range"
                  min="0"
                  max="360"
                  step="1"
                  value={hue}
                  onChange={(e) => setHue(parseFloat(e.target.value))}
                  className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                />
                <div 
                  className="absolute top-1/2 -translate-y-1/2 w-4 h-6 bg-white rounded border-2 border-foreground/30 shadow-md pointer-events-none"
                  style={{ left: `calc(${(hue / 360) * 100}% - 8px)` }}
                />
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="text-sm font-medium text-foreground">Saturation</label>
                <span className="text-xs text-muted-foreground">{Math.round(chroma * 100)}%</span>
              </div>
              <div className="relative h-8 rounded-lg overflow-hidden">
                <div 
                  className="absolute inset-0"
                  style={{ background: `linear-gradient(to right, ${chromaGradient})` }}
                />
                <input
                  type="range"
                  min="0.05"
                  max="0.3"
                  step="0.01"
                  value={chroma}
                  onChange={(e) => setChroma(parseFloat(e.target.value))}
                  className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                />
                <div 
                  className="absolute top-1/2 -translate-y-1/2 w-4 h-6 bg-white rounded border-2 border-foreground/30 shadow-md pointer-events-none"
                  style={{ left: `calc(${((chroma - 0.05) / 0.25) * 100}% - 8px)` }}
                />
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="text-sm font-medium text-foreground">Brightness</label>
                <span className="text-xs text-muted-foreground">{Math.round(lightness * 100)}%</span>
              </div>
              <div className="relative h-8 rounded-lg overflow-hidden">
                <div 
                  className="absolute inset-0"
                  style={{ background: `linear-gradient(to right, ${lightnessGradient})` }}
                />
                <input
                  type="range"
                  min="0.35"
                  max="0.85"
                  step="0.01"
                  value={lightness}
                  onChange={(e) => setLightness(parseFloat(e.target.value))}
                  className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                />
                <div 
                  className="absolute top-1/2 -translate-y-1/2 w-4 h-6 bg-white rounded border-2 border-foreground/30 shadow-md pointer-events-none"
                  style={{ left: `calc(${((lightness - 0.35) / 0.5) * 100}% - 8px)` }}
                />
              </div>
            </div>
          </div>

          <div className="space-y-2">
            <label className="text-sm font-medium text-foreground">Quick Presets</label>
            <div className="flex flex-wrap gap-2">
              {COLORS.map((color) => (
                <button
                  key={color}
                  onClick={() => {
                    const values = parseOklch(color)
                    setLightness(values.l)
                    setChroma(values.c)
                    setHue(values.h)
                  }}
                  className="w-8 h-8 rounded-full transition-all hover:scale-110"
                  style={{ backgroundColor: color }}
                />
              ))}
            </div>
          </div>

          <div className="flex justify-end gap-2">
            <Button
              variant="outline"
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>
            <Button 
              onClick={() => {
                onColorSelect(previewColor)
                onOpenChange(false)
              }}
            >
              Apply Color
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}

function AnimalPicker({ value, total, onSelect }: { value: number; total: number; onSelect: (id: number) => void }) {
  const [query, setQuery] = useState('')
  const [open, setOpen] = useState(false)
  const selection = ANIMAL_OPTIONS.find(animal => animal.id === value)
  const matches = ANIMAL_OPTIONS.filter(animal => animal.name.toLowerCase().includes(query.trim().toLowerCase()))

  return (
    <Dialog open={open} onOpenChange={next => { setOpen(next); setQuery('') }}>
      <DialogTrigger asChild>
        <Button type="button" variant="outline" aria-label={`Choose animal: ${selection?.name ?? 'Unknown animal'}`} className="w-full max-w-60">
          {selection?.name ?? 'Choose animal'} <CaretDown />
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Choose an animal</DialogTitle>
          <DialogDescription>Search the list, or choose No animal to turn off animations for this tile.</DialogDescription>
        </DialogHeader>
        <Input type="search" aria-label="Search animals" placeholder="Search animals" value={query} onChange={event => setQuery(event.target.value)} />
        {matches.length === 0 && <p role="status" className="text-sm text-muted-foreground">No matching animals.</p>}
        <ul className="max-h-[45dvh] space-y-1 overflow-y-auto">
          {matches.map(animal => (
            <li key={animal.id}>
              <Button type="button" variant="ghost" aria-pressed={value === animal.id} disabled={animal.unlockAt > total}
                className="w-full justify-start" onClick={() => { onSelect(animal.id); setOpen(false); setQuery('') }}>
                {animal.unlockAt > total && <Lock />}
                {animal.name}{animal.unlockAt > total && ` (${animal.unlockAt} tallies to unlock)`}
                {value === animal.id && <Check className="ml-auto" />}
              </Button>
            </li>
          ))}
        </ul>
      </DialogContent>
    </Dialog>
  )
}

type AnimalSpriteProps = { legPhase: number; seated?: boolean; sleeping?: boolean }

function SpriteEye({ cx, cy, r, ry, fill = 'oklch(0.25 0 0)', fillOpacity, sleeping }: {
  cx: string | number; cy: string | number; r: string | number; ry?: string
  fill?: string; fillOpacity?: string; sleeping?: boolean
}) {
  if (sleeping) {
    const half = Math.max(1.35, Number(r) * 1.2)
    return <path className="garden-eyelid" d={`M${Number(cx) - half} ${cy} q${half} ${half * 0.75} ${2 * half} 0`}
      fill="none" stroke={fill} strokeWidth={0.85} strokeLinecap="round" />
  }
  return ry === undefined
    ? <circle className="garden-eye" cx={cx} cy={cy} r={r} fill={fill} fillOpacity={fillOpacity} />
    : <ellipse className="garden-eye" cx={cx} cy={cy} rx={r} ry={ry} fill={fill} fillOpacity={fillOpacity} />
}

function SeatableSprite({ viewBox = '0 0 50 40', seat, children }: {
  viewBox?: string; seat?: string; children: React.ReactNode
}) {
  return (
    <svg viewBox={viewBox} preserveAspectRatio={seat ? 'xMidYMax meet' : undefined} className="w-full h-full">
      <g transform={seat}>{children}</g>
    </svg>
  )
}

function RunningDog({ legPhase, seated, sleeping }: AnimalSpriteProps) {
  const frontLegAngle = Math.sin(legPhase) * 35
  const backLegAngle = Math.sin(legPhase + Math.PI) * 35
  const tailWag = Math.sin(legPhase * 2) * 15
  
  return (
    <SeatableSprite seat={sleeping ? 'translate(0 11)' : seated ? 'translate(0 9) rotate(-24 23 23)' : undefined}>
      <ellipse cx="25" cy="20" rx="14" ry="9" fill="white" fillOpacity="0.9" />
      <g transform={sleeping ? 'translate(-1 7) rotate(12 38 15)' : undefined}>
        <circle cx="38" cy="15" r="7" fill="white" fillOpacity="0.9" />
        <ellipse cx="41" cy="14" rx="2.5" ry="3" fill="white" />
        <SpriteEye sleeping={sleeping} cx="40" cy="13" r="1.5" fillOpacity="0.7" />
        <ellipse cx="43" cy="16" rx="2" ry="1.5" fill="white" fillOpacity="0.7" />
        <path d="M35 9 Q38 4 36 8" stroke="white" strokeWidth="2" fill="none" strokeLinecap="round" />
        <path d="M38 8 Q42 3 40 7" stroke="white" strokeWidth="2" fill="none" strokeLinecap="round" />
      </g>
      <g transform={`rotate(${sleeping ? 90 : seated ? -30 : frontLegAngle}, 30, 26)`}>
        <line x1="30" y1="26" x2="30" y2="38" stroke="white" strokeWidth="3" strokeLinecap="round" />
      </g>
      <g transform={`rotate(${sleeping ? 85 : seated ? -20 : frontLegAngle - 20}, 34, 26)`}>
        <line x1="34" y1="26" x2="34" y2="38" stroke="white" strokeWidth="3" strokeLinecap="round" />
      </g>
      <g transform={`rotate(${sleeping ? -90 : seated ? -72 : backLegAngle}, 16, 26)`}>
        <line x1="16" y1="26" x2="16" y2="38" stroke="white" strokeWidth="3" strokeLinecap="round" />
      </g>
      <g transform={`rotate(${sleeping ? -86 : seated ? -65 : backLegAngle - 20}, 20, 26)`}>
        <line x1="20" y1="26" x2="20" y2="38" stroke="white" strokeWidth="3" strokeLinecap="round" />
      </g>
      <g transform={`rotate(${seated ? -65 : tailWag}, 11, 18)`}>
        <path d="M11 18 Q4 12 6 18" stroke="white" strokeWidth="3" fill="none" strokeLinecap="round" />
      </g>
    </SeatableSprite>
  )
}

function RunningCat({ legPhase, seated, sleeping }: AnimalSpriteProps) {
  const frontLegAngle = Math.sin(legPhase) * 30
  const backLegAngle = Math.sin(legPhase + Math.PI) * 30
  const tailCurve = Math.sin(legPhase) * 8
  
  return (
    <SeatableSprite seat={sleeping ? 'translate(0 10)' : seated ? 'translate(0 8.5) rotate(-27 24 24)' : undefined}>
      <ellipse cx="25" cy="22" rx="12" ry="8" fill="white" fillOpacity="0.9" />
      <g transform={sleeping ? 'translate(-2 8) rotate(8 38 16)' : undefined}>
        <circle cx="38" cy="16" r="6" fill="white" fillOpacity="0.9" />
        <path d="M33 12 L31 6 L35 11" fill="white" fillOpacity="0.9" />
        <path d="M41 10 L43 4 L38 9" fill="white" fillOpacity="0.9" />
        <SpriteEye sleeping={sleeping} cx="36" cy="15" r="1.2" fillOpacity="0.7" />
        <SpriteEye sleeping={sleeping} cx="40" cy="15" r="1.2" fillOpacity="0.7" />
        <ellipse cx="38" cy="18" rx="1.5" ry="1" fill="white" fillOpacity="0.6" />
        <line x1="42" y1="16" x2="48" y2="14" stroke="white" strokeWidth="1" strokeLinecap="round" />
        <line x1="42" y1="18" x2="48" y2="18" stroke="white" strokeWidth="1" strokeLinecap="round" />
        <line x1="34" y1="16" x2="28" y2="14" stroke="white" strokeWidth="1" strokeLinecap="round" />
        <line x1="34" y1="18" x2="28" y2="18" stroke="white" strokeWidth="1" strokeLinecap="round" />
      </g>
      <g transform={`rotate(${sleeping ? 90 : seated ? -31 : frontLegAngle}, 30, 28)`}>
        <line x1="30" y1="28" x2="30" y2="38" stroke="white" strokeWidth="2.5" strokeLinecap="round" />
      </g>
      <g transform={`rotate(${sleeping ? 88 : seated ? -22 : frontLegAngle - 15}, 33, 28)`}>
        <line x1="33" y1="28" x2="33" y2="38" stroke="white" strokeWidth="2.5" strokeLinecap="round" />
      </g>
      <g transform={`rotate(${sleeping ? -92 : seated ? -81 : backLegAngle}, 17, 28)`}>
        <line x1="17" y1="28" x2="17" y2="38" stroke="white" strokeWidth="2.5" strokeLinecap="round" />
      </g>
      <g transform={`rotate(${sleeping ? -88 : seated ? -71 : backLegAngle - 15}, 20, 28)`}>
        <line x1="20" y1="28" x2="20" y2="38" stroke="white" strokeWidth="2.5" strokeLinecap="round" />
      </g>
      <path d={`M13 20 Q${5 + tailCurve} 10 ${8 + tailCurve} 6`} transform={sleeping ? 'rotate(132 13 20)' : seated ? 'rotate(50 13 20)' : undefined} stroke="white" strokeWidth="2.5" fill="none" strokeLinecap="round" />
    </SeatableSprite>
  )
}

function RunningBunny({ legPhase, seated, sleeping }: AnimalSpriteProps) {
  const hop = Math.abs(Math.sin(legPhase)) * 4
  const earWiggle = Math.sin(legPhase * 2) * 8
  const legKick = Math.sin(legPhase) * 25
  
  return (
    <svg viewBox="0 0 50 40" className="w-full h-full">
      <g transform={sleeping ? 'translate(0 6)' : seated ? 'translate(0 4) rotate(-15 22 27)' : `translate(0, ${-hop})`}>
        <ellipse cx="22" cy="26" rx="10" ry="8" fill="white" fillOpacity="0.9" />
        <g transform={sleeping ? 'translate(0 8)' : undefined}>
          <circle cx="34" cy="20" r="6" fill="white" fillOpacity="0.9" />
          <g transform={`rotate(${sleeping ? -66 : earWiggle - 10}, 32, 20)`}>
            <ellipse cx="30" cy="8" rx="2.5" ry="8" fill="white" fillOpacity="0.9" />
            <ellipse cx="30" cy="8" rx="1.2" ry="5" fill="oklch(0.7 0.1 0)" fillOpacity="0.3" />
          </g>
          <g transform={`rotate(${sleeping ? -79 : -earWiggle + 10}, 36, 20)`}>
            <ellipse cx="38" cy="8" rx="2.5" ry="8" fill="white" fillOpacity="0.9" />
            <ellipse cx="38" cy="8" rx="1.2" ry="5" fill="oklch(0.7 0.1 0)" fillOpacity="0.3" />
          </g>
          <SpriteEye sleeping={sleeping} cx="32" cy="19" r="1.2" fillOpacity="0.7" />
          <SpriteEye sleeping={sleeping} cx="37" cy="19" r="1.2" fillOpacity="0.7" />
          <ellipse cx="34.5" cy="22" rx="1.5" ry="1" fill="white" fillOpacity="0.6" />
        </g>
        <circle cx="12" cy="26" r="4" fill="white" fillOpacity="0.9" />
        <g transform={`rotate(${sleeping ? 92 : seated ? -24 : legKick}, 28, 32)`}>
          <ellipse cx="28" cy="36" rx="2" ry="3" fill="white" fillOpacity="0.9" />
        </g>
        <g transform={`rotate(${sleeping ? -135 : seated ? -110 : -legKick}, 18, 32)`}>
          <ellipse cx="16" cy="36" rx="3" ry="2.5" fill="white" fillOpacity="0.9" />
        </g>
      </g>
    </svg>
  )
}

function RunningBird({ legPhase, seated, sleeping }: AnimalSpriteProps) {
  const wingFlap = Math.sin(legPhase * 2) * 25
  const bob = Math.sin(legPhase) * 2
  const legMove = Math.sin(legPhase) * 20
  
  return (
    <svg viewBox="0 0 50 40" className="w-full h-full">
      <g transform={`translate(0, ${sleeping ? 8 : seated ? 7 : bob})`}>
        <ellipse cx="25" cy="24" rx="10" ry="8" fill="white" fillOpacity="0.9" />
        <g transform={sleeping ? 'translate(-2 7) rotate(15 36 18)' : undefined}>
          <circle cx="36" cy="18" r="6" fill="white" fillOpacity="0.9" />
          <path d="M40 17 L48 16 L40 19 Z" fill="white" fillOpacity="0.8" />
          <SpriteEye sleeping={sleeping} cx="38" cy="16" r="1.5" fillOpacity="0.7" />
        </g>
        <g transform={sleeping ? 'translate(0 6) rotate(-8 25 20)' : `rotate(${seated ? -60 : -wingFlap}, 25, 20)`}>
          <ellipse cx="20" cy="14" rx="8" ry="4" fill="white" fillOpacity="0.85" />
        </g>
        <g transform={sleeping ? 'translate(-5 8) rotate(10 25 20)' : `rotate(${seated ? 85 : wingFlap}, 25, 20)`}>
          <ellipse cx="28" cy="14" rx="8" ry="4" fill="white" fillOpacity="0.7" />
        </g>
        <path d="M15 26 Q10 24 12 28" fill="white" fillOpacity="0.8" />
        <path d="M14 27 Q8 26 11 30" fill="white" fillOpacity="0.7" />
        <path d="M16 28 Q12 28 14 31" fill="white" fillOpacity="0.6" />
        <g transform={`rotate(${sleeping ? -119 : seated ? -109 : legMove}, 24, 30)`}>
          <line x1="24" y1="30" x2="22" y2="38" stroke="white" strokeWidth="1.5" strokeLinecap="round" />
          <path d="M22 38 L19 39 M22 38 L21 40" stroke="white" strokeWidth="1.5" strokeLinecap="round" />
        </g>
        <g transform={`rotate(${sleeping ? -120 : seated ? -112 : -legMove}, 28, 30)`}>
          <line x1="28" y1="30" x2="26" y2="38" stroke="white" strokeWidth="1.5" strokeLinecap="round" />
          <path d="M26 38 L23 39 M26 38 L25 40" stroke="white" strokeWidth="1.5" strokeLinecap="round" />
        </g>
      </g>
    </svg>
  )
}

function RunningSnake({ legPhase, seated, sleeping }: AnimalSpriteProps) {
  const wave1 = Math.sin(legPhase) * 3
  const wave2 = Math.sin(legPhase + 1) * 3
  const wave3 = Math.sin(legPhase + 2) * 3
  const tongueFlick = Math.sin(legPhase * 3) * 2
  const headPose = sleeping ? 'translate(-8 11)' : seated ? 'translate(-11 -4) rotate(-16 42 21)' : undefined
  
  return (
    <svg viewBox="0 0 50 40" className="w-full h-full">
      <path
        d={sleeping ? 'M8 34 Q12 27 24 30 Q31 34 23 36 Q13 39 9 34 Q6 27 16 28 Q27 29 34 33'
          : seated ? 'M8 32 Q12 25 24 28 Q33 30 24 34 Q13 39 9 32 Q6 27 16 26 Q30 28 31 17'
          : `M8 ${22 + wave1} Q16 ${18 + wave2} 24 ${22 + wave3} Q32 ${26 + wave1} 40 ${22 + wave2}`}
        stroke="white"
        strokeWidth="6"
        fill="none"
        strokeLinecap="round"
        opacity="0.9"
      />
      <g transform={headPose}>
        <circle cx="42" cy={21 + wave2} r="4" fill="white" fillOpacity="0.9" />
        <SpriteEye sleeping={sleeping} cx="40" cy={20 + wave2} r="1" fillOpacity="0.7" />
        <SpriteEye sleeping={sleeping} cx="44" cy={20 + wave2} r="1" fillOpacity="0.7" />
        {!sleeping && <path
          d={`M46 ${22 + wave2} L${48 + tongueFlick} ${21 + wave2} M${47 + tongueFlick} ${21 + wave2} L${49 + tongueFlick} ${20 + wave2} M${47 + tongueFlick} ${21 + wave2} L${49 + tongueFlick} ${23 + wave2}`}
          stroke="white"
          strokeWidth="1"
          fill="none"
          strokeLinecap="round"
          opacity="0.8"
        />}
      </g>
      <ellipse cx={seated ? 8 : 6} cy={sleeping ? 34 : seated ? 32 : 22 + wave1} rx="2" ry="1.5" fill="white" fillOpacity="0.8" />
    </svg>
  )
}

function RunningSnail({ legPhase, seated, sleeping }: AnimalSpriteProps) {
  const glide = Math.sin(legPhase * 0.8) * 1.2
  const bodyStretch = 1 + Math.sin(legPhase) * 0.025
  const eyeWiggle = Math.sin(legPhase * 1.5) * 7
  const shellRock = Math.sin(legPhase * 0.7) * 3

  return (
    <svg viewBox="0 0 50 40" className="w-full h-full">
      <g transform={sleeping ? 'translate(0 3.75)' : seated ? 'translate(0 3)' : `translate(0, ${glide}) scale(${bodyStretch}, 1)`}>
        <path
          d="M4 32 Q12 29 21 31 Q29 33 36 30 Q42 27 47 30 Q45 35 36 35 L10 35 Q5 35 4 32 Z"
          fill="white"
          fillOpacity="0.72"
        />
        <ellipse cx="38" cy="28" rx="8" ry="6" fill="white" fillOpacity="0.9" />
        <path
          d="M7 34 Q14 37 22 34 Q30 37 38 34"
          stroke="white"
          strokeWidth="1.5"
          strokeLinecap="round"
          fill="none"
          opacity="0.45"
        />
        <g transform={`rotate(${shellRock}, 23, 22)`}>
          <circle cx="23" cy="22" r="11" fill="white" fillOpacity="0.9" />
          <path
            d="M23 29 C15 29 14 18 21 16 C28 14 33 21 29 26 C26 30 20 27 21 23 C22 20 26 20 27 23"
            stroke="oklch(0.25 0 0)"
            strokeWidth="1.8"
            strokeLinecap="round"
            fill="none"
            opacity="0.28"
          />
          <path
            d="M14 24 Q17 15 26 12"
            stroke="white"
            strokeWidth="1.5"
            strokeLinecap="round"
            fill="none"
            opacity="0.55"
          />
        </g>
        <g transform={sleeping ? 'translate(3 14)' : `rotate(${seated ? -22 : eyeWiggle}, 36, 25)`}>
          <path d="M36 25 Q35 17 33 11" transform={sleeping ? 'translate(0 6) scale(1 0.45)' : undefined} stroke="white" strokeWidth="2" strokeLinecap="round" fill="none" opacity="0.9" />
          <circle cx="33" cy="10" r="2.4" fill="white" fillOpacity="0.95" />
          <SpriteEye sleeping={sleeping} cx="33" cy="10" r="1" fillOpacity="0.75" />
        </g>
        <g transform={sleeping ? 'translate(-2 14)' : `rotate(${seated ? -18 : -eyeWiggle}, 41, 25)`}>
          <path d="M41 25 Q42 17 44 11" transform={sleeping ? 'translate(0 6) scale(1 0.45)' : undefined} stroke="white" strokeWidth="2" strokeLinecap="round" fill="none" opacity="0.9" />
          <circle cx="44" cy="10" r="2.4" fill="white" fillOpacity="0.95" />
          <SpriteEye sleeping={sleeping} cx="44" cy="10" r="1" fillOpacity="0.75" />
        </g>
        <path
          d="M36 29 Q39 31 42 29"
          stroke="oklch(0.25 0 0)"
          strokeWidth="1.2"
          strokeLinecap="round"
          fill="none"
          opacity="0.45"
        />
        <circle cx="35" cy="27" r="1" fill="white" fillOpacity="0.55" />
        <circle cx="42" cy="27" r="1" fill="white" fillOpacity="0.55" />
      </g>
    </svg>
  )
}

function RunningGerm({ legPhase, seated, sleeping }: AnimalSpriteProps) {
  const pulse = 1 + Math.sin(legPhase * 2) * 0.04
  const wobble = Math.sin(legPhase) * 4

  return (
    <svg viewBox="0 0 50 40" className="w-full h-full">
      <g transform={sleeping ? 'translate(0 8.5)' : seated ? undefined : `translate(${wobble * 0.15}, 0) scale(${pulse}, ${pulse})`} style={{ transformOrigin: '25px 20px' }}>
        <circle cx="25" cy="20" r="10" fill="white" fillOpacity="0.92" />
        <SpriteEye sleeping={sleeping} cx="21" cy="17" r="2" fillOpacity="0.25" />
        <SpriteEye sleeping={sleeping} cx="29" cy="17" r="2" fillOpacity="0.25" />
        <circle cx="25" cy="24" r="2.5" fill="white" fillOpacity="0.55" />
        <g transform={`rotate(${sleeping ? 0 : seated ? 15 : wobble}, 25, 20)`}>
          <path d="M25 10 L25 3" stroke="white" strokeWidth="2.5" strokeLinecap="round" />
          <circle cx="25" cy="2" r="2" fill="white" fillOpacity="0.95" />
          <path d="M34 13 L40 7" stroke="white" strokeWidth="2.5" strokeLinecap="round" />
          <circle cx="41" cy="6" r="2" fill="white" fillOpacity="0.95" />
          <path d="M35 20 L44 20" stroke="white" strokeWidth="2.5" strokeLinecap="round" />
          <circle cx="46" cy="20" r="2" fill="white" fillOpacity="0.95" />
          <g transform={sleeping ? 'rotate(-15 25 20)' : undefined}>
            <path d="M34 27 L40 33" stroke="white" strokeWidth="2.5" strokeLinecap="round" />
            <circle cx="41" cy="34" r="2" fill="white" fillOpacity="0.95" />
          </g>
          <g transform={sleeping ? 'rotate(58 25 20)' : undefined}>
            <path d="M25 30 L25 37" stroke="white" strokeWidth="2.5" strokeLinecap="round" />
            <circle cx="25" cy="38" r="2" fill="white" fillOpacity="0.95" />
          </g>
          <g transform={sleeping ? 'rotate(27 25 20)' : undefined}>
            <path d="M16 27 L10 33" stroke="white" strokeWidth="2.5" strokeLinecap="round" />
            <circle cx="9" cy="34" r="2" fill="white" fillOpacity="0.95" />
          </g>
          <path d="M15 20 L6 20" stroke="white" strokeWidth="2.5" strokeLinecap="round" />
          <circle cx="4" cy="20" r="2" fill="white" fillOpacity="0.95" />
          <path d="M16 13 L10 7" stroke="white" strokeWidth="2.5" strokeLinecap="round" />
          <circle cx="9" cy="6" r="2" fill="white" fillOpacity="0.95" />
        </g>
      </g>
    </svg>
  )
}

function RunningBeer({ legPhase, seated, sleeping }: AnimalSpriteProps) {
  const armSwing = Math.sin(legPhase) * 18
  const legSwing = Math.sin(legPhase + Math.PI) * 22
  const foamBob = Math.abs(Math.sin(legPhase)) * 1

  return (
    <svg viewBox="0 0 50 40" className="w-full h-full">
      <g transform={sleeping ? 'translate(0 11) rotate(90 25 20)' : `translate(0, ${seated ? 6 : -foamBob})`}>
        <g transform={`rotate(${sleeping ? -78 : armSwing}, 16, 20)`}>
          <path d="M16 18 L8 24" stroke="white" strokeWidth="2.5" strokeLinecap="round" />
          <circle cx="7" cy="25" r="2" fill="white" fillOpacity="0.95" />
        </g>
        <g transform={sleeping ? 'translate(-3.25 0) rotate(82 34 20)' : `rotate(${-armSwing}, 34, 20)`}>
          <path d="M34 18 L42 24" stroke="white" strokeWidth="2.5" strokeLinecap="round" />
          <circle cx="43" cy="25" r="2" fill="white" fillOpacity="0.95" />
        </g>
        <path d="M17 10 L17 31 Q25 34 33 31 L33 10 Z" fill="white" fillOpacity="0.82" />
        <path d="M18 13 Q25 16 32 13 L32 18 Q25 21 18 18 Z" fill="white" fillOpacity="0.55" />
        <ellipse cx="25" cy="10" rx="9" ry="4" fill="white" fillOpacity="0.7" />
        <circle cx="19" cy="8" r="3" fill="white" fillOpacity="0.7" />
        <circle cx="24" cy="7" r="3.5" fill="white" fillOpacity="0.7" />
        <circle cx="30" cy="8" r="3" fill="white" fillOpacity="0.7" />
        <SpriteEye sleeping={sleeping} cx="22" cy="20" r="1.3" fillOpacity="0.7" />
        <SpriteEye sleeping={sleeping} cx="28" cy="20" r="1.3" fillOpacity="0.7" />
        <path d="M22 24 Q25 26 28 24" stroke="oklch(0.25 0 0)" strokeWidth="1.2" strokeLinecap="round" fill="none" opacity="0.55" />
        <g transform={`rotate(${sleeping ? -18 : seated ? 65 : legSwing}, 21, 31)`}>
          <line x1="21" y1="31" x2="19" y2="38" stroke="white" strokeWidth="2.5" strokeLinecap="round" />
          <ellipse cx="18" cy="38" rx="3" ry="1.5" fill="white" fillOpacity="0.95" />
        </g>
        <g transform={`rotate(${sleeping ? 18 : seated ? -65 : -legSwing}, 29, 31)`}>
          <line x1="29" y1="31" x2="31" y2="38" stroke="white" strokeWidth="2.5" strokeLinecap="round" />
          <ellipse cx="32" cy="38" rx="3" ry="1.5" fill="white" fillOpacity="0.95" />
        </g>
      </g>
    </svg>
  )
}

function RunningWalrus({ legPhase, seated, sleeping }: AnimalSpriteProps) {
  const flipperSwing = Math.sin(legPhase) * 12
  const bob = Math.sin(legPhase * 2) * 0.8

  return (
    <svg viewBox="0 0 50 40" className="w-full h-full">
      <g transform={sleeping ? 'translate(0 6)' : seated ? 'translate(0 2) rotate(-8 18 32)' : `translate(0, ${bob})`}>
        <path d="M12 28 Q5 26 3 31 Q5 34 12 33 Q7 36 11 37 Q18 37 21 31" transform={sleeping ? 'translate(0 -1) rotate(21 18 31)' : undefined} fill="white" fillOpacity="0.9" />
        <ellipse cx="22" cy="24" rx="15" ry="10" fill="white" fillOpacity="0.9" />
        <g transform={sleeping ? 'translate(0 -3) rotate(72 19 28)' : `rotate(${seated ? -23 : flipperSwing}, 19, 28)`}>
          <path d="M19 27 Q14 32 17 36 Q24 36 27 30 Z" fill="white" fillOpacity="0.8" />
        </g>
        <g transform={sleeping ? 'translate(0 3)' : undefined}>
          <circle cx="34" cy="19" r="9" fill="white" fillOpacity="0.9" />
          <path d="M29 14 L32 15 M36 15 L39 14" stroke="oklch(0.25 0 0)" strokeWidth="1.2" strokeLinecap="round" />
          <SpriteEye sleeping={sleeping} cx="31" cy="17" r="1.2" />
          <SpriteEye sleeping={sleeping} cx="37" cy="17" r="1.2" />
          <ellipse cx="34" cy="22" rx="6" ry="4" fill="white" fillOpacity="0.8" />
          <path d="M31 24 L32 32 L34 24 M35 24 L37 32 L38 24" transform={sleeping ? 'rotate(-59 34 24)' : undefined} fill="white" fillOpacity="0.7" />
          <ellipse cx="34" cy="21" rx="2" ry="1.2" fill="oklch(0.25 0 0)" />
          <path d="M32 25 Q34 23 36 25 M29 21 L23 19 M29 23 L23 23 M39 21 L45 19 M39 23 L45 23" stroke="oklch(0.25 0 0)" strokeWidth="0.9" strokeLinecap="round" fill="none" opacity="0.7" />
        </g>
      </g>
    </svg>
  )
}

function SwimmingBlobfish({ legPhase, seated, sleeping }: AnimalSpriteProps) {
  const tailWag = Math.sin(legPhase) * 18
  const bob = Math.sin(legPhase * 1.5) * 1.2

  return (
    <svg viewBox="0 0 50 40" className="w-full h-full">
      <g transform={`translate(0, ${sleeping ? 5.3 : seated ? 5 : bob})`}>
        <g transform={`rotate(${seated ? -15 : tailWag}, 14, 23)`}>
          <path d="M15 23 Q7 15 3 17 Q7 23 3 30 Q9 31 15 26 Z" fill="white" fillOpacity="0.8" />
        </g>
        <path d="M12 21 Q15 10 29 10 Q43 10 46 21 Q48 30 39 33 Q30 37 19 32 Q11 29 12 21 Z" fill="white" fillOpacity="0.9" />
        <path d="M17 25 Q15 32 22 32 Q25 31 26 28" fill="white" fillOpacity="0.8" />
        <ellipse cx="32" cy="21" rx="4" ry="5" fill="white" fillOpacity="0.8" />
        <SpriteEye sleeping={sleeping} cx="26" cy="17" r="1.5" />
        <SpriteEye sleeping={sleeping} cx="38" cy="17" r="1.5" />
        <path d="M27 29 Q32 25 38 29" stroke="oklch(0.25 0 0)" strokeWidth="1.5" strokeLinecap="round" fill="none" opacity="0.7" />
      </g>
    </svg>
  )
}

function RunningDice({ legPhase, seated, sleeping }: AnimalSpriteProps) {
  const swing = Math.sin(legPhase) * 22
  const bounce = Math.abs(Math.sin(legPhase)) * 1.5

  return (
    <svg viewBox="0 0 50 40" className="w-full h-full">
      <g transform={sleeping ? 'translate(0 12.5) rotate(90 25 17)' : `translate(0, ${seated ? 12 : -bounce})`}>
        <g transform={`rotate(${sleeping ? -75 : swing}, 15, 17)`}>
          <path d="M15 17 L7 22" stroke="white" strokeWidth="2.5" strokeLinecap="round" />
          <circle cx="7" cy="22" r="2" fill="white" />
        </g>
        <g transform={sleeping ? 'translate(-0.75 0) rotate(85 35 17)' : `rotate(${-swing}, 35, 17)`}>
          <path d="M35 17 L43 22" stroke="white" strokeWidth="2.5" strokeLinecap="round" />
          <circle cx="43" cy="22" r="2" fill="white" />
        </g>
        <g transform={`rotate(${sleeping ? 14 : seated ? 86 : -swing}, 20, 27)`}>
          <path d="M20 27 L18 37" stroke="white" strokeWidth="2.5" strokeLinecap="round" />
          <ellipse cx="17" cy="37" rx="3" ry="1.5" fill="white" />
        </g>
        <g transform={`rotate(${sleeping ? 13 : seated ? -86 : swing}, 30, 27)`}>
          <path d="M30 27 L32 37" stroke="white" strokeWidth="2.5" strokeLinecap="round" />
          <ellipse cx="33" cy="37" rx="3" ry="1.5" fill="white" />
        </g>
        <rect x="15" y="7" width="20" height="20" rx="3" fill="white" stroke="oklch(0.35 0.02 255)" strokeWidth="1" />
        {[[19.5, 11.5], [30.5, 11.5], [25, 17], [19.5, 22.5], [30.5, 22.5]].map(([cx, cy]) => cy === 11.5 ? (
          <SpriteEye key={cx} sleeping={sleeping} cx={cx} cy={cy} r="1.5" fill="oklch(0.28 0.02 255)" />
        ) : (
          <circle key={`${cx}-${cy}`} cx={cx} cy={cy} r="1.5" fill="oklch(0.28 0.02 255)" />
        ))}
      </g>
    </svg>
  )
}

function RunningUnicorn({ legPhase, seated, sleeping }: AnimalSpriteProps) {
  const stride = Math.sin(legPhase) * 28
  const tailSwing = Math.sin(legPhase) * 12

  return (
    <SeatableSprite seat={sleeping ? 'translate(0 8.25) rotate(12 22 26)' : seated ? 'translate(0.75 6) rotate(-15 22 26)' : undefined}>
      <path d="M14 23 C6 17 10 29 3 33 C11 34 14 29 16 25 Z" fill="white" fillOpacity="0.8" transform={`rotate(${sleeping ? 24 : seated ? 39 : tailSwing}, 14, 23)`} />
      {[[16, -stride], [20, stride], [27, stride], [31, -stride]].map(([x, angle]) => (
        <g key={x} transform={`rotate(${sleeping ? x < 22 ? -77 : 102 : seated ? x < 22 ? -60 : -24 : angle}, ${x}, 27)`}>
          <path d={`M${x} 27 l1 5 -1 4`} stroke="white" strokeWidth="2.8" strokeLinecap="round" fill="none" />
          <path d={`M${x} 36 h2`} stroke="white" opacity="0.8" strokeWidth="2.8" strokeLinecap="round" />
        </g>
      ))}
      <path d="M11 24 C12 19 21 18 27 20 L30 13 L30 7 L34 10 C38 9 40 12 41 14 L46 17 Q48 21 43 22 L36 20 L34 26 C31 33 12 33 11 24 Z" fill="white" stroke="oklch(0.45 0.1 315)" strokeWidth="0.9" strokeLinejoin="round" />
      <path d="M34 10 C27 7 28 16 22 17 Q26 19 28 17 Q27 21 24 22 C31 23 32 15 34 10 Z" fill="white" fillOpacity="0.8" />
      <path d="M37 11 L43 3 L41 14 Z" fill="white" fillOpacity="0.7" stroke="oklch(0.55 0.12 75)" strokeWidth="0.7" strokeLinejoin="round" />
      <SpriteEye sleeping={sleeping} cx="37" cy="15" r="1.15" fill="oklch(0.25 0.04 315)" />
      <circle cx="44" cy="18.5" r="0.75" fill="oklch(0.45 0.1 315)" />
    </SeatableSprite>
  )
}

function RunningAnteater({ legPhase, seated, sleeping }: AnimalSpriteProps) {
  const stride = Math.sin(legPhase) * 24
  const tailSwing = Math.sin(legPhase) * 9
  const tongueCurl = Math.sin(legPhase * 2)

  return (
    <SeatableSprite seat={sleeping ? 'translate(0 8.75)' : seated ? 'translate(0 7) rotate(-15 23 25)' : undefined}>
      <path d="M17 18 C10 7 3 10 2 15 C0 20 3 28 11 31 L10 27 L14 29 L13 25 L18 26 Z" fill="white" fillOpacity="0.8" transform={`rotate(${sleeping ? -3 : seated ? 22 : tailSwing}, 16, 20)`} />
      {[[15, -stride], [19, stride], [26, stride], [30, -stride]].map(([x, angle]) => (
        <path key={x} d={`M${x} 26 l-1 6 2 3 h2`} transform={`rotate(${sleeping ? x < 23 ? -81 : 87 : seated ? x < 23 ? -60 : -26 : angle}, ${x}, 26)`} stroke="white" opacity="0.8" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" fill="none" />
      ))}
      <path d="M10 23 C10 15 21 12 29 16 L31 13 Q36 11 38 17 L44 24 Q46 27 43 28 Q37 28 32 23 C30 33 11 33 10 23 Z" fill="white" stroke="oklch(0.35 0.035 55)" strokeWidth="0.9" />
      <path d="M29 16 Q24 17 20 25 L18 30 Q22 31 26 29 L32 19 Z" fill="white" fillOpacity="0.8" />
      <circle cx="31" cy="14" r="2.2" fill="white" fillOpacity="0.8" />
      <SpriteEye sleeping={sleeping} cx="35" cy="17" r="1.1" fill="oklch(0.24 0.03 55)" />
      {!sleeping && <path d={`M43 27 Q44 31 46 32 Q48 ${33 + tongueCurl} 48 ${29 + tongueCurl}`} stroke="var(--animal-accent)" strokeWidth="2.2" strokeLinecap="round" fill="none" />}
      <ellipse cx="43.5" cy="25" rx="1.6" ry="1.1" transform="rotate(42, 43.5, 25)" fill="oklch(0.24 0.03 55)" />
    </SeatableSprite>
  )
}

function RunningOstrich({ legPhase, seated, sleeping }: AnimalSpriteProps) {
  const frontLegAngle = Math.sin(legPhase) * 40
  const backLegAngle = Math.sin(legPhase + Math.PI) * 40
  const neckBob = Math.sin(legPhase * 2) * 2
  const wingFlutter = Math.sin(legPhase * 3) * 8
  
  return (
    <SeatableSprite seat={sleeping ? 'translate(0 8.8)' : seated ? 'translate(0 8)' : undefined}>
      <ellipse cx="20" cy="24" rx="10" ry="7" fill="white" fillOpacity="0.9" />
      <g transform={`rotate(${wingFlutter}, 20, 22)`}>
        <ellipse cx="18" cy="20" rx="6" ry="3" fill="white" fillOpacity="0.7" />
      </g>
      <path d={sleeping ? 'M28 22 Q34 21 38 25' : `M28 22 Q34 ${14 + neckBob} 38 ${10 + neckBob}`} stroke="white" strokeWidth="4" fill="none" strokeLinecap="round" opacity="0.9" />
      <g transform={sleeping ? 'translate(-1 19) rotate(10 40 8)' : undefined}>
        <circle cx="40" cy={8 + neckBob} r="4" fill="white" fillOpacity="0.9" />
        <SpriteEye sleeping={sleeping} cx="42" cy={7 + neckBob} r="1.2" fillOpacity="0.7" />
        <path d={`M44 ${9 + neckBob} L48 ${10 + neckBob}`} stroke="white" strokeWidth="2" fill="none" strokeLinecap="round" opacity="0.8" />
      </g>
      <g transform={`rotate(${sleeping ? -95 : seated ? -87 : frontLegAngle}, 24, 30)`}>
        <line x1="24" y1="30" x2="24" y2="40" stroke="white" strokeWidth="2" strokeLinecap="round" />
      </g>
      <g transform={`rotate(${sleeping ? 96 : seated ? 87 : backLegAngle}, 16, 30)`}>
        <line x1="16" y1="30" x2="16" y2="40" stroke="white" strokeWidth="2" strokeLinecap="round" />
      </g>
    </SeatableSprite>
  )
}

function RunningGorilla({ legPhase, seated, sleeping }: AnimalSpriteProps) {
  const armSwing = Math.sin(legPhase) * 20
  const legSwing = Math.sin(legPhase + Math.PI) * 15
  const bodyBob = Math.abs(Math.sin(legPhase)) * 2
  
  return (
    <svg viewBox="0 0 50 40" className="w-full h-full">
      <g transform={sleeping ? 'translate(0 12)' : seated ? 'translate(0 11) rotate(-8 25 27)' : `translate(0, ${-bodyBob})`}>
        <ellipse cx="25" cy="20" rx="10" ry="8" fill="white" fillOpacity="0.9" />
        <g transform={sleeping ? 'translate(6 7) rotate(22 32 14)' : undefined}>
          <circle cx="32" cy="14" r="6" fill="white" fillOpacity="0.9" />
          <ellipse cx="28" cy="12" rx="2" ry="2.5" fill="white" fillOpacity="0.7" />
          <ellipse cx="36" cy="12" rx="2" ry="2.5" fill="white" fillOpacity="0.7" />
          <SpriteEye sleeping={sleeping} cx="30" cy="14" r="1.2" fillOpacity="0.7" />
          <SpriteEye sleeping={sleeping} cx="34" cy="14" r="1.2" fillOpacity="0.7" />
          <ellipse cx="32" cy="17" rx="2.5" ry="1.5" fill="white" fillOpacity="0.6" />
        </g>
        <g transform={`rotate(${sleeping ? -75 : seated ? 116 : armSwing}, 30, 22)`}>
          <path d="M30 22 Q36 28 38 36" stroke="white" strokeWidth="4" fill="none" strokeLinecap="round" opacity="0.9" />
          <circle cx="38" cy="37" r="2.5" fill="white" fillOpacity="0.9" />
        </g>
        <g transform={`rotate(${sleeping ? -111 : seated ? -102 : -armSwing}, 20, 22)`}>
          <path d="M20 22 Q14 28 12 36" stroke="white" strokeWidth="4" fill="none" strokeLinecap="round" opacity="0.9" />
          <circle cx="12" cy="37" r="2.5" fill="white" fillOpacity="0.9" />
        </g>
        <g transform={sleeping ? 'translate(0 -1.5) rotate(112 22 28)' : `rotate(${seated ? -112 : legSwing}, 22, 28)`}>
          <line x1="22" y1="28" x2="20" y2="38" stroke="white" strokeWidth="3" strokeLinecap="round" />
        </g>
        <g transform={sleeping ? 'translate(0 -1.5) rotate(114 28 28)' : `rotate(${seated ? -82 : -legSwing}, 28, 28)`}>
          <line x1="28" y1="28" x2="30" y2="38" stroke="white" strokeWidth="3" strokeLinecap="round" />
        </g>
      </g>
    </svg>
  )
}

function RunningPanther({ legPhase, seated, sleeping }: AnimalSpriteProps) {
  const frontLegAngle = Math.sin(legPhase) * 35
  const backLegAngle = Math.sin(legPhase + Math.PI) * 35
  const tailCurve = Math.sin(legPhase) * 10
  const bodyStretch = Math.sin(legPhase * 2) * 2
  
  return (
    <SeatableSprite seat={sleeping ? 'translate(0 13)' : seated ? 'translate(0 11) rotate(-27 24 22)' : undefined}>
      <ellipse cx={25 + bodyStretch} cy="20" rx="14" ry="7" fill="white" fillOpacity="0.9" />
      <g transform={sleeping ? 'translate(-1 6) rotate(12 40 16)' : undefined}>
        <circle cx="40" cy="16" r="5" fill="white" fillOpacity="0.9" />
        <path d="M37 13 L35 8 L38 12" fill="white" fillOpacity="0.9" />
        <path d="M42 12 L44 7 L41 11" fill="white" fillOpacity="0.9" />
        <SpriteEye sleeping={sleeping} cx="38" cy="15" r="1" fillOpacity="0.7" />
        <SpriteEye sleeping={sleeping} cx="42" cy="15" r="1" fillOpacity="0.7" />
        <ellipse cx="40" cy="18" rx="1.5" ry="0.8" fill="white" fillOpacity="0.6" />
      </g>
      <g transform={`rotate(${sleeping ? 88 : seated ? -27 : frontLegAngle}, 32, 24)`}>
        <line x1="32" y1="24" x2="32" y2="38" stroke="white" strokeWidth="2.5" strokeLinecap="round" />
      </g>
      <g transform={`rotate(${sleeping ? 94 : seated ? -18 : frontLegAngle - 20}, 36, 24)`}>
        <line x1="36" y1="24" x2="36" y2="38" stroke="white" strokeWidth="2.5" strokeLinecap="round" />
      </g>
      <g transform={`rotate(${sleeping ? -92 : seated ? -69 : backLegAngle}, 16, 24)`}>
        <line x1="16" y1="24" x2="16" y2="38" stroke="white" strokeWidth="2.5" strokeLinecap="round" />
      </g>
      <g transform={`rotate(${sleeping ? -88 : seated ? -62 : backLegAngle - 20}, 20, 24)`}>
        <line x1="20" y1="24" x2="20" y2="38" stroke="white" strokeWidth="2.5" strokeLinecap="round" />
      </g>
      <path d={`M11 18 Q${4 + tailCurve} 10 ${2 + tailCurve} 6`} transform={sleeping ? 'translate(6 1) rotate(-52 11 18)' : seated ? 'rotate(54 11 18)' : undefined} stroke="white" strokeWidth="2.5" fill="none" strokeLinecap="round" opacity="0.9" />
    </SeatableSprite>
  )
}

function RunningDragon({ legPhase, seated, sleeping }: AnimalSpriteProps) {
  const wingFlap = Math.sin(legPhase * 1.5) * 30
  const legSwing = Math.sin(legPhase) * 25
  const tailWave = Math.sin(legPhase + 1) * 8
  const fireFlicker = Math.sin(legPhase * 4) * 2
  
  return (
    <SeatableSprite seat={sleeping ? 'translate(0 8)' : seated ? 'translate(0 7) rotate(-22 24 26)' : undefined}>
      <ellipse cx="24" cy="24" rx="12" ry="8" fill="white" fillOpacity="0.9" />
      <g transform={`rotate(${sleeping ? -38 : seated ? -28 : -wingFlap}, 24, 20)`}>
        <path d="M24 20 Q18 8 10 6 Q16 12 14 18 Q20 14 24 20" fill="white" fillOpacity="0.8" />
      </g>
      <g transform={`rotate(${sleeping ? -123 : seated ? 39 : wingFlap}, 24, 20)`}>
        <path d="M24 20 Q30 8 38 6 Q32 12 34 18 Q28 14 24 20" fill="white" fillOpacity="0.7" />
      </g>
      <g transform={sleeping ? 'translate(-1 7)' : undefined}>
        <circle cx="38" cy="20" r="5" fill="white" fillOpacity="0.9" />
        <path d="M36 16 L34 12 L37 15" fill="white" fillOpacity="0.9" />
        <path d="M40 15 L42 11 L40 15" fill="white" fillOpacity="0.9" />
        <SpriteEye sleeping={sleeping} cx="36" cy="19" r="1.2" fillOpacity="0.7" />
        <SpriteEye sleeping={sleeping} cx="40" cy="19" r="1.2" fillOpacity="0.7" />
        <ellipse cx="38" cy="22" rx="1.5" ry="1" fill="white" fillOpacity="0.6" />
      </g>
      {!sleeping && <path
        d={`M43 21 L${46 + fireFlicker} 20 L${48 + fireFlicker} 21 L${46 + fireFlicker} 22 L43 21`}
        fill="white"
        fillOpacity="0.7"
      />}
      <g transform={sleeping ? 'rotate(-60 12 24)' : seated ? 'rotate(-51 12 24)' : undefined}>
        <path d={`M12 24 Q${6 + tailWave} 22 ${4 + tailWave} 18`} stroke="white" strokeWidth="3" fill="none" strokeLinecap="round" opacity="0.9" />
        <path d={`M${4 + tailWave} 18 L${2 + tailWave} 15 M${4 + tailWave} 18 L${6 + tailWave} 15 M${4 + tailWave} 18 L${4 + tailWave} 14`} stroke="white" strokeWidth="1.5" fill="none" strokeLinecap="round" opacity="0.8" />
      </g>
      <g transform={`rotate(${sleeping ? 99 : seated ? -49 : legSwing}, 28, 30)`}>
        <line x1="28" y1="30" x2="28" y2="38" stroke="white" strokeWidth="2.5" strokeLinecap="round" />
      </g>
      <g transform={`rotate(${sleeping ? -95 : seated ? -70 : -legSwing}, 20, 30)`}>
        <line x1="20" y1="30" x2="20" y2="38" stroke="white" strokeWidth="2.5" strokeLinecap="round" />
      </g>
    </SeatableSprite>
  )
}

function RunningGriffin({ legPhase, seated, sleeping }: AnimalSpriteProps) {
  const wingFlap = Math.sin(legPhase * 1.5) * 35
  const frontLegAngle = Math.sin(legPhase) * 30
  const backLegAngle = Math.sin(legPhase + Math.PI) * 30
  const tailSwish = Math.sin(legPhase) * 10
  const headBob = Math.sin(legPhase * 2) * 2
  
  return (
    <SeatableSprite viewBox="-10 0 65 45" seat={sleeping ? 'translate(0 14)' : seated ? 'translate(0 12) rotate(-25 23 25)' : undefined}>
      <ellipse cx="24" cy="22" rx="13" ry="9" fill="white" fillOpacity="0.9" />
      <path d="M34 18 Q38 16 36 20" transform={sleeping ? 'translate(0 5)' : undefined} stroke="white" strokeWidth="4" fill="none" strokeLinecap="round" opacity="0.9" />
      <g transform={`rotate(${sleeping ? -38 : seated ? -26 : -wingFlap}, 22, 18)`}>
        <path d="M22 18 Q14 6 6 4 Q10 10 8 14 Q12 12 14 16 Q18 12 22 18" fill="white" fillOpacity="0.85" />
        <path d="M8 14 Q4 10 2 12" stroke="white" strokeWidth="1" fill="none" strokeLinecap="round" opacity="0.7" />
        <path d="M14 16 Q10 14 8 16" stroke="white" strokeWidth="1" fill="none" strokeLinecap="round" opacity="0.7" />
      </g>
      <g transform={`rotate(${sleeping ? -126 : seated ? 34 : wingFlap}, 26, 18)`}>
        <path d="M26 18 Q34 6 42 4 Q38 10 40 14 Q36 12 34 16 Q30 12 26 18" fill="white" fillOpacity="0.75" />
      </g>
      <g transform={sleeping ? 'translate(-1 9) rotate(12 38 16)' : `translate(0, ${headBob})`}>
        <ellipse cx="38" cy="16" rx="5" ry="4.5" fill="white" fillOpacity="0.9" />
        <path d="M42 16 L48 15 L42 18 Z" fill="white" fillOpacity="0.95" />
        <path d="M42 16.5 L46 16" stroke="white" strokeWidth="0.5" opacity="0.5" />
        <SpriteEye sleeping={sleeping} cx="40" cy="15" r="1" fillOpacity="0.7" />
        <path d="M35 12 Q33 8 36 11" fill="white" fillOpacity="0.9" />
        <path d="M39 11 Q38 7 41 10" fill="white" fillOpacity="0.9" />
        <ellipse cx="36" cy="14" rx="1.5" ry="2" fill="white" fillOpacity="0.6" />
      </g>
      <g transform={`rotate(${sleeping ? 93 : seated ? -35 : frontLegAngle}, 30, 28)`}>
        <line x1="30" y1="28" x2="30" y2="38" stroke="white" strokeWidth="2.5" strokeLinecap="round" />
        <path d="M30 38 L28 39 M30 38 L32 39 M30 38 L30 40" stroke="white" strokeWidth="1.5" fill="none" strokeLinecap="round" opacity="0.8" />
      </g>
      <g transform={`rotate(${sleeping ? 98 : seated ? -23 : frontLegAngle - 15}, 34, 28)`}>
        <line x1="34" y1="28" x2="34" y2="38" stroke="white" strokeWidth="2.5" strokeLinecap="round" />
        <path d="M34 38 L32 39 M34 38 L36 39 M34 38 L34 40" stroke="white" strokeWidth="1.5" fill="none" strokeLinecap="round" opacity="0.8" />
      </g>
      <g transform={`rotate(${sleeping ? -93 : seated ? -80 : backLegAngle}, 14, 28)`}>
        <path d="M14 28 Q12 33 14 38" stroke="white" strokeWidth="3" fill="none" strokeLinecap="round" />
        <ellipse cx="14" cy="39" rx="2" ry="1.5" fill="white" fillOpacity="0.9" />
      </g>
      <g transform={`rotate(${sleeping ? -100 : seated ? -69 : backLegAngle - 15}, 18, 28)`}>
        <path d="M18 28 Q16 33 18 38" stroke="white" strokeWidth="3" fill="none" strokeLinecap="round" />
        <ellipse cx="18" cy="39" rx="2" ry="1.5" fill="white" fillOpacity="0.9" />
      </g>
      <g transform={sleeping ? 'rotate(6 11 22)' : seated ? 'rotate(68 11 22)' : undefined}>
        <path d={`M11 22 Q${6 + tailSwish} 22 ${4 + tailSwish} 26`} stroke="white" strokeWidth="3" fill="none" strokeLinecap="round" opacity="0.9" />
        <ellipse cx={3 + tailSwish} cy="27" rx="3" ry="4" fill="white" fillOpacity="0.85" />
        <path d={`M${2 + tailSwish} 24 Q${0 + tailSwish} 22 ${1 + tailSwish} 25`} stroke="white" strokeWidth="1" fill="none" opacity="0.7" />
        <path d={`M${4 + tailSwish} 24 Q${5 + tailSwish} 21 ${4 + tailSwish} 25`} stroke="white" strokeWidth="1" fill="none" opacity="0.7" />
      </g>
    </SeatableSprite>
  )
}

function RunningCthulhu({ legPhase, seated, sleeping }: AnimalSpriteProps) {
  const tentacleWave1 = Math.sin(legPhase) * 8
  const tentacleWave2 = Math.sin(legPhase + 0.5) * 8
  const tentacleWave3 = Math.sin(legPhase + 1) * 8
  const tentacleWave4 = Math.sin(legPhase + 1.5) * 8
  const wingFlap = Math.sin(legPhase * 1.2) * 20
  const legSwing = Math.sin(legPhase) * 25
  const bodyBob = Math.sin(legPhase * 2) * 2
  
  return (
    <svg viewBox="0 0 55 45" preserveAspectRatio={seated ? 'xMidYMax meet' : undefined} className="w-full h-full">
      <g transform={`translate(0, ${seated ? 15 : bodyBob})`}>
        <ellipse cx="26" cy="20" rx="12" ry="10" fill="white" fillOpacity="0.9" />
        <g transform={`rotate(${sleeping ? -43 : seated ? -27 : -wingFlap}, 26, 16)`}>
          <path d="M26 16 Q18 4 8 2 Q14 8 12 14 Q18 10 22 14 Q24 10 26 16" fill="white" fillOpacity="0.75" />
          <path d="M12 14 Q8 10 6 12" stroke="white" strokeWidth="1" fill="none" strokeLinecap="round" opacity="0.6" />
        </g>
        <g transform={`rotate(${sleeping ? 43 : seated ? 27 : wingFlap}, 26, 16)`}>
          <path d="M26 16 Q34 4 44 2 Q38 8 40 14 Q34 10 30 14 Q28 10 26 16" fill="white" fillOpacity="0.7" />
          <path d="M40 14 Q44 10 46 12" stroke="white" strokeWidth="1" fill="none" strokeLinecap="round" opacity="0.6" />
        </g>
        <g transform={sleeping ? 'translate(0 3)' : undefined}>
          <ellipse cx="26" cy="14" rx="8" ry="7" fill="white" fillOpacity="0.9" />
          {!sleeping && <>
            <circle cx="22" cy="12" r="2.5" fill="oklch(0.25 0 0)" fillOpacity="0.5" />
            <circle cx="30" cy="12" r="2.5" fill="oklch(0.25 0 0)" fillOpacity="0.5" />
          </>}
          <SpriteEye sleeping={sleeping} cx="22" cy="12" r="1" fillOpacity="0.8" />
          <SpriteEye sleeping={sleeping} cx="30" cy="12" r="1" fillOpacity="0.8" />
        </g>
        <path d={`M22 18 Q${20 + tentacleWave1} 28 ${18 + tentacleWave1} 38`} transform={seated ? 'rotate(64 22 18)' : undefined} stroke="white" strokeWidth="2.5" fill="none" strokeLinecap="round" opacity="0.9" />
        <path d={`M25 19 Q${24 + tentacleWave2} 30 ${22 + tentacleWave2} 40`} transform={seated ? 'rotate(66 25 19)' : undefined} stroke="white" strokeWidth="2.5" fill="none" strokeLinecap="round" opacity="0.9" />
        <path d={`M27 19 Q${28 + tentacleWave3} 30 ${30 + tentacleWave3} 40`} transform={seated ? 'rotate(-48 27 19)' : undefined} stroke="white" strokeWidth="2.5" fill="none" strokeLinecap="round" opacity="0.9" />
        <path d={`M30 18 Q${32 + tentacleWave4} 28 ${34 + tentacleWave4} 38`} transform={seated ? 'rotate(-56 30 18)' : undefined} stroke="white" strokeWidth="2.5" fill="none" strokeLinecap="round" opacity="0.9" />
        <path d={`M20 17 Q${16 + tentacleWave2 * 0.5} 22 ${14 + tentacleWave2 * 0.5} 28`} stroke="white" strokeWidth="2" fill="none" strokeLinecap="round" opacity="0.8" />
        <path d={`M32 17 Q${36 + tentacleWave3 * 0.5} 22 ${38 + tentacleWave3 * 0.5} 28`} stroke="white" strokeWidth="2" fill="none" strokeLinecap="round" opacity="0.8" />
        <g transform={`rotate(${seated ? 94 : legSwing}, 20, 28)`}>
          <line x1="20" y1="28" x2="18" y2="40" stroke="white" strokeWidth="3" strokeLinecap="round" />
          <ellipse cx="17" cy="41" rx="2.5" ry="1.5" fill="white" fillOpacity="0.9" />
        </g>
        <g transform={`rotate(${seated ? -94 : -legSwing}, 32, 28)`}>
          <line x1="32" y1="28" x2="34" y2="40" stroke="white" strokeWidth="3" strokeLinecap="round" />
          <ellipse cx="35" cy="41" rx="2.5" ry="1.5" fill="white" fillOpacity="0.9" />
        </g>
      </g>
    </svg>
  )
}

function RunningBanana({ legPhase, seated, sleeping }: AnimalSpriteProps) {
  const armSwing = Math.sin(legPhase) * 25
  const legSwing = Math.sin(legPhase + Math.PI) * 30
  const bodyBob = Math.abs(Math.sin(legPhase)) * 2
  const lean = Math.sin(legPhase * 2) * 3
  
  return (
    <svg viewBox="0 0 50 40" className="w-full h-full">
      <g transform={sleeping ? 'translate(2 7.25) rotate(90 22 22)' : seated ? 'translate(0 3) rotate(-12 22 34)' : `translate(0, ${-bodyBob}) rotate(${lean}, 25, 20)`}>
        <path
          d="M20 8 Q14 12 12 20 Q11 28 16 34 Q20 36 24 35 Q28 34 30 30 Q34 22 32 14 Q30 8 26 6 Q22 5 20 8"
          fill="white"
          fillOpacity="0.95"
        />
        <path
          d="M22 6 Q24 4 26 5"
          stroke="white"
          strokeWidth="2"
          fill="none"
          strokeLinecap="round"
          opacity="0.9"
        />
        <SpriteEye sleeping={sleeping} cx="18" cy="16" r="1.5" ry="2" fillOpacity="0.7" />
        <SpriteEye sleeping={sleeping} cx="26" cy="14" r="1.5" ry="2" fillOpacity="0.7" />
        <path
          d="M20 22 Q22 24 24 22"
          stroke="oklch(0.25 0 0)"
          strokeOpacity="0.7"
          strokeWidth="1.5"
          fill="none"
          strokeLinecap="round"
        />
        <g transform={`rotate(${sleeping ? -70 : armSwing}, 14, 18)`}>
          <line x1="14" y1="18" x2="6" y2="22" stroke="white" strokeWidth="2.5" strokeLinecap="round" />
          <circle cx="5" cy="23" r="2" fill="white" fillOpacity="0.9" />
        </g>
        <g transform={`rotate(${sleeping ? 90 : -armSwing}, 30, 16)`}>
          <line x1="30" y1="16" x2="38" y2="20" stroke="white" strokeWidth="2.5" strokeLinecap="round" />
          <circle cx="39" cy="21" r="2" fill="white" fillOpacity="0.9" />
        </g>
        <g transform={`rotate(${sleeping ? 0 : seated ? 58 : legSwing}, 18, 32)`}>
          <line x1="18" y1="32" x2="14" y2="40" stroke="white" strokeWidth="2.5" strokeLinecap="round" />
          <ellipse cx="13" cy="41" rx="2.5" ry="1.5" fill="white" fillOpacity="0.9" />
        </g>
        <g transform={`rotate(${sleeping ? 14 : seated ? -72 : -legSwing}, 24, 34)`}>
          <line x1="24" y1="34" x2="28" y2="42" stroke="white" strokeWidth="2.5" strokeLinecap="round" />
          <ellipse cx="29" cy="43" rx="2.5" ry="1.5" fill="white" fillOpacity="0.9" />
        </g>
      </g>
    </svg>
  )
}

function RunningSquirrel({ legPhase, seated, sleeping }: AnimalSpriteProps) {
  const frontLegAngle = Math.sin(legPhase) * 35
  const backLegAngle = Math.sin(legPhase + Math.PI) * 35
  const tailWave = Math.sin(legPhase * 0.8) * 10
  const bodyBob = Math.abs(Math.sin(legPhase)) * 2
  
  return (
    <svg viewBox="0 0 50 40" className="w-full h-full">
      <g transform={sleeping ? 'translate(0 11)' : seated ? 'translate(0 9) rotate(-29 21 24)' : `translate(0, ${-bodyBob})`}>
        <path 
          d={`M14 20 Q${10 + tailWave} 12 ${8 + tailWave} 6 Q${10 + tailWave} 2 ${14 + tailWave} 4 Q${18 + tailWave} 8 16 18`}
          transform={sleeping ? 'translate(3 1) rotate(-67 14 20)' : undefined}
          fill="white" 
          fillOpacity="0.9"
        />
        <ellipse cx="22" cy="22" rx="10" ry="7" fill="white" fillOpacity="0.9" />
        <g transform={sleeping ? 'translate(0 6) rotate(12 34 18)' : undefined}>
          <circle cx="34" cy="18" r="5" fill="white" fillOpacity="0.9" />
          <ellipse cx="31" cy="14" rx="2" ry="3" fill="white" fillOpacity="0.9" />
          <ellipse cx="37" cy="14" rx="2" ry="3" fill="white" fillOpacity="0.9" />
          <SpriteEye sleeping={sleeping} cx="32" cy="17" r="1.2" fillOpacity="0.7" />
          <SpriteEye sleeping={sleeping} cx="36" cy="17" r="1.2" fillOpacity="0.7" />
          <ellipse cx="34" cy="20" rx="1.5" ry="1" fill="white" fillOpacity="0.6" />
          <ellipse cx="38" cy="19" rx="1" ry="1.5" fill="white" fillOpacity="0.7" />
        </g>
        <g transform={`rotate(${sleeping ? 90 : seated ? -16 : frontLegAngle}, 28, 26)`}>
          <line x1="28" y1="26" x2="28" y2="36" stroke="white" strokeWidth="2.5" strokeLinecap="round" />
        </g>
        <g transform={`rotate(${sleeping ? 85 : seated ? -9 : frontLegAngle - 15}, 31, 26)`}>
          <line x1="31" y1="26" x2="31" y2="36" stroke="white" strokeWidth="2.5" strokeLinecap="round" />
        </g>
        <g transform={`rotate(${sleeping ? -94 : seated ? -80 : backLegAngle}, 14, 26)`}>
          <line x1="14" y1="26" x2="14" y2="36" stroke="white" strokeWidth="2.5" strokeLinecap="round" />
        </g>
        <g transform={`rotate(${sleeping ? -91 : seated ? -67 : backLegAngle - 15}, 17, 26)`}>
          <line x1="17" y1="26" x2="17" y2="36" stroke="white" strokeWidth="2.5" strokeLinecap="round" />
        </g>
      </g>
    </svg>
  )
}

function RunningSasquatch({ legPhase, seated, sleeping }: AnimalSpriteProps) {
  const armSwing = Math.sin(legPhase) * 25
  const legSwing = Math.sin(legPhase + Math.PI) * 30
  const bodyBob = Math.abs(Math.sin(legPhase)) * 3
  const shoulderRoll = Math.sin(legPhase * 2) * 3
  
  return (
    <svg viewBox="0 0 55 45" preserveAspectRatio={seated ? 'xMidYMax meet' : undefined} className="w-full h-full">
      <g transform={sleeping ? 'translate(0 9) rotate(90 27 22)' : `translate(0, ${seated ? 11 : -bodyBob})`}>
        <ellipse cx="27" cy="22" rx="14" ry="12" fill="white" fillOpacity="0.9" />
        <g transform={sleeping ? 'translate(4.5 -6) rotate(-70 27 14)' : undefined}>
          <path d="M18 16 Q16 12 14 14 Q12 18 16 20" fill="white" fillOpacity="0.85" />
          <path d="M36 16 Q38 12 40 14 Q42 18 38 20" fill="white" fillOpacity="0.85" />
          <ellipse cx="27" cy="14" rx="9" ry="8" fill="white" fillOpacity="0.9" />
          <ellipse cx="27" cy="10" rx="5" ry="3" fill="white" fillOpacity="0.85" />
          <path d="M21 10 Q19 6 22 8" stroke="white" strokeWidth="2" fill="none" strokeLinecap="round" opacity="0.8" />
          <path d="M33 10 Q35 6 32 8" stroke="white" strokeWidth="2" fill="none" strokeLinecap="round" opacity="0.8" />
          <SpriteEye sleeping={sleeping} cx="23" cy="13" r="1.8" fillOpacity="0.7" />
          <SpriteEye sleeping={sleeping} cx="31" cy="13" r="1.8" fillOpacity="0.7" />
          <ellipse cx="27" cy="17" rx="3" ry="2" fill="white" fillOpacity="0.6" />
          <circle cx="26" cy="16.5" r="0.6" fill="oklch(0.25 0 0)" fillOpacity="0.5" />
          <circle cx="28" cy="16.5" r="0.6" fill="oklch(0.25 0 0)" fillOpacity="0.5" />
          <path d="M24 20 Q27 22 30 20" stroke="oklch(0.25 0 0)" strokeOpacity="0.5" strokeWidth="1" fill="none" strokeLinecap="round" />
        </g>
        <g transform={`rotate(${sleeping ? -50 : seated ? -95 : armSwing + shoulderRoll}, 18, 20)`}>
          <path d="M18 20 Q12 28 8 36" stroke="white" strokeWidth="5" fill="none" strokeLinecap="round" opacity="0.9" />
          <ellipse cx="7" cy="37" rx="3" ry="2.5" fill="white" fillOpacity="0.9" />
        </g>
        <g transform={`rotate(${sleeping ? 68 : seated ? 95 : -armSwing - shoulderRoll}, 36, 20)`}>
          <path d="M36 20 Q42 28 46 36" stroke="white" strokeWidth="5" fill="none" strokeLinecap="round" opacity="0.9" />
          <ellipse cx="47" cy="37" rx="3" ry="2.5" fill="white" fillOpacity="0.9" />
        </g>
        <g transform={`rotate(${sleeping ? -11 : seated ? 76 : legSwing}, 22, 32)`}>
          <path d="M22 32 Q20 38 18 44" stroke="white" strokeWidth="5" fill="none" strokeLinecap="round" />
          <ellipse cx="17" cy="45" rx="4" ry="2" fill="white" fillOpacity="0.9" />
        </g>
        <g transform={`rotate(${sleeping ? 10 : seated ? -76 : -legSwing}, 32, 32)`}>
          <path d="M32 32 Q34 38 36 44" stroke="white" strokeWidth="5" fill="none" strokeLinecap="round" />
          <ellipse cx="37" cy="45" rx="4" ry="2" fill="white" fillOpacity="0.9" />
        </g>
      </g>
    </svg>
  )
}

function RunningLizardKing({ legPhase, seated, sleeping }: AnimalSpriteProps) {
  const legSwing = Math.sin(legPhase) * 25
  const armSwing = Math.sin(legPhase + Math.PI * 0.5) * 20
  const tailWave = Math.sin(legPhase * 0.8) * 12
  const bodyBob = Math.abs(Math.sin(legPhase)) * 2
  const jawOpen = Math.abs(Math.sin(legPhase * 2)) * 3
  const spineWiggle = Math.sin(legPhase * 1.5) * 2
  
  return (
    <svg viewBox="-10 0 70 50" preserveAspectRatio={seated ? 'xMidYMax meet' : undefined} className="w-full h-full">
      <g transform={sleeping ? 'translate(0 12)' : seated ? 'translate(0 10) rotate(-18 22 30)' : `translate(0, ${-bodyBob})`}>
        <g transform={sleeping ? 'translate(2 0) rotate(-26 8 28)' : seated ? 'rotate(40 8 28)' : undefined}>
          <path
            d={`M8 28 Q${4 + tailWave} 26 ${2 + tailWave * 0.8} 22 Q${0 + tailWave * 0.6} 18 ${-2 + tailWave * 0.4} 14`}
            stroke="white"
            strokeWidth="5"
            fill="none"
            strokeLinecap="round"
            opacity="0.9"
          />
          <path
            d={`M${-2 + tailWave * 0.4} 14 L${-4 + tailWave * 0.3} 10 M${-2 + tailWave * 0.4} 14 L${0 + tailWave * 0.3} 10`}
            stroke="white"
            strokeWidth="2"
            fill="none"
            strokeLinecap="round"
            opacity="0.7"
          />
        </g>
        <ellipse cx="22" cy="26" rx="16" ry="12" fill="white" fillOpacity="0.9" />
        <path d={`M12 ${16 + spineWiggle} L14 ${12 + spineWiggle} L16 ${16 + spineWiggle}`} fill="white" fillOpacity="0.9" />
        <path d={`M18 ${14 + spineWiggle * 0.8} L20 ${9 + spineWiggle * 0.8} L22 ${14 + spineWiggle * 0.8}`} fill="white" fillOpacity="0.9" />
        <path d={`M24 ${14 + spineWiggle * 0.6} L26 ${10 + spineWiggle * 0.6} L28 ${14 + spineWiggle * 0.6}`} fill="white" fillOpacity="0.9" />
        <path d={`M30 ${16 + spineWiggle * 0.4} L32 ${12 + spineWiggle * 0.4} L34 ${16 + spineWiggle * 0.4}`} fill="white" fillOpacity="0.9" />
        <g transform={sleeping ? 'translate(0 4)' : undefined}>
          <ellipse cx="40" cy="22" rx="10" ry="9" fill="white" fillOpacity="0.9" />
          <path d="M38 14 L36 8 L40 13" fill="white" fillOpacity="0.85" />
          <path d="M44 14 L46 8 L42 13" fill="white" fillOpacity="0.85" />
          {!sleeping && <>
            <circle cx="36" cy="20" r="2.5" fill="oklch(0.25 0 0)" fillOpacity="0.5" />
            <circle cx="44" cy="20" r="2.5" fill="oklch(0.25 0 0)" fillOpacity="0.5" />
          </>}
          <SpriteEye sleeping={sleeping} cx="36" cy="20" r="1.2" fillOpacity="0.8" />
          <SpriteEye sleeping={sleeping} cx="44" cy="20" r="1.2" fillOpacity="0.8" />
          <ellipse cx="40" cy="24" rx="3" ry="2" fill="white" fillOpacity="0.6" />
          <circle cx="39" cy="23.5" r="0.5" fill="oklch(0.25 0 0)" fillOpacity="0.5" />
          <circle cx="41" cy="23.5" r="0.5" fill="oklch(0.25 0 0)" fillOpacity="0.5" />
          <path d={`M48 ${26 + jawOpen} Q52 ${28 + jawOpen} 56 ${26 + jawOpen * 0.5}`}
            stroke="white" strokeWidth="4" fill="none" strokeLinecap="round" opacity="0.9" />
          <path d={`M48 ${24 - jawOpen * 0.5} Q52 ${22 - jawOpen * 0.5} 56 ${24}`}
            stroke="white" strokeWidth="4" fill="none" strokeLinecap="round" opacity="0.9" />
          <path d={`M50 ${25 + jawOpen * 0.3} L51 ${27 + jawOpen * 0.5} M53 ${25 + jawOpen * 0.2} L54 ${27 + jawOpen * 0.4}`}
            stroke="white" strokeWidth="1.5" fill="none" strokeLinecap="round" opacity="0.7" />
        </g>
        <g transform={`rotate(${sleeping ? -96 : seated ? -63 : armSwing}, 32, 30)`}>
          <path d="M32 30 Q28 36 26 42" stroke="white" strokeWidth="4" fill="none" strokeLinecap="round" opacity="0.9" />
          <path d="M26 42 L24 44 M26 42 L27 45 M26 42 L29 44" stroke="white" strokeWidth="2" fill="none" strokeLinecap="round" opacity="0.8" />
        </g>
        <g transform={`rotate(${sleeping ? -104 : seated ? -66 : -armSwing}, 28, 30)`}>
          <path d="M28 30 Q24 36 22 42" stroke="white" strokeWidth="4" fill="none" strokeLinecap="round" opacity="0.85" />
          <path d="M22 42 L20 44 M22 42 L23 45 M22 42 L25 44" stroke="white" strokeWidth="2" fill="none" strokeLinecap="round" opacity="0.75" />
        </g>
        <g transform={`rotate(${sleeping ? 94 : seated ? -80 : legSwing}, 18, 34)`}>
          <path d="M18 34 Q16 40 14 48" stroke="white" strokeWidth="5" fill="none" strokeLinecap="round" />
          <path d="M14 48 L11 50 M14 48 L14 51 M14 48 L17 50" stroke="white" strokeWidth="2" fill="none" strokeLinecap="round" opacity="0.8" />
        </g>
        <g transform={`rotate(${sleeping ? 110 : seated ? -60 : -legSwing}, 26, 34)`}>
          <path d="M26 34 Q28 40 30 48" stroke="white" strokeWidth="5" fill="none" strokeLinecap="round" />
          <path d="M30 48 L27 50 M30 48 L30 51 M30 48 L33 50" stroke="white" strokeWidth="2" fill="none" strokeLinecap="round" opacity="0.8" />
        </g>
      </g>
    </svg>
  )
}

function RunningZombie({ legPhase, seated, sleeping }: AnimalSpriteProps) {
  const legSwing = Math.sin(legPhase * 0.7) * 15
  const armSwing = Math.sin(legPhase * 0.5) * 8
  const bodyLurch = Math.sin(legPhase * 0.6) * 3
  const headTilt = Math.sin(legPhase * 0.4) * 5
  const shuffle = Math.abs(Math.sin(legPhase * 0.7)) * 2
  
  return (
    <svg viewBox="0 0 55 45" preserveAspectRatio={seated ? 'xMidYMax meet' : undefined} className="w-full h-full">
      <g transform={sleeping ? 'translate(0 11) rotate(90 27 24)' : seated ? 'translate(0 10)' : `translate(${bodyLurch}, ${-shuffle})`}>
        <ellipse cx="27" cy="24" rx="10" ry="11" fill="white" fillOpacity="0.9" />
        <path d="M22 18 Q20 16 22 20" stroke="white" strokeWidth="1.5" fill="none" opacity="0.6" />
        <path d="M32 18 Q34 16 32 20" stroke="white" strokeWidth="1.5" fill="none" opacity="0.6" />
        <path d="M24 26 Q22 28 20 26" stroke="white" strokeWidth="1" fill="none" opacity="0.5" />
        <path d="M30 27 Q32 29 34 27" stroke="white" strokeWidth="1" fill="none" opacity="0.5" />
        
        <g transform={sleeping ? 'translate(2.75 -3) rotate(-72 27 12)' : `rotate(${headTilt}, 27, 16)`}>
          <ellipse cx="27" cy="12" rx="8" ry="7" fill="white" fillOpacity="0.9" />
          <ellipse cx="27" cy="6" rx="5" ry="3" fill="white" fillOpacity="0.7" />
          <path d="M22 5 Q20 3 23 6" stroke="white" strokeWidth="1.5" fill="none" opacity="0.7" />
          <path d="M32 5 Q34 3 31 6" stroke="white" strokeWidth="1.5" fill="none" opacity="0.7" />
          {!sleeping && <>
            <circle cx="24" cy="11" r="2" fill="oklch(0.25 0 0)" fillOpacity="0.6" />
            <circle cx="30" cy="10" r="2" fill="oklch(0.25 0 0)" fillOpacity="0.6" />
          </>}
          <SpriteEye sleeping={sleeping} cx="24" cy="11" r="0.8" fillOpacity="0.9" />
          <SpriteEye sleeping={sleeping} cx="30" cy="10" r="0.8" fillOpacity="0.9" />
          <path d="M25 15 Q27 17 29 15" stroke="oklch(0.25 0 0)" strokeOpacity="0.5" strokeWidth="1.5" fill="none" strokeLinecap="round" />
          <path d="M26 16 L26 17 M28 16 L28 17" stroke="white" strokeWidth="0.8" strokeLinecap="round" opacity="0.6" />
        </g>
        
        <g transform={`rotate(${sleeping ? -44 : seated ? -110 : armSwing + 40}, 20, 22)`}>
          <path d="M20 22 Q14 28 10 32" stroke="white" strokeWidth="4" fill="none" strokeLinecap="round" opacity="0.9" />
          <ellipse cx="9" cy="33" rx="2.5" ry="2" fill="white" fillOpacity="0.9" />
          <path d="M7 32 L6 34 M9 33 L9 36 M11 32 L12 34" stroke="white" strokeWidth="1" fill="none" strokeLinecap="round" opacity="0.7" />
        </g>
        
        <g transform={`rotate(${sleeping ? 68 : seated ? 105 : -armSwing + 50}, 34, 22)`}>
          <path d="M34 22 Q40 26 44 28" stroke="white" strokeWidth="4" fill="none" strokeLinecap="round" opacity="0.9" />
          <ellipse cx="45" cy="29" rx="2.5" ry="2" fill="white" fillOpacity="0.9" />
          <path d="M43 28 L42 30 M45 29 L45 32 M47 28 L48 30" stroke="white" strokeWidth="1" fill="none" strokeLinecap="round" opacity="0.7" />
        </g>
        
        <g transform={`rotate(${sleeping ? -8 : seated ? 76 : legSwing}, 24, 34)`}>
          <path d="M24 34 Q22 40 20 46" stroke="white" strokeWidth="4" fill="none" strokeLinecap="round" />
          <ellipse cx="19" cy="47" rx="3" ry="1.5" fill="white" fillOpacity="0.9" />
        </g>
        <g transform={`rotate(${sleeping ? 11 : seated ? -76 : -legSwing * 0.8}, 30, 34)`}>
          <path d="M30 34 Q32 40 34 46" stroke="white" strokeWidth="4" fill="none" strokeLinecap="round" />
          <ellipse cx="35" cy="47" rx="3" ry="1.5" fill="white" fillOpacity="0.9" />
        </g>
      </g>
    </svg>
  )
}

function RunningTRex({ legPhase, seated, sleeping }: AnimalSpriteProps) {
  const legSwing = Math.sin(legPhase) * 30
  const armWiggle = Math.sin(legPhase * 2) * 10
  const tailWave = Math.sin(legPhase * 0.8) * 12
  const bodyBob = Math.abs(Math.sin(legPhase)) * 3
  const jawSnap = Math.abs(Math.sin(legPhase * 1.5)) * 4
  
  return (
    <svg viewBox={sleeping ? '-13 0 76 55' : '-20 0 80 55'} preserveAspectRatio={seated ? 'xMidYMax meet' : undefined} className="w-full h-full">
      <g transform={sleeping ? 'translate(0 17)' : seated ? 'translate(0 15) rotate(-21 24 31)' : `translate(0, ${-bodyBob})`}>
        <path 
          d={`M10 28 Q${6 + tailWave} 26 ${2 + tailWave * 0.8} 22 Q${-2 + tailWave * 0.6} 18 ${-4 + tailWave * 0.4} 14`}
          transform={sleeping ? 'rotate(-38 10 28)' : seated ? 'rotate(-34 10 28)' : undefined}
          stroke="white" 
          strokeWidth="6" 
          fill="none" 
          strokeLinecap="round" 
          opacity="0.9"
        />
        <ellipse cx="24" cy="26" rx="16" ry="12" fill="white" fillOpacity="0.9" />
        <g transform={sleeping ? 'translate(-1 8)' : undefined}>
          <ellipse cx="42" cy="20" rx="12" ry="10" fill="white" fillOpacity="0.9" />
          <path d={`M50 ${22 + jawSnap} Q54 ${24 + jawSnap} 58 ${22 + jawSnap * 0.5}`}
            stroke="white" strokeWidth="5" fill="none" strokeLinecap="round" opacity="0.9" />
          <path d={`M50 ${18 - jawSnap * 0.5} Q54 ${16 - jawSnap * 0.5} 58 ${18}`}
            stroke="white" strokeWidth="5" fill="none" strokeLinecap="round" opacity="0.9" />
          <path d={`M52 ${19 + jawSnap * 0.2} L53 ${21 + jawSnap * 0.3} M55 ${19 + jawSnap * 0.15} L56 ${21 + jawSnap * 0.25}`}
            stroke="white" strokeWidth="1.5" fill="none" strokeLinecap="round" opacity="0.7" />
          {!sleeping && <circle cx="46" cy="16" r="3" fill="oklch(0.25 0 0)" fillOpacity="0.5" />}
          <SpriteEye sleeping={sleeping} cx="46" cy="16" r="1.5" fillOpacity="0.8" />
          <path d="M38 12 L36 6" stroke="white" strokeWidth="2" fill="none" strokeLinecap="round" opacity="0.8" />
          <path d="M42 11 L42 5" stroke="white" strokeWidth="2" fill="none" strokeLinecap="round" opacity="0.8" />
        </g>
        <g transform={`rotate(${sleeping ? -91 : armWiggle}, 34, 28)`}>
          <path d="M34 28 Q32 32 30 36" stroke="white" strokeWidth="3" fill="none" strokeLinecap="round" opacity="0.9" />
          <path d="M30 36 L28 38 M30 36 L31 39" stroke="white" strokeWidth="1.5" fill="none" strokeLinecap="round" opacity="0.8" />
        </g>
        <g transform={`rotate(${sleeping ? -84 : -armWiggle}, 30, 28)`}>
          <path d="M30 28 Q28 32 26 36" stroke="white" strokeWidth="3" fill="none" strokeLinecap="round" opacity="0.85" />
          <path d="M26 36 L24 38 M26 36 L27 39" stroke="white" strokeWidth="1.5" fill="none" strokeLinecap="round" opacity="0.75" />
        </g>
        <g transform={`rotate(${sleeping ? 98 : seated ? -90 : legSwing}, 20, 34)`}>
          <path d="M20 34 Q18 42 16 50" stroke="white" strokeWidth="6" fill="none" strokeLinecap="round" />
          <path d="M16 50 L12 52 M16 50 L16 54 M16 50 L20 52" stroke="white" strokeWidth="2.5" fill="none" strokeLinecap="round" opacity="0.9" />
        </g>
        <g transform={sleeping ? 'translate(0 -1) rotate(104 28 34)' : `rotate(${seated ? -58 : -legSwing}, 28, 34)`}>
          <path d="M28 34 Q30 42 32 50" stroke="white" strokeWidth="6" fill="none" strokeLinecap="round" />
          <path d="M32 50 L28 52 M32 50 L32 54 M32 50 L36 52" stroke="white" strokeWidth="2.5" fill="none" strokeLinecap="round" opacity="0.9" />
        </g>
      </g>
    </svg>
  )
}

function RunningAlligator({ legPhase, seated, sleeping }: AnimalSpriteProps) {
  const legSwing = Math.sin(legPhase) * 20
  const tailWave = Math.sin(legPhase * 0.8) * 10
  const bodyWiggle = Math.sin(legPhase * 1.2) * 2
  const jawOpen = Math.abs(Math.sin(legPhase * 1.5)) * 3
  
  return (
    <svg viewBox="-15 0 70 40" preserveAspectRatio={seated ? 'xMidYMax meet' : undefined} className="w-full h-full">
      <g transform={sleeping ? 'translate(-2 10)' : seated ? 'translate(-1 8) rotate(-5 20 24)' : `translate(0, ${bodyWiggle})`}>
        <path 
          d={`M6 22 Q${2 + tailWave} 20 ${-2 + tailWave * 0.8} 18 Q${-6 + tailWave * 0.6} 16 ${-10 + tailWave * 0.4} 16`}
          transform={sleeping ? 'translate(1 0) rotate(-27 6 22)' : seated ? 'rotate(-27 6 22)' : undefined}
          stroke="white" 
          strokeWidth="5" 
          fill="none" 
          strokeLinecap="round" 
          opacity="0.9"
        />
        <ellipse cx="20" cy="22" rx="16" ry="8" fill="white" fillOpacity="0.9" />
        <path d="M14 16 L16 14 M18 15 L20 12 M22 15 L24 12 M26 16 L28 14" stroke="white" strokeWidth="1.5" fill="none" strokeLinecap="round" opacity="0.7" />
        <ellipse cx="40" cy="20" rx="8" ry="6" fill="white" fillOpacity="0.9" />
        <path 
          d={`M46 ${22 + jawOpen * 0.5} Q50 ${23 + jawOpen} 54 ${22 + jawOpen * 0.5}`}
          stroke="white" 
          strokeWidth="4" 
          fill="none" 
          strokeLinecap="round" 
          opacity="0.9"
        />
        <path 
          d={`M46 ${18 - jawOpen * 0.3} Q50 ${17 - jawOpen * 0.5} 54 ${18 - jawOpen * 0.3}`}
          stroke="white" 
          strokeWidth="4" 
          fill="none" 
          strokeLinecap="round" 
          opacity="0.9"
        />
        <path 
          d={`M48 ${21 + jawOpen * 0.3} L49 ${23 + jawOpen * 0.4} M51 ${21 + jawOpen * 0.3} L52 ${23 + jawOpen * 0.4}`}
          stroke="white" 
          strokeWidth="1" 
          fill="none" 
          strokeLinecap="round" 
          opacity="0.6"
        />
        {!sleeping && <circle cx="42" cy="16" r="2" fill="oklch(0.25 0 0)" fillOpacity="0.5" />}
        <SpriteEye sleeping={sleeping} cx="42" cy="16" r="1" fillOpacity="0.8" />
        <ellipse cx="44" cy="14" rx="1.5" ry="1" fill="white" fillOpacity="0.7" />
        <g transform={`rotate(${sleeping ? -102 : seated ? -88 : legSwing}, 28, 28)`}>
          <path d="M28 28 Q30 32 28 36" stroke="white" strokeWidth="3" fill="none" strokeLinecap="round" />
          <path d="M28 36 L26 38 M28 36 L28 39 M28 36 L30 38" stroke="white" strokeWidth="1.5" fill="none" strokeLinecap="round" opacity="0.8" />
        </g>
        <g transform={`rotate(${sleeping ? -100 : seated ? -87 : -legSwing}, 32, 28)`}>
          <path d="M32 28 Q34 32 32 36" stroke="white" strokeWidth="3" fill="none" strokeLinecap="round" />
          <path d="M32 36 L30 38 M32 36 L32 39 M32 36 L34 38" stroke="white" strokeWidth="1.5" fill="none" strokeLinecap="round" opacity="0.8" />
        </g>
        <g transform={`rotate(${sleeping ? 102 : seated ? 90 : -legSwing}, 12, 28)`}>
          <path d="M12 28 Q10 32 12 36" stroke="white" strokeWidth="3" fill="none" strokeLinecap="round" />
          <path d="M12 36 L10 38 M12 36 L12 39 M12 36 L14 38" stroke="white" strokeWidth="1.5" fill="none" strokeLinecap="round" opacity="0.8" />
        </g>
        <g transform={`rotate(${sleeping ? 95 : seated ? -82 : legSwing}, 16, 28)`}>
          <path d="M16 28 Q18 32 16 36" stroke="white" strokeWidth="3" fill="none" strokeLinecap="round" />
          <path d="M16 36 L14 38 M16 36 L16 39 M16 36 L18 38" stroke="white" strokeWidth="1.5" fill="none" strokeLinecap="round" opacity="0.8" />
        </g>
      </g>
    </svg>
  )
}

function SwimmingAnglerfish({ legPhase, seated, sleeping }: AnimalSpriteProps) {
  const bodyWave = Math.sin(legPhase * 1.2) * 3
  const tailSwish = Math.sin(legPhase * 1.5) * 20
  const finWave = Math.sin(legPhase * 2) * 15
  const lureGlow = 0.5 + Math.abs(Math.sin(legPhase * 3)) * 0.5
  const lureBob = Math.sin(legPhase * 2) * 3
  const jawOpen = Math.abs(Math.sin(legPhase * 1.2)) * 4
  
  return (
    <svg viewBox="-5 0 60 45" preserveAspectRatio={seated ? 'xMidYMax meet' : undefined} className="w-full h-full">
      <g transform={sleeping ? 'translate(0 9)' : seated ? 'translate(0 7.5) rotate(-7 28 26)' : `translate(0, ${bodyWave})`}>
        <g transform={`rotate(${seated ? -12 : tailSwish}, 12, 22)`}>
          <path 
            d="M12 22 Q6 18 2 22 Q6 26 12 22" 
            fill="white" 
            fillOpacity="0.85"
          />
        </g>
        <ellipse cx="28" cy="22" rx="18" ry="14" fill="white" fillOpacity="0.9" />
        <path d="M18 12 Q16 8 20 10" stroke="white" strokeWidth="2" fill="none" strokeLinecap="round" opacity="0.8" />
        <path d="M24 10 Q24 6 28 8" stroke="white" strokeWidth="2" fill="none" strokeLinecap="round" opacity="0.8" />
        <path d="M32 10 Q34 6 36 9" stroke="white" strokeWidth="2" fill="none" strokeLinecap="round" opacity="0.8" />
        <path d="M20 32 Q18 36 22 34" transform={sleeping ? 'rotate(-27 20 32)' : undefined} stroke="white" strokeWidth="2" fill="none" strokeLinecap="round" opacity="0.8" />
        <path d="M28 34 Q28 38 32 36" transform={sleeping ? 'rotate(-60 28 34)' : undefined} stroke="white" strokeWidth="2" fill="none" strokeLinecap="round" opacity="0.8" />
        <g transform={`rotate(${finWave}, 20, 18)`}>
          <ellipse cx="16" cy="14" rx="6" ry="3" fill="white" fillOpacity="0.75" />
        </g>
        <g transform={`rotate(${seated ? 34 : -finWave}, 20, 26)`}>
          <ellipse cx="16" cy="30" rx="5" ry="2.5" fill="white" fillOpacity="0.75" />
        </g>
        <g transform={sleeping ? 'rotate(53 36 16)' : undefined}>
          <path d={`M36 16 Q40 ${10 + lureBob} 38 ${6 + lureBob}`}
            stroke="white" strokeWidth="1.5" fill="none" strokeLinecap="round" opacity="0.9" />
          <circle className="animal-glow" cx="38" cy={5 + lureBob} r="3" fill="white" fillOpacity={lureGlow} />
          <circle cx="38" cy={5 + lureBob} r="1.5" fill="white" fillOpacity="0.9" />
        </g>
        {!sleeping && <circle cx="32" cy="18" r="4" fill="oklch(0.25 0 0)" fillOpacity="0.5" />}
        <SpriteEye sleeping={sleeping} cx="33" cy="17" r="2" fillOpacity="0.8" />
        <path 
          d={`M40 ${20 - jawOpen * 0.3} Q46 ${18 - jawOpen * 0.5} 50 ${20 - jawOpen * 0.3}`}
          stroke="white" 
          strokeWidth="3" 
          fill="none" 
          strokeLinecap="round" 
          opacity="0.9"
        />
        <path 
          d={`M40 ${24 + jawOpen * 0.5} Q46 ${28 + jawOpen} 50 ${26 + jawOpen * 0.5}`}
          stroke="white" 
          strokeWidth="4" 
          fill="none" 
          strokeLinecap="round" 
          opacity="0.9"
        />
        <path 
          d={`M42 ${21 - jawOpen * 0.2} L43 ${19 - jawOpen * 0.3} M45 ${20 - jawOpen * 0.15} L46 ${18 - jawOpen * 0.25} M48 ${20 - jawOpen * 0.1} L49 ${18 - jawOpen * 0.2}`}
          stroke="white" 
          strokeWidth="1.5" 
          fill="none" 
          strokeLinecap="round" 
          opacity="0.7"
        />
        <path 
          d={`M42 ${25 + jawOpen * 0.3} L43 ${27 + jawOpen * 0.4} M45 ${26 + jawOpen * 0.25} L46 ${28 + jawOpen * 0.35} M48 ${26 + jawOpen * 0.2} L49 ${28 + jawOpen * 0.3}`}
          stroke="white" 
          strokeWidth="1.5" 
          fill="none" 
          strokeLinecap="round" 
          opacity="0.7"
        />
      </g>
    </svg>
  )
}

function SwimmingShark({ legPhase, seated, sleeping }: AnimalSpriteProps) {
  const bodyWave = Math.sin(legPhase * 1.2) * 2
  const tailSwish = Math.sin(legPhase * 1.8) * 25
  const finWave = Math.sin(legPhase * 2) * 10
  const jawOpen = Math.abs(Math.sin(legPhase * 1.5)) * 2
  
  return (
    <svg viewBox="-5 0 60 40" preserveAspectRatio={seated ? 'xMidYMax meet' : undefined} className="w-full h-full">
      <g transform={sleeping ? 'translate(-1.5 10)' : seated ? 'translate(-1.5 8) rotate(-5 28 23)' : `translate(0, ${bodyWave})`}>
        <g transform={`rotate(${seated ? 7 : tailSwish}, 8, 20)`}>
          <path 
            d="M8 20 Q2 14 0 20 Q2 26 8 20" 
            fill="white" 
            fillOpacity="0.85"
          />
        </g>
        <ellipse cx="28" cy="20" rx="20" ry="10" fill="white" fillOpacity="0.9" />
        <path 
          d="M28 10 L26 2 L32 10" 
          fill="white" 
          fillOpacity="0.9"
        />
        <g transform={sleeping ? 'translate(0 -2) rotate(96 20 28)' : `rotate(${seated ? 31 : finWave}, 20, 28)`}>
          <path 
            d="M20 28 L16 34 L24 28" 
            fill="white" 
            fillOpacity="0.8"
          />
        </g>
        <g transform={sleeping ? 'translate(0 -2) rotate(-98 36 28)' : `rotate(${seated ? 25 : -finWave}, 36, 28)`}>
          <path 
            d="M36 28 L32 34 L40 28" 
            fill="white" 
            fillOpacity="0.8"
          />
        </g>
        <path 
          d="M14 18 L10 14 M18 17 L16 12 M22 16 L22 11" 
          stroke="white" 
          strokeWidth="1.5" 
          fill="none" 
          strokeLinecap="round" 
          opacity="0.6"
        />
        {!sleeping && <circle cx="40" cy="18" r="2.5" fill="oklch(0.25 0 0)" fillOpacity="0.5" />}
        <SpriteEye sleeping={sleeping} cx="40" cy="18" r="1.2" fillOpacity="0.8" />
        <path 
          d={`M46 ${18 - jawOpen * 0.3} Q50 ${17 - jawOpen * 0.5} 54 ${18 - jawOpen * 0.3}`}
          stroke="white" 
          strokeWidth="3" 
          fill="none" 
          strokeLinecap="round" 
          opacity="0.9"
        />
        <path 
          d={`M46 ${22 + jawOpen * 0.5} Q50 ${24 + jawOpen} 54 ${22 + jawOpen * 0.5}`}
          stroke="white" 
          strokeWidth="4" 
          fill="none" 
          strokeLinecap="round" 
          opacity="0.9"
        />
        <path 
          d={`M48 ${19 + jawOpen * 0.2} L49 ${21 + jawOpen * 0.3} M51 ${19 + jawOpen * 0.15} L52 ${21 + jawOpen * 0.25}`}
          stroke="white" 
          strokeWidth="1.5" 
          fill="none" 
          strokeLinecap="round" 
          opacity="0.7"
        />
        <path 
          d={`M48 ${21 + jawOpen * 0.3} L49 ${23 + jawOpen * 0.4} M51 ${21 + jawOpen * 0.25} L52 ${23 + jawOpen * 0.35}`}
          stroke="white" 
          strokeWidth="1.5" 
          fill="none" 
          strokeLinecap="round" 
          opacity="0.7"
        />
      </g>
    </svg>
  )
}

function SwimmingWhale({ legPhase, seated, sleeping }: AnimalSpriteProps) {
  const bodyWave = Math.sin(legPhase * 0.8) * 2
  const tailSwish = Math.sin(legPhase * 1.2) * 20
  const finWave = Math.sin(legPhase * 1.5) * 12
  const spoutPhase = Math.sin(legPhase * 0.5)
  const showSpout = spoutPhase > 0.8
  
  return (
    <svg viewBox="-10 -5 75 55" preserveAspectRatio={seated ? 'xMidYMax meet' : undefined} className="w-full h-full">
      <g transform={sleeping ? 'translate(0 10)' : seated ? 'translate(0 10) rotate(-4 32 28)' : `translate(0, ${bodyWave})`}>
        <g transform={`rotate(${seated ? -4 : tailSwish}, 8, 24)`}>
          <path 
            d="M8 24 Q0 16 -4 24 Q0 32 8 24" 
            fill="white" 
            fillOpacity="0.85"
          />
        </g>
        <ellipse cx="32" cy="24" rx="26" ry="16" fill="white" fillOpacity="0.9" />
        <ellipse cx="32" cy="28" rx="20" ry="10" fill="white" fillOpacity="0.7" />
        <g transform={`rotate(${finWave}, 24, 14)`}>
          <path 
            d="M24 14 Q20 4 28 8 Q32 12 28 16" 
            fill="white" 
            fillOpacity="0.85"
          />
        </g>
        <g transform={`rotate(${sleeping ? 55 : seated ? 29 : -finWave * 0.7}, 20, 34)`}>
          <ellipse cx="16" cy="36" rx="6" ry="3" fill="white" fillOpacity="0.75" />
        </g>
        <g transform={`rotate(${sleeping ? -52 : seated ? -23 : finWave * 0.7}, 44, 34)`}>
          <ellipse cx="48" cy="36" rx="6" ry="3" fill="white" fillOpacity="0.75" />
        </g>
        {!sleeping && <circle cx="50" cy="20" r="3" fill="oklch(0.25 0 0)" fillOpacity="0.5" />}
        <SpriteEye sleeping={sleeping} cx="51" cy="19" r="1.5" fillOpacity="0.8" />
        <path 
          d="M56 24 Q60 26 58 28" 
          stroke="white" 
          strokeWidth="2" 
          fill="none" 
          strokeLinecap="round" 
          opacity="0.8"
        />
        {showSpout && (
          <g opacity={0.6 + (spoutPhase - 0.8) * 2}>
            <path 
              d={`M36 8 Q34 ${-2 - (spoutPhase - 0.8) * 10} 32 ${-6 - (spoutPhase - 0.8) * 8}`}
              stroke="white" 
              strokeWidth="2" 
              fill="none" 
              strokeLinecap="round"
            />
            <path 
              d={`M36 8 Q38 ${-2 - (spoutPhase - 0.8) * 10} 40 ${-6 - (spoutPhase - 0.8) * 8}`}
              stroke="white" 
              strokeWidth="2" 
              fill="none" 
              strokeLinecap="round"
            />
            <circle cx="32" cy={-8 - (spoutPhase - 0.8) * 8} r="2" fill="white" fillOpacity="0.7" />
            <circle cx="40" cy={-8 - (spoutPhase - 0.8) * 8} r="2" fill="white" fillOpacity="0.7" />
          </g>
        )}
      </g>
    </svg>
  )
}

function RunningMouse({ legPhase, seated, sleeping }: AnimalSpriteProps) {
  const legSwing = Math.sin(legPhase) * 20
  const armSwing = Math.sin(legPhase * 2) * 8
  const bodyBob = Math.abs(Math.sin(legPhase)) * 2
  const tailWave = Math.sin(legPhase * 1.5) * 15
  
  return (
    <svg viewBox="-9 0 50 40" className="w-full h-full">
      <g transform={`translate(0, ${sleeping ? 3 : seated ? 0 : -6.5 - bodyBob})`}>
        <g transform={`rotate(${sleeping ? -42 : tailWave}, 6, 32)`}>
          <path d="M6 32 Q2 30 0 26 Q-1 22 2 24" stroke="white" strokeWidth="2.5" fill="none" strokeLinecap="round" opacity="0.9" />
        </g>
        <ellipse cx="14" cy="30" rx="8" ry="7" fill="white" fillOpacity="0.9" />
        <g transform={sleeping ? 'translate(7 8) rotate(13 14 22)' : undefined}>
          <circle cx="14" cy="22" r="7" fill="white" fillOpacity="0.9" />
          <circle cx="8" cy="16" r="4.5" fill="white" />
          <circle cx="20" cy="16" r="4.5" fill="white" />
          <circle cx="8" cy="16" r="2.5" fill="var(--animal-accent)" />
          <circle cx="20" cy="16" r="2.5" fill="var(--animal-accent)" />
          <SpriteEye sleeping={sleeping} cx="11" cy="21" r="1.5" fillOpacity="0.7" />
          <SpriteEye sleeping={sleeping} cx="17" cy="21" r="1.5" fillOpacity="0.7" />
          <ellipse cx="14" cy="24" rx="2" ry="1.2" fill="var(--animal-accent)" />
          <path d="M19 23 L24 22 M19 24 H24 M19 25 L24 26 M9 23 L4 22 M9 24 H4 M9 25 L4 26"
            stroke="white" strokeWidth="0.8" strokeLinecap="round" fill="none" opacity="0.7" />
        </g>
        <g transform={`rotate(${sleeping ? -68 : seated ? -12 : armSwing}, 20, 28)`}>
          <path d="M20 28 Q23 32 21 36" stroke="white" strokeWidth="3" fill="none" strokeLinecap="round" opacity="0.9" />
          <circle cx="21" cy="37" r="2" fill="white" fillOpacity="0.9" />
        </g>
        <g transform={`rotate(${sleeping ? 65 : -armSwing * 0.5}, 8, 28)`}>
          <path d="M8 28 Q6 32 8 36" stroke="white" strokeWidth="3" fill="none" strokeLinecap="round" opacity="0.9" />
          <circle cx="8" cy="37" r="2" fill="white" fillOpacity="0.9" />
        </g>
        <g transform={`rotate(${sleeping ? 108 : seated ? 64 : legSwing}, 10, 36)`}>
          <line x1="10" y1="36" x2="8" y2="44" stroke="white" strokeWidth="2.5" strokeLinecap="round" />
          <ellipse cx="7" cy="45" rx="2" ry="1.2" fill="white" fillOpacity="0.9" />
        </g>
        <g transform={`rotate(${sleeping ? -108 : seated ? -64 : -legSwing}, 18, 36)`}>
          <line x1="18" y1="36" x2="20" y2="44" stroke="white" strokeWidth="2.5" strokeLinecap="round" />
          <ellipse cx="21" cy="45" rx="2" ry="1.2" fill="white" fillOpacity="0.9" />
        </g>
      </g>
    </svg>
  )
}

function CrawlingCaterpillar({ legPhase, seated, sleeping }: AnimalSpriteProps) {
  const segments = [[8, 5, 4], [16, 5.5, 4.5], [24, 6, 5], [32, 6.5, 5.5]]
  const headLift = sleeping ? 0 : seated ? 5 : Math.abs(Math.sin(legPhase)) * 2

  return (
    <svg viewBox="0 0 50 40" className="w-full h-full">
      {segments.map(([cx, rx, ry], index) => {
        const lift = sleeping ? 0 : seated ? index : 1 + Math.sin(legPhase - index * 0.85)
        const x = seated ? cx : cx + Math.sin(legPhase - index * 0.85) * 1.3
        return <ellipse key={cx} cx={x} cy={40 - ry - lift} rx={rx} ry={ry} fill="white" fillOpacity={0.75 + index * 0.05} />
      })}
      <g transform={`translate(0 ${17 - headLift})`}>
        <circle cx="40" cy="16" r="7" fill="white" fillOpacity="0.9" />
        <SpriteEye sleeping={sleeping} cx="37" cy="15" r="1.5" />
        <SpriteEye sleeping={sleeping} cx="43" cy="15" r="1.5" />
        <path d="M38 19 Q40 21 42 19" stroke="oklch(0.25 0 0)" strokeOpacity="0.5" strokeWidth="1.2" fill="none" strokeLinecap="round" />
        <ellipse cx="36" cy="10" rx="1.2" ry="2.5" fill="white" fillOpacity="0.8" />
        <ellipse cx="44" cy="10" rx="1.2" ry="2.5" fill="white" fillOpacity="0.8" />
      </g>
    </svg>
  )
}

function RunningPlatypus({ legPhase, seated, sleeping }: AnimalSpriteProps) {
  const legSwing = Math.sin(legPhase) * 26
  const tailWag = Math.sin(legPhase * 0.8) * 8
  const bob = Math.abs(Math.sin(legPhase)) * 1.2

  return (
    <SeatableSprite seat={sleeping ? 'translate(0 8) rotate(8 25 27)' : seated ? 'translate(0 6) rotate(-10 25 27)' : undefined}>
      <path d={`M13 26 Q8 ${23 + tailWag * 0.15} 4 ${20 + tailWag * 0.4} Q1 ${25 + tailWag * 0.55} 5 31 Q9 30 16 29 Z`}
        transform={sleeping ? 'translate(0 3)' : undefined} fill="white" fillOpacity="0.8" />
      <g transform={sleeping ? 'translate(0 3)' : seated ? undefined : `translate(0 ${-bob})`}>
        <ellipse cx="25" cy="25" rx="15" ry="10" fill="white" fillOpacity="0.9" />
        <path d="M14 20 Q9 17 8 14 M18 18 Q14 14 13 12" stroke="white" strokeWidth="2" strokeLinecap="round" opacity="0.7" />
        <g transform={`rotate(${sleeping ? 78 : seated ? -55 : legSwing}, 17, 29)`}>
          <path d="M17 28 L15 36" stroke="white" strokeWidth="3" strokeLinecap="round" />
          <path d="M15 36 Q12 39 10 37 M15 36 Q15 40 17 38 M15 36 Q19 39 20 36" stroke="oklch(0.73 0.16 45)" strokeWidth="1.5" fill="none" strokeLinecap="round" />
        </g>
        <g transform={`rotate(${sleeping ? -78 : seated ? 55 : -legSwing}, 29, 29)`}>
          <path d="M29 28 L31 36" stroke="white" strokeWidth="3" strokeLinecap="round" />
          <path d="M31 36 Q28 39 26 37 M31 36 Q31 40 33 38 M31 36 Q35 39 36 36" stroke="oklch(0.73 0.16 45)" strokeWidth="1.5" fill="none" strokeLinecap="round" />
        </g>
        <g transform={`rotate(${sleeping ? 72 : seated ? -48 : -legSwing}, 21, 28)`}>
          <path d="M21 27 L20 33" stroke="white" strokeWidth="2.5" strokeLinecap="round" />
          <ellipse cx="20" cy="34" rx="3" ry="1.2" fill="white" fillOpacity="0.8" />
        </g>
        <g transform={`rotate(${sleeping ? -72 : seated ? 48 : legSwing}, 29, 28)`}>
          <path d="M29 27 L30 33" stroke="white" strokeWidth="2.5" strokeLinecap="round" />
          <ellipse cx="30" cy="34" rx="3" ry="1.2" fill="white" fillOpacity="0.8" />
        </g>
        <ellipse cx="39" cy="20" rx="6" ry="6.5" fill="white" fillOpacity="0.85" />
        <path d="M42 19 Q49 17 54 20 Q51 24 42 23 Z" fill="oklch(0.73 0.16 45)" stroke="oklch(0.56 0.12 45)" strokeWidth="0.8" />
        {!sleeping && <circle cx="40" cy="18" r="2.1" fill="oklch(0.25 0 0)" fillOpacity="0.55" />}
        <SpriteEye sleeping={sleeping} cx="40" cy="18" r="1.15" />
        <path d="M36 13 Q34 10 36 8 M40 12 Q41 9 43 8" stroke="white" strokeWidth="1.7" fill="none" strokeLinecap="round" opacity="0.8" />
      </g>
    </SeatableSprite>
  )
}

// Hips run far back, near back, far front, near front. Diagonal pairs trot together, and the legs tuck
// under the body to sit or sleep.
function SpriteLegs({ hips, top, length, width, swing, legPhase, seated, sleeping, near, far, foot }: {
  hips: readonly [number, number, number, number]; top: number; length: number; width: number; swing: number
  legPhase: number; seated?: boolean; sleeping?: boolean; near?: string; far?: string
  foot?: (x: number, y: number) => React.ReactNode
}) {
  const stride = Math.sin(legPhase) * swing
  return (
    <>
      {hips.map((x, index) => {
        const front = index > 1
        const angle = sleeping ? front ? 95 : -82 : seated ? front ? 8 : -70 : index === 0 || index === 3 ? -stride : stride
        return (
          <g key={index} transform={`rotate(${angle}, ${x}, ${top})`}>
            <path d={`M${x} ${top}v${length}`} stroke="white" opacity={index % 2 ? near : far} strokeWidth={width} strokeLinecap="round" />
            {foot?.(x, top + length)}
          </g>
        )
      })}
    </>
  )
}

// A zigzag of spikes along an elliptical arc, alternating between tips and valleys.
function spikyArc(cx: number, cy: number, rx: number, ry: number, from: number, to: number, spikes: number) {
  return Array.from({ length: spikes * 2 + 1 }, (_, index) => {
    const angle = from + (to - from) * index / (spikes * 2)
    const reach = index % 2 ? 1 : 0.78
    return `${index ? 'L' : 'M'}${(cx + Math.cos(angle) * rx * reach).toFixed(2)} ${(cy + Math.sin(angle) * ry * reach).toFixed(2)}`
  }).join(' ')
}

const LION_MANE = `${spikyArc(36, 16, 9.6, 9.6, 0, Math.PI * 2, 9)}Z`
const HEDGEHOG_SPINES = `${spikyArc(22, 31, 14, 13, Math.PI * 0.98, Math.PI * 1.97, 9)}Z`
const HEDGEHOG_BALL = `${spikyArc(25, 30, 10, 10, 0, Math.PI * 2, 12)}Z`

function RunningFox({ legPhase, seated, sleeping }: AnimalSpriteProps) {
  const tailWag = Math.sin(legPhase) * 10
  const bob = seated || sleeping ? 0 : Math.abs(Math.sin(legPhase)) * 1.2
  const sock = 'oklch(0.3 0.03 40)'

  return (
    <SeatableSprite seat={sleeping ? 'translate(0 8.5)' : seated ? 'translate(0 7) rotate(-18 23 24)' : undefined}>
      <g transform={`translate(0 ${-bob})`}>
        <g transform={`rotate(${sleeping ? 24 : seated ? 55 : tailWag}, 13, 21)`}>
          <path d="M14 19.5 C8 13.5 2 13 0 17 C2 22 8 25 14 24 Z" fill="white" />
          <path d="M0 17 C0.5 20 2 22 4.5 22.6 C3 19.5 3 17 4 15.2 C2 15 0.6 15.8 0 17 Z" fill="white" fillOpacity="0.8" />
        </g>
        <SpriteLegs hips={[15, 18.5, 29, 32.5]} top={24} length={12.5} width={2.4} swing={30}
          legPhase={legPhase} seated={seated} sleeping={sleeping}
          foot={(x, y) => <ellipse cx={x + 0.6} cy={y} rx="1.9" ry="1.2" fill={sock} />} />
        <ellipse cx="24" cy="21" rx="12" ry="6.5" fill="white" />
        <ellipse cx="33" cy="23" rx="4" ry="3.6" fill="white" fillOpacity="0.8" />
        <g transform={sleeping ? 'translate(-2 6) rotate(14 38 16)' : undefined}>
          <path d="M33.5 13 L35 4.5 L39 11 Z M39 11 L42.5 4.5 L43 13 Z" fill="white" />
          <path d="M35.2 11.5 L35.8 7 L37.6 10.6 Z" fill={sock} fillOpacity="0.55" />
          <circle cx="38.5" cy="15.5" r="5.5" fill="white" />
          <path d="M41 13.5 L49 17.5 L42 20.5 Z" fill="white" />
          <path d="M34.5 17.5 Q39 22 48 18.5 Q44 21.5 38 21.5 Q35 20.5 34.5 17.5 Z" fill="white" fillOpacity="0.8" />
          <circle cx="48.8" cy="17.7" r="1.1" fill="oklch(0.24 0.02 40)" />
          <SpriteEye sleeping={sleeping} cx="40.5" cy="14.5" r="1.1" fill="oklch(0.22 0.03 40)" />
        </g>
      </g>
    </SeatableSprite>
  )
}

function HoppingFrog({ legPhase, seated, sleeping }: AnimalSpriteProps) {
  const leap = seated || sleeping ? 0 : Math.max(0, Math.sin(legPhase))
  const spot = 'oklch(0.45 0.12 150)'

  return (
    <SeatableSprite seat={sleeping ? 'translate(0 2)' : seated ? 'translate(0 0.5)' : undefined}>
      <g transform={`translate(0 ${-leap * 6})`}>
        <g transform={`rotate(${leap * 38}, 17, 30)`}>
          <path d="M17 30 Q8 30 10 35 L20 37" stroke="white" opacity="0.8" strokeWidth="3.4" fill="none" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M20 37 l3-1.6 M20 37 l3.4 0.4 M20 37 l2.4 1.8" stroke="white" opacity="0.8" strokeWidth="1.2" strokeLinecap="round" />
        </g>
        <ellipse cx="24" cy="29" rx="11.5" ry="7" fill="white" />
        <ellipse cx="33" cy="26" rx="7.5" ry="5.5" fill="white" />
        <ellipse cx="28" cy="32" rx="7.5" ry="3.4" fill="white" fillOpacity="0.7" />
        <circle cx="18.5" cy="25.5" r="1.6" fill={spot} />
        <circle cx="23" cy="23.5" r="1.2" fill={spot} />
        <circle cx="15.5" cy="29.5" r="1.1" fill={spot} />
        <g transform={`rotate(${-leap * 20}, 31, 31)`}>
          <path d="M31 31 L32 37 l2.6 0.6" stroke="white" strokeWidth="2.4" fill="none" strokeLinecap="round" strokeLinejoin="round" />
        </g>
        <circle cx="30" cy="21" r="3.6" fill="white" />
        <circle cx="35.5" cy="20.5" r="3.6" fill="white" />
        {!sleeping && <>
          <circle cx="30.4" cy="20.6" r="2.2" fill="oklch(0.94 0.08 100)" />
          <circle cx="35.9" cy="20.1" r="2.2" fill="oklch(0.94 0.08 100)" />
        </>}
        <SpriteEye sleeping={sleeping} cx="30.8" cy="20.6" r="1.15" />
        <SpriteEye sleeping={sleeping} cx="36.3" cy="20.1" r="1.15" />
        <path d="M31 28 Q36 30 40.4 26.2" stroke="oklch(0.33 0.08 150)" strokeWidth="0.8" fill="none" strokeLinecap="round" />
      </g>
    </SeatableSprite>
  )
}

function WaddlingPenguin({ legPhase, seated, sleeping }: AnimalSpriteProps) {
  const waddle = seated || sleeping ? 0 : Math.sin(legPhase) * 7
  const flap = seated || sleeping ? 0 : Math.sin(legPhase * 2) * 18
  const step = seated || sleeping ? 0 : Math.sin(legPhase)
  const orange = 'oklch(0.75 0.15 60)'

  return (
    <SeatableSprite seat={sleeping ? 'translate(0 1) rotate(5 25 38)' : seated ? 'translate(0 2)' : undefined}>
      <g transform={`rotate(${waddle}, 25, 38)`}>
        {[[21, 1], [28, -1]].map(([x, side]) => (
          <ellipse key={x} cx={x + 1.5} cy={37.8 - Math.max(0, step * side) * 1.6} rx="3.2" ry="1.3" fill={orange} />
        ))}
        <ellipse cx="25" cy="23.5" rx="9.5" ry="14" fill="white" />
        <ellipse cx="28" cy="26" rx="6" ry="11" fill="white" fillOpacity="0.8" />
        <circle cx="29.5" cy="12.6" r="2" fill="white" fillOpacity="0.8" />
        <ellipse cx="31" cy="17.5" rx="2" ry="1.4" fill="white" fillOpacity="0.7" />
        <path d="M31.8 12.8 L38.5 14.2 L31.8 15.6 Z" fill={orange} />
        <SpriteEye sleeping={sleeping} cx="29.8" cy="12.6" r="1.1" fill="oklch(0.2 0.02 255)" />
        <g transform={`rotate(${sleeping ? 4 : seated ? 22 : 10 + flap}, 21, 17)`}>
          <path d="M21 17 Q15 24 17 32 Q21 27 23 19 Z" fill="white" stroke="oklch(0.2 0.02 255)" strokeWidth="0.6" />
        </g>
      </g>
    </SeatableSprite>
  )
}

function FlyingOwl({ legPhase, seated, sleeping }: AnimalSpriteProps) {
  const flap = seated || sleeping ? 0 : Math.sin(legPhase * 2) * 32
  const bob = seated || sleeping ? 0 : Math.abs(Math.sin(legPhase)) * 1.5
  const amber = 'oklch(0.86 0.15 88)'
  const talon = 'oklch(0.72 0.13 70)'

  return (
    <SeatableSprite seat={sleeping ? 'translate(0 2)' : seated ? 'translate(0 1)' : undefined}>
      <g transform={`translate(0 ${-bob})`}>
        <g transform={`rotate(${-flap * 0.7}, 27, 19)`}>
          <path d="M27 19 Q36 15 39 24 Q35 30 29 30 Z" fill="white" fillOpacity="0.8" />
        </g>
        <path d="M24 35.5 v2.8 M28 35.5 v2.8" stroke={talon} strokeWidth="1.6" strokeLinecap="round" />
        <ellipse cx="26" cy="25" rx="10" ry="11.5" fill="white" />
        <path d="M21 26 l2 1.5 2-1.5 M25 30 l2 1.5 2-1.5 M29 26 l2 1.5 2-1.5" stroke="white" opacity="0.7" strokeWidth="1" fill="none" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M18.5 13 L19 4.5 L24 10.5 Z M33.5 10.5 L36.5 4.5 L36.5 13 Z" fill="white" />
        <ellipse cx="29" cy="17" rx="7.2" ry="6" fill="white" fillOpacity="0.8" />
        {!sleeping && <>
          <circle cx="26" cy="16.5" r="2.7" fill={amber} />
          <circle cx="32" cy="16.5" r="2.7" fill={amber} />
        </>}
        <SpriteEye sleeping={sleeping} cx="26.4" cy="16.5" r="1.4" />
        <SpriteEye sleeping={sleeping} cx="32.4" cy="16.5" r="1.4" />
        <path d="M28.3 19 L29.9 19 L29.1 22 Z" fill={talon} />
        <g transform={`rotate(${flap}, 22, 19)`}>
          <path d="M22 18 Q13 20 14 31 Q19 33 24 27 Z" fill="white" fillOpacity="0.8" stroke="oklch(0.38 0.06 55)" strokeWidth="0.6" />
        </g>
      </g>
    </SeatableSprite>
  )
}

function FlyingBat({ legPhase, seated, sleeping }: AnimalSpriteProps) {
  const folded = seated || sleeping
  const flap = folded ? 0 : Math.sin(legPhase * 2) * 34
  const hover = folded ? 0 : Math.sin(legPhase * 2 + 1) * 1.5

  return (
    <SeatableSprite seat={sleeping ? 'translate(0 4)' : seated ? 'translate(0 3)' : undefined}>
      <g transform={`translate(0 ${hover})`}>
        {!folded && <g transform={`rotate(${flap}, 27, 21)`}>
          <path d="M27 21 Q35 9 47 12 Q43 15 44 19 Q40 17 38 22 Q35 19 32 23 Q30 20 27 24 Z" fill="white" fillOpacity="0.7" />
        </g>}
        <path d="M23 32 l-1.5 4.5 M27 32 l1.5 4.5" stroke="white" strokeWidth="1.3" strokeLinecap="round" />
        <ellipse cx="25" cy="25" rx="5.5" ry="7.5" fill="white" />
        <path d="M25.5 14.5 L24.5 7 L29 12.5 Z M29.5 12.5 L33 6.5 L32.5 14 Z" fill="white" />
        <circle cx="29" cy="16" r="4.6" fill="white" />
        <ellipse cx="32.8" cy="17.2" rx="1.9" ry="1.3" fill="white" fillOpacity="0.8" />
        <path d="M31 19.4 l0.5 1.6 0.5-1.6 Z M32.4 19.2 l0.45 1.4 0.45-1.4 Z" fill="oklch(0.98 0 0)" />
        <SpriteEye sleeping={sleeping} cx="30.2" cy="15.3" r="0.95" fill="oklch(0.92 0.1 95)" />
        {folded
          ? <path d="M21 19 Q16 26 21 33 Q26 31 25 21 Z" fill="white" fillOpacity="0.8" />
          : <g transform={`rotate(${-flap}, 23, 21)`}>
            <path d="M23 21 Q15 9 3 12 Q7 15 6 19 Q10 17 12 22 Q15 19 18 23 Q20 20 23 24 Z" fill="white" fillOpacity="0.8" />
          </g>}
      </g>
    </SeatableSprite>
  )
}

function FlutteringButterfly({ legPhase, seated, sleeping }: AnimalSpriteProps) {
  const resting = seated || sleeping
  const open = resting ? 1 : 0.25 + 0.75 * Math.abs(Math.cos(legPhase * 2))
  const bob = resting ? 0 : Math.sin(legPhase * 2) * 1.5
  const ink = 'oklch(0.27 0.03 280)'

  return (
    <SeatableSprite seat={sleeping ? 'translate(0 2)' : seated ? 'translate(0 1)' : undefined}>
      <g transform={`translate(0 ${bob})`}>
        <path d="M25 33 l-1.5 5 M28 33 l0 5 M31 32.5 l1.5 5" stroke={ink} strokeWidth="0.7" strokeLinecap="round" />
        <g transform={`translate(0 30.5) scale(1 ${open}) translate(0 -30.5)`}>
          <path d="M24 30 C14 32 8 28 9.5 21 C11 16.5 17 17 20 22 C22 26 23 28 24 30 Z" fill="white" fillOpacity="0.8" stroke={ink} strokeWidth="0.7" />
          <path d="M28 30 C33 22 34 12 29 8 C22 5.5 15 12 18 22 C20 26 24 29 28 30 Z" fill="white" stroke={ink} strokeWidth="0.7" />
          <path d="M28 30 L26 12 M28 30 L20 16 M24 30 L13 22" stroke={ink} strokeWidth="0.5" fill="none" opacity="0.6" />
          <circle cx="27.5" cy="10.5" r="1.5" fill="white" fillOpacity="0.7" />
          <circle cx="22" cy="10.5" r="1.1" fill="white" fillOpacity="0.7" />
          <circle cx="13" cy="22.5" r="1.2" fill="white" fillOpacity="0.7" />
        </g>
        <ellipse cx="26" cy="31.5" rx="7" ry="1.7" fill={ink} />
        <circle cx="33.5" cy="30.5" r="2" fill={ink} />
        <path d="M34.5 29 Q37 24 39 23 M33.8 28.8 Q35 23 36.5 21.5" stroke={ink} strokeWidth="0.7" fill="none" strokeLinecap="round" />
        <circle cx="39" cy="23" r="0.7" fill={ink} />
        <circle cx="36.5" cy="21.5" r="0.7" fill={ink} />
        <SpriteEye sleeping={sleeping} cx="34.3" cy="30.1" r="0.7" fill="oklch(0.92 0.02 90)" />
      </g>
    </SeatableSprite>
  )
}

function BuzzingBee({ legPhase, seated, sleeping }: AnimalSpriteProps) {
  const buzz = seated || sleeping ? 0 : Math.sin(legPhase * 5) * 28
  const bob = seated || sleeping ? 0 : Math.sin(legPhase * 2) * 1.2
  const ink = 'oklch(0.24 0.03 60)'
  const pale = 'oklch(0.95 0.02 90)'
  const wing = { fill: 'oklch(0.95 0.03 230)', fillOpacity: 0.8, stroke: 'oklch(0.7 0.04 230)', strokeWidth: 0.5 }

  return (
    <SeatableSprite seat={sleeping ? 'translate(0 2.5)' : seated ? 'translate(0 1.5)' : undefined}>
      <g transform={`translate(0 ${bob})`}>
        <g transform={`rotate(${-16 - buzz * 0.8}, 27, 23)`}>
          <ellipse cx="26" cy="15.5" rx="4.2" ry="7.5" transform="rotate(10 26 15.5)" {...wing} />
        </g>
        <path d="M22 34 l-1.5 4.4 M26 34.6 l0 4.3 M30 34 l1.5 4.4" stroke={ink} strokeWidth="1" strokeLinecap="round" />
        <path d="M16 28 L11 29 L16 30.4 Z" fill={ink} />
        <ellipse cx="25" cy="29" rx="10" ry="6.6" fill="white" />
        <path d="M20 23.3 Q18.5 29 20 34.7 M25 22.4 Q23.3 29 25 35.6 M30 23.3 Q28.5 29 30 34.7" stroke={ink} strokeWidth="2.2" fill="none" />
        <circle cx="36" cy="26" r="4.6" fill={ink} />
        <path d="M37.5 22 Q38.5 17 41.5 16 M35.8 21.6 Q35.5 16.5 37.5 15" stroke={ink} strokeWidth="0.8" fill="none" strokeLinecap="round" />
        <SpriteEye sleeping={sleeping} cx="37.6" cy="25" r="1.2" fill={pale} />
        <path d="M37.8 28.3 q1.4 0.8 2.6-0.3" stroke={pale} strokeWidth="0.6" fill="none" strokeLinecap="round" />
        <g transform={`rotate(${buzz}, 25, 23)`}>
          <ellipse cx="21.5" cy="15.5" rx="4.8" ry="8" transform="rotate(-22 21.5 15.5)" {...wing} />
        </g>
      </g>
    </SeatableSprite>
  )
}

function PloddingTurtle({ legPhase, seated, sleeping }: AnimalSpriteProps) {
  const stride = Math.sin(legPhase) * 16
  const nod = seated || sleeping ? 0 : Math.sin(legPhase * 2) * 0.6

  return (
    <SeatableSprite seat={sleeping ? 'translate(0 3)' : seated ? 'translate(0 1.5)' : undefined}>
      <path d="M9 27 L3 29.5 L9 30.5 Z" fill="white" fillOpacity="0.8" />
      {[[13, -stride], [18, stride], [33, stride], [38, -stride]].map(([x, angle]) => (
        <g key={x} transform={`rotate(${sleeping ? 0 : seated ? x < 25 ? 40 : -40 : angle}, ${x}, 28)`}>
          <path d={`M${x} 28 v${sleeping ? 4 : 8}`} stroke="white" opacity="0.8" strokeWidth="4.2" strokeLinecap="round" />
        </g>
      ))}
      <g transform={sleeping ? 'translate(-6 3)' : `translate(0 ${nod})`}>
        <path d="M38 27 Q42 22 45 23" stroke="white" opacity="0.8" strokeWidth="4.5" strokeLinecap="round" fill="none" />
        <circle cx="45.5" cy="23" r="4" fill="white" fillOpacity="0.8" />
        <SpriteEye sleeping={sleeping} cx="46.6" cy="21.8" r="0.95" />
        <path d="M46 25.3 q1.4 0.7 2.8-0.4" stroke="oklch(0.3 0.04 130)" strokeWidth="0.6" fill="none" strokeLinecap="round" />
      </g>
      <path d="M7 29 Q8 11 25 11 Q42 11 43 29 Z" fill="white" />
      <path d="M17 13.5 L20 21 H30 L33 13.5 M20 21 L14 28.5 M30 21 L36 28.5 M9.5 21 H16 M34 21 H40.5" stroke="white" opacity="0.7" strokeWidth="1.2" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M6 29 H44" stroke="white" opacity="0.7" strokeWidth="2.6" strokeLinecap="round" />
    </SeatableSprite>
  )
}

function CrawlingOctopus({ legPhase, seated, sleeping }: AnimalSpriteProps) {
  const still = seated || sleeping
  const bob = still ? 0 : Math.abs(Math.sin(legPhase)) * 1.2
  const reach = sleeping ? 5 : 11

  return (
    <SeatableSprite seat={sleeping ? 'translate(0 5.5)' : seated ? 'translate(0 1)' : undefined}>
      <g transform={`translate(0 ${-bob})`}>
        {[12, 17, 22, 27, 32, 37].map((x, index) => {
          const wave = still ? 0 : Math.sin(legPhase + index * 1.1) * 3
          const curl = index < 3 ? -3 : 3
          return (
            <path key={x} d={`M${x} 23 Q${x - 2 + wave} ${23 + reach * 0.6} ${x + wave * 0.5} ${23 + reach} q${curl} 1.5 ${curl * 1.3} -1.2`}
              stroke="white" opacity={index % 2 ? '0.8' : undefined} strokeWidth="3" fill="none" strokeLinecap="round" />
          )
        })}
        <path d="M10 24 C6 8 22 1 32 6 C40 10 40 20 36 25 C28 28 16 28 10 24 Z" fill="white" />
        <circle cx="18" cy="12" r="1.5" fill="white" fillOpacity="0.8" />
        <circle cx="23" cy="8.5" r="1.1" fill="white" fillOpacity="0.8" />
        <circle cx="14.5" cy="18" r="1" fill="white" fillOpacity="0.8" />
        <circle cx="31" cy="19" r="2.6" fill="white" fillOpacity="0.7" />
        <circle cx="36" cy="18.6" r="2.4" fill="white" fillOpacity="0.7" />
        <SpriteEye sleeping={sleeping} cx="31.6" cy="19.2" r="1.2" />
        <SpriteEye sleeping={sleeping} cx="36.5" cy="18.8" r="1.1" />
        <path d="M32.5 23.4 q1.6 1.1 3.2 0" stroke="oklch(0.35 0.1 20)" strokeWidth="0.7" fill="none" strokeLinecap="round" />
      </g>
    </SeatableSprite>
  )
}

function ScuttlingCrab({ legPhase, seated, sleeping }: AnimalSpriteProps) {
  const step = seated || sleeping ? 0 : Math.sin(legPhase * 2) * 1.6
  const snap = sleeping ? 0 : Math.max(0, Math.sin(legPhase * 1.5)) * 24
  const droop = sleeping ? 6 : 0
  const eyeWhite = 'oklch(0.97 0.01 90)'
  // The right half mirrors the left half across the shell's middle.
  const side = (mirror: boolean) => (
    <g transform={mirror ? 'translate(50 0) scale(-1 1)' : undefined}>
      {[0, 1, 2].map(index => {
        const lift = (index % 2 ? -step : step) * (mirror ? -1 : 1)
        return <path key={index} d={`M${18 - index * 2.5} ${28 + index} l-5 ${2 + lift} l-1.5 ${5 - lift}`}
          stroke="white" opacity="0.8" strokeWidth="1.6" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      })}
      <path d={`M15 25 Q8 ${24 + droop} 8 ${19 + droop}`} stroke="white" strokeWidth="2.4" fill="none" strokeLinecap="round" />
      <g transform={`translate(0 ${droop})`}>
        <path d="M5.5 16.5 Q4 11 6.5 10 Q6.8 13 8 15.5 Z" fill="white" />
        <g transform={`rotate(${mirror ? snap * 0.6 : snap}, 9, 16.5)`}>
          <path d="M10.5 16.5 Q12 11 9.5 10 Q9.2 13 8 15.5 Z" fill="white" />
        </g>
        <ellipse cx="8" cy="18" rx="3.4" ry="3" fill="white" />
      </g>
    </g>
  )

  return (
    <SeatableSprite seat={sleeping ? 'translate(0 3)' : seated ? 'translate(0 1.5)' : undefined}>
      {side(false)}
      {side(true)}
      <path d={`M22 22 V${15 + droop} M28 22 V${15 + droop}`} stroke="white" strokeWidth="1.4" strokeLinecap="round" />
      <circle cx="22" cy={14 + droop} r="2.1" fill={eyeWhite} />
      <circle cx="28" cy={14 + droop} r="2.1" fill={eyeWhite} />
      <SpriteEye sleeping={sleeping} cx="22.5" cy={14 + droop} r="1" />
      <SpriteEye sleeping={sleeping} cx="28.5" cy={14 + droop} r="1" />
      <ellipse cx="25" cy="27" rx="12" ry="7" fill="white" />
      <path d="M17 24.5 q2-2 4 0 M29 24.5 q2-2 4 0" stroke="white" opacity="0.7" strokeWidth="0.9" fill="none" strokeLinecap="round" />
      <path d="M23 29 q2 1.4 4 0" stroke="oklch(0.3 0.08 30)" strokeWidth="0.7" fill="none" strokeLinecap="round" />
    </SeatableSprite>
  )
}

function StompingElephant({ legPhase, seated, sleeping }: AnimalSpriteProps) {
  const earFlap = sleeping ? 0 : Math.sin(legPhase * 2) * 7
  const trunkSwing = sleeping ? 0 : Math.sin(legPhase) * 6

  return (
    <SeatableSprite seat={sleeping ? 'translate(0 8.5)' : seated ? 'translate(0 7) rotate(-14 22 27)' : undefined}>
      <path d="M8 19 Q4 23 5 29" stroke="white" strokeWidth="1.3" fill="none" strokeLinecap="round" />
      <path d="M5 29 l-1 2.5 M5 29 l0.8 2.6" stroke="oklch(0.35 0.02 250)" strokeWidth="1" strokeLinecap="round" />
      <SpriteLegs hips={[12, 16.5, 27, 31.5]} top={27} length={9.5} width={5.2} swing={15}
        legPhase={legPhase} seated={seated} sleeping={sleeping}
        foot={(x, y) => <path d={`M${x - 1.8} ${y + 1.5} h3.6`} stroke="white" opacity="0.7" strokeWidth="1" strokeLinecap="round" />} />
      <ellipse cx="22" cy="21" rx="15" ry="11" fill="white" />
      <g transform={`rotate(${trunkSwing}, 43, 20)`}>
        <path d={sleeping ? 'M43 19 Q47 24 46 28 Q45 30 47.5 30.5' : 'M43 19 Q48 26 45.5 32 Q44.5 35 46.5 36'} stroke="white" strokeWidth="3.6" fill="none" strokeLinecap="round" />
      </g>
      <circle cx="37" cy="16" r="8.5" fill="white" />
      <path d="M41 22 Q43.5 25.5 47 25" stroke="oklch(0.96 0.02 90)" strokeWidth="1.7" fill="none" strokeLinecap="round" />
      <g transform={`rotate(${earFlap}, 34, 11)`}>
        <path d="M34 9 C26 8 25 18 27 23 C29 27 34 26 36 21 C37 17 37 11 34 9 Z" fill="white" fillOpacity="0.8" stroke="oklch(0.5 0.02 250)" strokeWidth="0.6" />
      </g>
      <SpriteEye sleeping={sleeping} cx="40" cy="14" r="1.1" />
    </SeatableSprite>
  )
}

function GallopingGiraffe({ legPhase, seated, sleeping }: AnimalSpriteProps) {
  const nod = sleeping ? 0 : Math.sin(legPhase * 2) * 4
  const tailSwing = Math.sin(legPhase) * 12
  const spot = 'oklch(0.56 0.11 52)'

  return (
    <SeatableSprite viewBox="-8 -14 66 53" seat={sleeping ? 'translate(0 11)' : seated ? 'translate(0 10)' : undefined}>
      <g transform={`rotate(${sleeping ? 40 : seated ? 50 : tailSwing}, 12, 20)`}>
        <path d="M12 20 Q9 26 9 30" stroke="white" strokeWidth="1.2" fill="none" strokeLinecap="round" />
        <ellipse cx="9" cy="31" rx="1.4" ry="2.2" fill={spot} />
      </g>
      <SpriteLegs hips={[14, 17, 27.5, 30.5]} top={24} length={14} width={2.3} swing={26}
        legPhase={legPhase} seated={seated} sleeping={sleeping}
        foot={(x, y) => <path d={`M${x - 1.1} ${y + 0.9} h2.2`} stroke="oklch(0.3 0.03 50)" strokeWidth="1.6" strokeLinecap="round" />} />
      <ellipse cx="22" cy="21" rx="11.5" ry="6.5" fill="white" />
      {[[15, 19, 2.2, 1.6], [21, 23.5, 2.4, 1.7], [25.5, 18.5, 2, 1.5], [29.5, 22.5, 1.6, 1.3], [16.5, 24.2, 1.3, 1.1]].map(([cx, cy, rx, ry]) => (
        <ellipse key={cx} cx={cx} cy={cy} rx={rx} ry={ry} fill={spot} />
      ))}
      <g transform={`rotate(${sleeping ? -98 : seated ? -6 : nod}, 30, 19)`}>
        <path d="M26.3 19 L35.8 -2" stroke="white" opacity="0.8" strokeWidth="1.4" strokeLinecap="round" />
        <path d="M28.5 20 L38 -1" stroke="white" strokeWidth="5.2" strokeLinecap="round" />
        {[[31.8, 12.5], [34.4, 6.6], [36.6, 1.8]].map(([cx, cy]) => (
          <ellipse key={cx} cx={cx} cy={cy} rx="1.3" ry="1" fill={spot} />
        ))}
        <path d="M37.5 -4.5 L36.6 -9 M40 -5 L40.2 -9.6" stroke="white" opacity="0.8" strokeWidth="1.3" strokeLinecap="round" />
        <circle cx="36.6" cy="-9.3" r="1" fill={spot} />
        <circle cx="40.2" cy="-9.9" r="1" fill={spot} />
        <ellipse cx="35.6" cy="-3.6" rx="2.1" ry="0.9" transform="rotate(-25 35.6 -3.6)" fill="white" fillOpacity="0.8" />
        <ellipse cx="41" cy="-2" rx="5.5" ry="3.2" transform="rotate(18 41 -2)" fill="white" />
        <ellipse cx="45" cy="0.2" rx="2.3" ry="1.9" fill="white" fillOpacity="0.8" />
        <circle cx="46.2" cy="-0.2" r="0.45" fill="oklch(0.3 0.03 50)" />
        <SpriteEye sleeping={sleeping} cx="40.8" cy="-3.2" r="1" />
      </g>
    </SeatableSprite>
  )
}

function ProwlingLion({ legPhase, seated, sleeping }: AnimalSpriteProps) {
  const tailCurve = Math.sin(legPhase) * 8

  return (
    <SeatableSprite seat={sleeping ? 'translate(0 10)' : seated ? 'translate(0 8.5) rotate(-22 24 23)' : undefined}>
      <g transform={sleeping ? 'rotate(-40 11 19)' : seated ? 'rotate(30 11 19)' : undefined}>
        <path d={`M11 19 Q3 ${21 + tailCurve * 0.4} ${4 + tailCurve * 0.3} 30`} stroke="white" strokeWidth="2" fill="none" strokeLinecap="round" />
        <ellipse cx={4 + tailCurve * 0.3} cy="31" rx="1.6" ry="2.2" fill="white" fillOpacity="0.8" />
      </g>
      <SpriteLegs hips={[14, 18, 29, 33]} top={24} length={14} width={3} swing={32}
        legPhase={legPhase} seated={seated} sleeping={sleeping}
        foot={(x, y) => <ellipse cx={x + 0.6} cy={y} rx="1.9" ry="1.2" fill="white" fillOpacity="0.7" />} />
      <ellipse cx="23" cy="20.5" rx="13" ry="7" fill="white" />
      <g transform={sleeping ? 'translate(-2 6) rotate(10 38 16)' : undefined}>
        <path d={LION_MANE} fill="white" fillOpacity="0.8" stroke="white" opacity="0.8" strokeWidth="1.5" strokeLinejoin="round" />
        <circle cx="35.5" cy="11.2" r="1.8" fill="white" />
        <circle cx="41.5" cy="11.2" r="1.8" fill="white" />
        <circle cx="39" cy="16.5" r="5.3" fill="white" />
        <ellipse cx="42" cy="19" rx="2.8" ry="2.1" fill="white" fillOpacity="0.7" />
        <path d="M43 16.8 L45 17.2 L44 18.6 Z" fill="oklch(0.38 0.07 40)" />
        <SpriteEye sleeping={sleeping} cx="40.5" cy="15" r="1.05" />
      </g>
    </SeatableSprite>
  )
}

function LumberingBear({ legPhase, seated, sleeping }: AnimalSpriteProps) {
  const bob = seated || sleeping ? 0 : Math.abs(Math.sin(legPhase)) * 1.4

  return (
    <SeatableSprite seat={sleeping ? 'translate(0 9)' : seated ? 'translate(0 8) rotate(-24 22 26)' : undefined}>
      <g transform={`translate(0 ${-bob})`}>
        <circle cx="9.5" cy="18" r="2.2" fill="white" />
        <SpriteLegs hips={[13, 17, 28, 32]} top={26} length={11} width={5} swing={22}
          legPhase={legPhase} seated={seated} sleeping={sleeping}
          foot={(x, y) => <path d={`M${x - 1.6} ${y + 1.4} h3.2`} stroke="white" opacity="0.7" strokeWidth="1" strokeLinecap="round" />} />
        <ellipse cx="22" cy="21.5" rx="14" ry="9.5" fill="white" />
        <circle cx="26.5" cy="15.5" r="6" fill="white" />
        <g transform={sleeping ? 'translate(-1 7) rotate(12 38 17)' : undefined}>
          <circle cx="34.5" cy="11.5" r="2.4" fill="white" />
          <circle cx="34.5" cy="11.5" r="1.2" fill="white" fillOpacity="0.7" />
          <circle cx="38" cy="17" r="6.4" fill="white" />
          <ellipse cx="43.2" cy="19" rx="3.8" ry="2.9" fill="white" fillOpacity="0.8" />
          <ellipse cx="46.3" cy="17.9" rx="1.4" ry="1.05" fill="oklch(0.22 0.02 50)" />
          <SpriteEye sleeping={sleeping} cx="39.5" cy="15.3" r="1.1" />
        </g>
      </g>
    </SeatableSprite>
  )
}

function TrottingPig({ legPhase, seated, sleeping }: AnimalSpriteProps) {
  const tailCurl = Math.sin(legPhase * 2) * 12
  const bob = seated || sleeping ? 0 : Math.abs(Math.sin(legPhase)) * 1
  const hoofColor = 'oklch(0.45 0.06 15)'

  return (
    <SeatableSprite seat={sleeping ? 'translate(0 7.5)' : seated ? 'translate(0 6.5) rotate(-18 23 27)' : undefined}>
      <g transform={`translate(0 ${-bob})`}>
        <g transform={`rotate(${sleeping ? 20 : tailCurl}, 11.5, 20)`}>
          <path d="M11.5 20 q-3.5 -2.5 -2 -5 q2.5 -1.5 2.5 1 q-0.3 2.5 -3.5 1.6" stroke="white" opacity="0.8" strokeWidth="1.3" fill="none" strokeLinecap="round" />
        </g>
        <SpriteLegs hips={[15, 18.5, 29, 32.5]} top={27} length={9.5} width={3.2} swing={28}
          legPhase={legPhase} seated={seated} sleeping={sleeping}
          foot={(x, y) => <path d={`M${x - 1.1} ${y + 0.7} h2.2`} stroke={hoofColor} strokeWidth="1.4" strokeLinecap="round" />} />
        <ellipse cx="24" cy="22" rx="13.5" ry="9" fill="white" />
        <g transform={sleeping ? 'translate(-1 4) rotate(8 38 19)' : undefined}>
          <circle cx="38" cy="19" r="6.5" fill="white" />
          <path d="M34 13.5 L35.5 8.5 L39.5 13 Z" fill="white" fillOpacity="0.8" />
          <ellipse cx="44.3" cy="20.5" rx="2.3" ry="3.1" fill="white" fillOpacity="0.8" />
          <ellipse cx="44.8" cy="19.4" rx="0.5" ry="0.8" fill="oklch(0.45 0.08 10)" />
          <ellipse cx="44.8" cy="21.6" rx="0.5" ry="0.8" fill="oklch(0.45 0.08 10)" />
          <circle cx="38.5" cy="22" r="1.5" fill="white" fillOpacity="0.7" />
          <SpriteEye sleeping={sleeping} cx="39.5" cy="17" r="1.05" />
        </g>
      </g>
    </SeatableSprite>
  )
}

function GrazingCow({ legPhase, seated, sleeping }: AnimalSpriteProps) {
  const tailSwish = Math.sin(legPhase) * 14
  const ink = 'oklch(0.26 0.01 60)'
  const outline = { stroke: 'oklch(0.72 0.02 80)', strokeWidth: 0.6 }

  return (
    <SeatableSprite seat={sleeping ? 'translate(0 8.5)' : seated ? 'translate(0 7.5) rotate(-14 22 28)' : undefined}>
      <g transform={`rotate(${sleeping ? 50 : seated ? 40 : tailSwish}, 9, 16)`}>
        <path d="M9 16 Q5.5 21 6.5 28" stroke={ink} strokeWidth="1.1" fill="none" strokeLinecap="round" />
        <ellipse cx="6.6" cy="29" rx="1.3" ry="2" fill={ink} />
      </g>
      <SpriteLegs hips={[12, 15.5, 29.5, 33]} top={27} length={10.5} width={3} swing={24}
        legPhase={legPhase} seated={seated} sleeping={sleeping}
        foot={(x, y) => <path d={`M${x - 1.1} ${y + 0.8} h2.2`} stroke={ink} strokeWidth="1.6" strokeLinecap="round" />} />
      <path d="M9 17 Q9 12 15 12 H31 Q36 12 36 17 V25 Q36 30 30 30 H15 Q9 30 9 25 Z" fill="white" {...outline} />
      <path d="M13 13.5 Q18 12.5 19 16 Q18 20 14 19 Q11 17.5 13 13.5 Z M24 20 Q29 18 31 22 Q30 27 26 26.5 Q22 25 24 20 Z M30 12.6 Q33.5 12.6 34 15 Q32 17 30 15.5 Z" fill={ink} />
      <g transform={sleeping ? 'translate(-1 5) rotate(10 40 18)' : undefined}>
        <path d="M37.5 12 Q36 8.5 38.2 7.6 M42.5 11.8 Q44.5 8.5 42.6 7.4" stroke="oklch(0.9 0.03 85)" strokeWidth="1.4" fill="none" strokeLinecap="round" />
        <ellipse cx="35.2" cy="13.5" rx="2.6" ry="1.2" transform="rotate(-25 35.2 13.5)" fill="white" {...outline} />
        <ellipse cx="40" cy="17" rx="5.2" ry="6.2" fill="white" {...outline} />
        <path d="M37 13 Q40 11.5 41 14 Q39.5 16.5 37.5 15.5 Z" fill={ink} />
        <ellipse cx="41.5" cy="22" rx="4.3" ry="3" fill="white" fillOpacity="0.8" />
        <circle cx="41" cy="22.2" r="0.5" fill={ink} />
        <circle cx="43.4" cy="22" r="0.5" fill={ink} />
        <SpriteEye sleeping={sleeping} cx="42" cy="16" r="1.05" />
      </g>
    </SeatableSprite>
  )
}

function AmblingSloth({ legPhase, seated, sleeping }: AnimalSpriteProps) {
  const sway = seated || sleeping ? 0 : Math.sin(legPhase) * 1

  return (
    <SeatableSprite seat={sleeping ? 'translate(0 7.5)' : seated ? 'translate(0 6) rotate(-20 23 26)' : undefined}>
      <g transform={`translate(0 ${sway})`}>
        <SpriteLegs hips={[14, 17.5, 29, 32.5]} top={25} length={11.5} width={3.2} swing={14}
          legPhase={legPhase} seated={seated} sleeping={sleeping}
          foot={(x, y) => <path d={`M${x} ${y} l2.4 0.6 M${x} ${y} l2 1.8 M${x} ${y} l1 2.4`} stroke="oklch(0.86 0.03 80)" strokeWidth="0.8" strokeLinecap="round" />} />
        <ellipse cx="23" cy="21.5" rx="12.5" ry="8.5" fill="white" />
        <path d="M14 16 l2 2 M19 14 l1.6 2.2 M24 13.5 l1.4 2.3 M29 14.5 l1 2.4" stroke="white" opacity="0.7" strokeWidth="0.9" strokeLinecap="round" />
        <g transform={sleeping ? 'translate(-1 6) rotate(14 37 18)' : undefined}>
          <circle cx="37" cy="17.5" r="6.3" fill="white" />
          <ellipse cx="38.6" cy="18.3" rx="4.5" ry="3.9" fill="white" fillOpacity="0.8" />
          <ellipse cx="39.4" cy="17.4" rx="2.6" ry="1.25" transform="rotate(-18 39.4 17.4)" fill="oklch(0.42 0.04 50)" />
          <SpriteEye sleeping={sleeping} cx="39.8" cy="17.2" r="0.9" fill="oklch(0.14 0.01 50)" />
          <ellipse cx="42.4" cy="18.8" rx="1.1" ry="0.8" fill="oklch(0.25 0.02 50)" />
          <path d="M39 20.6 q1.8 1.2 3.4 -0.1" stroke="oklch(0.3 0.03 50)" strokeWidth="0.6" fill="none" strokeLinecap="round" />
        </g>
      </g>
    </SeatableSprite>
  )
}

function ScurryingHedgehog({ legPhase, seated, sleeping }: AnimalSpriteProps) {
  const bob = seated || sleeping ? 0 : Math.abs(Math.sin(legPhase * 2)) * 0.8
  const nose = 'oklch(0.2 0.02 50)'

  if (sleeping) {
    return (
      <SeatableSprite seat="translate(0 0)">
        <path d={HEDGEHOG_BALL} fill="white" stroke="white" strokeWidth="1" strokeLinejoin="round" />
        <ellipse cx="33" cy="33" rx="2.6" ry="2" fill="white" fillOpacity="0.8" />
        <circle cx="35.2" cy="32.8" r="0.9" fill={nose} />
      </SeatableSprite>
    )
  }
  return (
    <SeatableSprite seat={seated ? 'translate(0 1.5)' : undefined}>
      <g transform={`translate(0 ${-bob})`}>
        <SpriteLegs hips={[16, 19, 29, 32]} top={32} length={5.5} width={2.4} swing={38} near="0.8" far="0.8"
          legPhase={legPhase} seated={seated} />
        <ellipse cx="25" cy="31" rx="11.5" ry="5.5" fill="white" fillOpacity="0.8" />
        <path d={HEDGEHOG_SPINES} fill="white" stroke="white" strokeWidth="0.8" strokeLinejoin="round" />
        <path d="M32 26 Q40 25 45.5 29.5 Q41 33.5 33 33 Z" fill="white" fillOpacity="0.8" />
        <circle cx="45.5" cy="29.6" r="1.15" fill={nose} />
        <circle cx="35" cy="25.5" r="1.4" fill="white" fillOpacity="0.7" />
        <SpriteEye cx="38" cy="28" r="0.95" />
      </g>
    </SeatableSprite>
  )
}

function SneakingRaccoon({ legPhase, seated, sleeping }: AnimalSpriteProps) {
  const tailSway = Math.sin(legPhase) * 8
  const ink = 'oklch(0.27 0.01 260)'
  const tail = 'M12.5 21 Q6 19 2.5 12'

  return (
    <SeatableSprite seat={sleeping ? 'translate(0 8.5)' : seated ? 'translate(0 7.5) rotate(-20 23 25)' : undefined}>
      <g transform={`rotate(${sleeping ? 30 : seated ? 50 : tailSway}, 12, 21)`}>
        <path d={tail} stroke="white" strokeWidth="6" fill="none" strokeLinecap="round" />
        <path d={tail} stroke={ink} strokeWidth="6" fill="none" strokeDasharray="2.2 2.4" strokeDashoffset="-1.2" />
      </g>
      <SpriteLegs hips={[15, 18.5, 29, 32.5]} top={26} length={11} width={2.6} swing={30}
        legPhase={legPhase} seated={seated} sleeping={sleeping}
        foot={(x, y) => <ellipse cx={x + 0.5} cy={y} rx="1.6" ry="1" fill={ink} />} />
      <ellipse cx="24" cy="22.5" rx="12" ry="7.5" fill="white" />
      <g transform={sleeping ? 'translate(-2 6) rotate(12 38 18)' : undefined}>
        <path d="M33.5 13.5 L34 8.5 L37.5 12 Z M39 11.8 L41.5 7.8 L42 13 Z" fill="white" />
        <circle cx="38" cy="17.5" r="6" fill="white" />
        <path d="M41 17 Q47 18.5 47.5 20.5 Q44 23 39.5 21.5 Z" fill="white" fillOpacity="0.8" />
        <path d="M32.5 15.5 Q38 12.5 43.5 15.8 Q42.5 19.5 38.5 18.2 Q34.5 19 32.5 15.5 Z" fill={ink} />
        <path d="M33 13.2 Q38 10.8 43 13.6" stroke="white" opacity="0.8" strokeWidth="1" fill="none" strokeLinecap="round" />
        <SpriteEye sleeping={sleeping} cx="39.8" cy="16" r="1.05" fill="oklch(0.96 0.01 260)" />
        <circle cx="47.4" cy="20.3" r="1" fill={ink} />
      </g>
    </SeatableSprite>
  )
}

function BlazingPhoenix({ legPhase, seated, sleeping }: AnimalSpriteProps) {
  const flap = seated || sleeping ? 0 : Math.sin(legPhase * 1.6) * 30
  const flicker = Math.sin(legPhase * 4) * 1.5
  const gold = 'oklch(0.8 0.15 80)'

  return (
    <SeatableSprite seat={sleeping ? 'translate(0 6)' : seated ? 'translate(0 5)' : undefined}>
      {!seated && !sleeping && <g transform={`rotate(${flap}, 26, 19)`}>
        <path d="M26 19 Q33 5 44 4 Q39 8 40 11 Q45 11 46 13 Q40 15 38 17 Q34 18 30 22 Z" fill="white" fillOpacity="0.7" />
      </g>}
      {!sleeping && <path d="M23 28.5 l-1 7.5 l-2 1 M27 28.5 l1 7.5 l2 1" stroke={gold} strokeWidth="1.4" fill="none" strokeLinecap="round" strokeLinejoin="round" />}
      <path d={`M16 24 Q8 ${27 + flicker} 1 ${24 - flicker} Q6 ${29 + flicker} 2 ${35 + flicker} Q10 32 14 ${33 - flicker} Q14 30 18 27 Z`} fill="white" fillOpacity="0.7" />
      <path d={`M16 25 Q10 ${28 + flicker * 0.6} 6 ${27 - flicker * 0.6} Q10 30 15 28.5 Z`} fill="white" fillOpacity="0.8" />
      <ellipse cx="25" cy="23" rx="9.5" ry="6.5" fill="white" />
      <path d="M29 21 Q31 18 33 18" stroke="white" strokeWidth="4" fill="none" strokeLinecap="round" />
      <path d={`M31.5 12 Q29.5 ${5 - flicker} 33 8 Q33 ${2 - flicker} 36 7 Q38.5 ${4 - flicker} 37.5 11.5 Z`} fill="white" fillOpacity="0.7" />
      <circle cx="34.5" cy="15.5" r="4.6" fill="white" />
      <path d="M38.6 15 L43 16.5 L38.6 17.8 Z" fill={gold} />
      <SpriteEye sleeping={sleeping} cx="35.8" cy="14.5" r="1.1" />
      <g transform={`rotate(${sleeping ? -38 : seated ? -30 : -flap}, 24, 20)`}>
        <path d="M24 20 Q15 6 4 6 Q9 9 8 12 Q3 12 1 14.5 Q8 15.5 9 17.5 Q5 19.5 6 21.5 Q15 23 24 23 Z" fill="white" fillOpacity="0.8" />
      </g>
    </SeatableSprite>
  )
}

function WigglingAxolotl({ legPhase, seated, sleeping }: AnimalSpriteProps) {
  const sway = seated || sleeping ? 0 : Math.sin(legPhase) * 9
  const ripple = sleeping ? 0 : Math.sin(legPhase * 2) * 5
  const ink = 'oklch(0.3 0.04 0)'
  // Fluffy gill stalks: overlapping round dots along each stalk give it a scalloped edge.
  const gill = (x: number, y: number, angle: number, length: number, opacity: string) => {
    const d = `M0 0 Q-1 ${-length / 2} -0.4 ${-length}`
    return (
      <g key={`${x} ${y}`} transform={`translate(${x} ${y}) rotate(${angle + ripple})`}>
        <path d={d} stroke="white" opacity={opacity} strokeWidth="1.3" fill="none" strokeLinecap="round" />
        <path d={d} stroke="white" opacity={opacity} strokeWidth="2.7" strokeDasharray="0 2.1" strokeDashoffset="-1.6" fill="none" strokeLinecap="round" />
      </g>
    )
  }

  return (
    <SeatableSprite seat={sleeping ? 'translate(0 4.5)' : seated ? 'translate(0 3) rotate(-10 18 34)' : undefined}>
      <g transform={`rotate(${sleeping ? 6 : seated ? 14 : sway}, 14, 28.5)`}>
        <path d="M22 23.5 Q14 20 4 22 Q0 23 1.5 25.5 Q6 30.5 14 32.5 L15 25 Z" fill="white" fillOpacity="0.8" />
      </g>
      <SpriteLegs hips={[17, 20, 30, 33]} top={30.5} length={7} width={2.2} swing={34} near="0.85" far="0.85"
        legPhase={legPhase} seated={seated} sleeping={sleeping}
        foot={(x, y) => <path d={`M${x} ${y}l-1.4 0.9M${x} ${y}l0.2 1.4M${x} ${y}l1.5 0.8`} stroke="white" opacity="0.85" strokeWidth="0.9" strokeLinecap="round" />} />
      <ellipse cx="24" cy="28.5" rx="12" ry="5.5" fill="white" />
      <ellipse cx="26" cy="31.2" rx="9" ry="2.4" fill="white" fillOpacity="0.85" />
      {gill(37.5, 20.5, -8, 7, '0.85')}
      {[[34.5, 20.5, -18, 8], [33.5, 22.5, -48, 7.5], [33.2, 25, -76, 5.5]].map(([x, y, angle, length]) => gill(x, y, angle, length, '0.6'))}
      <ellipse cx="38" cy="25" rx="7.5" ry="5.8" fill="white" />
      <SpriteEye sleeping={sleeping} cx="41.5" cy="23" r="0.95" fill={ink} />
      <path d="M40.5 27.6 Q43 29.6 45.3 27" stroke={ink} strokeOpacity="0.55" strokeWidth="0.8" fill="none" strokeLinecap="round" />
    </SeatableSprite>
  )
}

function BumblingTardigrade({ legPhase, seated, sleeping }: AnimalSpriteProps) {
  const ink = 'oklch(0.3 0.03 70)'
  const creases = (top: number, bottom: number, xs: number[]) => xs.map(x =>
    <path key={x} d={`M${x} ${top} q-1.4 ${(bottom - top) / 2} 0 ${bottom - top}`} stroke="white" opacity="0.5" strokeWidth="0.75" fill="none" strokeLinecap="round" />)

  // When it sleeps, it pulls in its legs and curls up into a barrel-shaped tun.
  if (sleeping) {
    return (
      <SeatableSprite seat="translate(0 0)">
        <ellipse cx="24" cy="32" rx="13" ry="7" fill="white" />
        {creases(25.5, 38.5, [15, 20, 25, 30])}
        <ellipse cx="35.5" cy="32.5" rx="3.6" ry="4.4" fill="white" fillOpacity="0.8" />
        <SpriteEye sleeping cx="36" cy="31" r="0.8" fill={ink} />
      </SeatableSprite>
    )
  }

  const bob = seated ? 0 : Math.abs(Math.sin(legPhase * 2)) * 0.6
  const leg = (x: number, index: number, far: boolean) => {
    const angle = seated ? index < 2 ? 40 : -40 : Math.sin(legPhase - index * 0.9 + (far ? Math.PI : 0)) * 24
    return (
      <g key={`${far}${x}`} transform={`rotate(${angle}, ${x}, 30.5)`}>
        <path d={`M${x} 30.5v5`} stroke="white" opacity="0.8" strokeWidth="3.6" strokeLinecap="round" />
        <path d={`M${x - 0.9} 36.6q-0.4 1.5 0.8 2M${x + 0.9} 36.6q0.2 1.5 1.4 1.7`} stroke={ink} strokeOpacity={far ? 0.5 : 0.8} strokeWidth="0.6" fill="none" strokeLinecap="round" />
      </g>
    )
  }
  const hips = [11, 18.5, 26, 33.5]

  return (
    <SeatableSprite seat={seated ? 'translate(0 1.5)' : undefined}>
      <g transform={`translate(0 ${-bob})`}>
        {hips.map((x, index) => leg(x + 2.5, index, true))}
        <ellipse cx="11" cy="27" rx="6" ry="5.6" fill="white" />
        <ellipse cx="18" cy="26.2" rx="6.5" ry="6.6" fill="white" />
        <ellipse cx="26" cy="26" rx="6.5" ry="6.9" fill="white" />
        <ellipse cx="33" cy="26.4" rx="6.5" ry="6.4" fill="white" />
        {creases(20.5, 31.5, [14.5, 22, 29.5])}
        {hips.map((x, index) => leg(x, index, false))}
        <ellipse cx="40" cy="26.5" rx="5.5" ry="5.8" fill="white" />
        <path d="M36.5 20.6 q-1.2 6 0 11.8" stroke="white" opacity="0.5" strokeWidth="0.75" fill="none" strokeLinecap="round" />
        <ellipse cx="45.3" cy="27.5" rx="1.6" ry="1.9" fill="white" fillOpacity="0.8" />
        <ellipse cx="45.8" cy="27.5" rx="0.65" ry="1" fill={ink} fillOpacity="0.7" />
        <SpriteEye cx="41.8" cy="24.2" r="0.75" fill={ink} />
      </g>
    </SeatableSprite>
  )
}

function HoppingKangaroo({ legPhase, seated, sleeping }: AnimalSpriteProps) {
  const resting = seated || sleeping
  const leap = resting ? 0 : Math.max(0, Math.sin(legPhase))
  const ink = 'oklch(0.27 0.03 45)'

  return (
    <SeatableSprite seat={sleeping ? 'translate(0 2)' : seated ? 'translate(0 1)' : undefined}>
      <g transform={`translate(0 ${-leap * 6})`}>
        <g transform={`rotate(${-leap * 14}, 17, 28)`}>
          <path d="M18 26.5 Q9 29 1.5 37.5 Q10 36.5 19 31 Z" fill="white" />
        </g>
        <g transform={`rotate(${leap * 20}, 20, 30)`}>
          <path d="M19 32 L23.5 37.6 H32" stroke="white" opacity="0.8" strokeWidth="2.6" fill="none" strokeLinecap="round" strokeLinejoin="round" />
          <ellipse cx="20.5" cy="30" rx="6.5" ry="5" fill="white" />
        </g>
        <ellipse cx="25" cy="23" rx="6.5" ry="10" transform="rotate(28 25 23)" fill="white" />
        <ellipse cx="27.6" cy="25.5" rx="3.4" ry="7" transform="rotate(28 27.6 25.5)" fill="white" fillOpacity="0.8" />
        <g transform={`rotate(${resting ? 20 : 10 - leap * 30}, 31, 20)`}>
          <path d="M31 20 L33.5 25.5 l1.6 0.4" stroke="white" opacity="0.8" strokeWidth="1.7" fill="none" strokeLinecap="round" strokeLinejoin="round" />
        </g>
        <g transform={sleeping ? 'rotate(22 30 16)' : undefined}>
          <path d="M29.5 9.5 L28.5 2 L32.5 8 Z M32 8.5 L33.6 1.4 L35 9 Z" fill="white" />
          <path d="M29.6 8 L29.2 4 L31.2 7.4 Z" fill="white" fillOpacity="0.7" />
          <ellipse cx="30.5" cy="15.5" rx="3.4" ry="4.5" transform="rotate(25 30.5 15.5)" fill="white" />
          <ellipse cx="33" cy="11.5" rx="4.2" ry="3.6" fill="white" />
          <ellipse cx="37" cy="13" rx="3.4" ry="2.3" transform="rotate(12 37 13)" fill="white" />
          <ellipse cx="40.1" cy="13.4" rx="0.9" ry="0.7" fill={ink} />
          <SpriteEye sleeping={sleeping} cx="34" cy="10.6" r="0.95" fill={ink} />
        </g>
      </g>
    </SeatableSprite>
  )
}

function ClingingKoala({ legPhase, seated, sleeping }: AnimalSpriteProps) {
  const bob = seated || sleeping ? 0 : Math.abs(Math.sin(legPhase)) * 0.9
  const ink = 'oklch(0.24 0.01 250)'

  return (
    <SeatableSprite seat={sleeping ? 'translate(0 6.5)' : seated ? 'translate(0 5.5) rotate(-20 22 28)' : undefined}>
      <g transform={`translate(0 ${-bob})`}>
        <SpriteLegs hips={[14, 17.5, 28, 31.5]} top={27} length={8.5} width={3.8} swing={22}
          legPhase={legPhase} seated={seated} sleeping={sleeping}
          foot={(x, y) => <ellipse cx={x + 0.5} cy={y + 0.2} rx="2" ry="1.2" fill="white" fillOpacity="0.8" />} />
        <ellipse cx="22.5" cy="23" rx="11.5" ry="8.5" fill="white" />
        <ellipse cx="25" cy="27.5" rx="7" ry="3.6" fill="white" fillOpacity="0.8" />
        <g transform={sleeping ? 'translate(-1 5) rotate(12 36 19)' : undefined}>
          {[31, 41.5].map(cx => (
            <g key={cx}>
              <circle cx={cx} cy="11.5" r="4.5" fill="white" />
              <circle cx={cx} cy="11.5" r="2.6" fill="white" fillOpacity="0.8" />
            </g>
          ))}
          <circle cx="36.5" cy="18" r="7" fill="white" />
          <ellipse cx="41.8" cy="19.5" rx="2.4" ry="3.2" fill={ink} />
          <SpriteEye sleeping={sleeping} cx="37.2" cy="16" r="1" fill={ink} />
        </g>
      </g>
    </SeatableSprite>
  )
}

function RollingPanda({ legPhase, seated, sleeping }: AnimalSpriteProps) {
  const bob = seated || sleeping ? 0 : Math.abs(Math.sin(legPhase)) * 1.1
  const ink = 'oklch(0.2 0.01 250)'

  return (
    <SeatableSprite seat={sleeping ? 'translate(0 7.5)' : seated ? 'translate(0 6.5) rotate(-24 22 27)' : undefined}>
      <g transform={`translate(0 ${-bob})`}>
        <circle cx="10" cy="19" r="2.2" fill="white" />
        <SpriteLegs hips={[14, 18, 28.5, 32.5]} top={26} length={10} width={4.6} swing={20} near="0.8" far="0.8"
          legPhase={legPhase} seated={seated} sleeping={sleeping} />
        <ellipse cx="22.5" cy="21.5" rx="13" ry="9" fill="white" />
        <path d="M26 13 Q32 14.5 33 21 Q33 27.5 30 30 Q27.5 30.2 26.5 28.5 Q29 21 24 13.4 Z" fill="white" fillOpacity="0.8" />
        <g transform={sleeping ? 'translate(-1 6) rotate(12 37 17)' : undefined}>
          <circle cx="33" cy="10.5" r="2.8" fill="white" fillOpacity="0.8" />
          <circle cx="40.5" cy="10.8" r="2.6" fill="white" fillOpacity="0.8" />
          <circle cx="37" cy="16.5" r="6.6" fill="white" />
          <ellipse cx="43" cy="18.6" rx="3" ry="2.3" fill="white" />
          <ellipse cx="45.6" cy="17.6" rx="1" ry="0.75" fill={ink} />
          <ellipse cx="39.6" cy="15.6" rx="2.3" ry="1.7" transform="rotate(-30 39.6 15.6)" fill="white" fillOpacity="0.8" />
          <SpriteEye sleeping={sleeping} cx="40" cy="15.3" r="0.7" fill="oklch(0.97 0 0)" />
          <path d="M42.5 20.3 q1.2 0.8 2.6 0" stroke={ink} strokeWidth="0.6" fill="none" strokeLinecap="round" />
        </g>
      </g>
    </SeatableSprite>
  )
}

const ZEBRA_STRIPES = [14.5, 18, 21.5, 25, 28.5].map(x => {
  const half = 6.5 * Math.sqrt(1 - ((x - 22) / 12) ** 2) - 0.4
  return `M${x} ${(19.5 - half).toFixed(2)} q-1.6 ${half.toFixed(2)} 0 ${(half * 2).toFixed(2)}`
}).join(' ')

function GallopingZebra({ legPhase, seated, sleeping }: AnimalSpriteProps) {
  const nod = seated || sleeping ? 0 : Math.sin(legPhase * 2) * 4
  const tailSwish = Math.sin(legPhase) * 14
  const ink = 'oklch(0.2 0.01 250)'

  return (
    <SeatableSprite seat={sleeping ? 'translate(0 11.5)' : seated ? 'translate(0 10) rotate(-12 22 26)' : undefined}>
      <g transform={`rotate(${sleeping ? 50 : seated ? 40 : tailSwish}, 10.5, 17)`}>
        <path d="M10.5 17 Q7.5 22 8 27" stroke="white" strokeWidth="1.2" fill="none" strokeLinecap="round" />
        <path d="M8 26 l-1 4.2 h2.2 Z" fill={ink} />
      </g>
      <SpriteLegs hips={[13.5, 17, 28, 31.5]} top={23} length={14.5} width={2.6} swing={28}
        legPhase={legPhase} seated={seated} sleeping={sleeping}
        foot={(x, y) => <>
          <path d={`M${x - 1.3} ${y - 4} h2.6 M${x - 1.3} ${y - 7.5} h2.6`} stroke={ink} strokeWidth="1" />
          <path d={`M${x - 1.2} ${y + 0.9} h2.4`} stroke={ink} strokeWidth="1.6" strokeLinecap="round" />
        </>} />
      <ellipse cx="22" cy="19.5" rx="12" ry="6.5" fill="white" />
      <path d={ZEBRA_STRIPES} stroke={ink} strokeWidth="1.3" fill="none" />
      <g transform={`rotate(${sleeping ? 55 : seated ? -6 : nod}, 28, 18)`}>
        <path d="M28 18 L36.5 8" stroke="white" strokeWidth="6.5" strokeLinecap="round" />
        <path d="M28.7 12.6 L33.3 16.4 M31 9.9 L35.6 13.7" stroke={ink} strokeWidth="1.2" />
        <path d="M25.4 15.8 L33.9 5.8" stroke={ink} strokeWidth="1.8" strokeLinecap="round" />
        <path d="M35.8 5.6 L35.4 1 L38.2 4.6 Z" fill="white" />
        <ellipse cx="40" cy="9" rx="5.6" ry="3.1" transform="rotate(28 40 9)" fill="white" />
        <circle cx="44.2" cy="11.4" r="2" fill={ink} />
        <path d="M38.2 5.9 l1.4 2 M40.2 5.6 l1.2 2.2" stroke={ink} strokeWidth="0.9" />
        <SpriteEye sleeping={sleeping} cx="38.8" cy="7.6" r="0.9" fill={ink} />
      </g>
    </SeatableSprite>
  )
}

function WallowingHippo({ legPhase, seated, sleeping }: AnimalSpriteProps) {
  const bob = seated || sleeping ? 0 : Math.abs(Math.sin(legPhase)) * 0.8
  const ink = 'oklch(0.28 0.03 320)'

  return (
    <SeatableSprite seat={sleeping ? 'translate(0 6)' : seated ? 'translate(0 5) rotate(-8 22 30)' : undefined}>
      <g transform={`translate(0 ${-bob})`}>
        <path d="M8.5 21 q-2.2 1.5 -1.8 4.6" stroke="white" strokeWidth="1.4" fill="none" strokeLinecap="round" />
        <SpriteLegs hips={[13, 17, 28, 32]} top={29} length={7.5} width={5.2} swing={18}
          legPhase={legPhase} seated={seated} sleeping={sleeping}
          foot={(x, y) => <path d={`M${x - 1.6} ${y + 2} h3.2`} stroke="white" opacity="0.8" strokeWidth="0.9" strokeLinecap="round" />} />
        <ellipse cx="22.5" cy="23.5" rx="15" ry="10" fill="white" />
        <ellipse cx="24" cy="29.5" rx="11" ry="3.6" fill="white" fillOpacity="0.8" />
        <g transform={sleeping ? 'translate(0 4) rotate(8 38 22)' : undefined}>
          <ellipse cx="34" cy="11.5" rx="1.7" ry="2.3" transform="rotate(-20 34 11.5)" fill="white" />
          <ellipse cx="34" cy="11.8" rx="0.8" ry="1.2" transform="rotate(-20 34 11.8)" fill="white" fillOpacity="0.8" />
          <ellipse cx="38" cy="18" rx="7" ry="6.5" fill="white" />
          <circle cx="38.6" cy="13" r="2.4" fill="white" />
          <ellipse cx="43" cy="22" rx="6" ry="5.2" fill="white" />
          <ellipse cx="44" cy="25" rx="4.6" ry="2.2" fill="white" fillOpacity="0.8" />
          <ellipse cx="46.4" cy="18.6" rx="0.9" ry="0.55" fill={ink} />
          <ellipse cx="44.4" cy="18.2" rx="0.75" ry="0.5" fill={ink} />
          <path d="M38.5 24.6 Q43 26.8 48.6 23.6" stroke={ink} strokeWidth="0.7" fill="none" strokeLinecap="round" />
          <SpriteEye sleeping={sleeping} cx="38.8" cy="12.7" r="1.05" fill={ink} />
        </g>
      </g>
    </SeatableSprite>
  )
}

function SwingingMonkey({ legPhase, seated, sleeping }: AnimalSpriteProps) {
  const tailSwing = Math.sin(legPhase) * 10
  const bob = seated || sleeping ? 0 : Math.abs(Math.sin(legPhase)) * 1.2
  const ink = 'oklch(0.25 0.03 50)'

  return (
    <SeatableSprite seat={sleeping ? 'translate(0 8.5)' : seated ? 'translate(0 7) rotate(-34 22 26)' : undefined}>
      <g transform={`translate(0 ${-bob})`}>
        <g transform={`rotate(${sleeping ? 30 : seated ? 50 : tailSwing}, 13, 19)`}>
          <path d="M13 19 Q4 19 4.5 11 Q5 6 9 7 Q11.5 8.5 8.5 11" stroke="white" strokeWidth="1.7" fill="none" strokeLinecap="round" />
        </g>
        <SpriteLegs hips={[15, 18.5, 29, 32.5]} top={23} length={13.5} width={2.6} swing={30}
          legPhase={legPhase} seated={seated} sleeping={sleeping}
          foot={(x, y) => <ellipse cx={x + 0.7} cy={y + 0.2} rx="1.8" ry="1.1" fill="white" fillOpacity="0.8" />} />
        <ellipse cx="23" cy="20" rx="10.5" ry="6.5" fill="white" />
        <g transform={sleeping ? 'translate(-1 7) rotate(14 37 15)' : undefined}>
          <circle cx="33.4" cy="13.6" r="2.5" fill="white" />
          <circle cx="33.4" cy="13.6" r="1.3" fill="white" fillOpacity="0.8" />
          <circle cx="37" cy="13.5" r="5.6" fill="white" />
          <path d="M37.2 10 Q39.5 8.4 41.8 10.6 Q43.4 13 42.6 16 Q42 19 38.8 18.8 Q36 18 36.4 15 Q35.6 12 37.2 10 Z" fill="white" fillOpacity="0.8" />
          <ellipse cx="41" cy="16.8" rx="2.6" ry="1.9" fill="white" fillOpacity="0.8" />
          <circle cx="42.8" cy="15.9" r="0.4" fill={ink} />
          <path d="M39.6 17.7 q1.3 0.7 2.6 0" stroke={ink} strokeWidth="0.55" fill="none" strokeLinecap="round" />
          <SpriteEye sleeping={sleeping} cx="39.8" cy="12.6" r="0.95" fill={ink} />
        </g>
      </g>
    </SeatableSprite>
  )
}

function WaddlingDuck({ legPhase, seated, sleeping }: AnimalSpriteProps) {
  const resting = seated || sleeping
  const waddle = resting ? 0 : Math.sin(legPhase) * 5
  const step = resting ? 0 : Math.sin(legPhase)
  const flap = resting ? 0 : Math.max(0, Math.sin(legPhase * 2)) * 12
  const orange = 'oklch(0.76 0.16 60)'

  return (
    <SeatableSprite seat={resting ? 'translate(0 4)' : undefined}>
      <g transform={`rotate(${waddle}, 23, 38)`}>
        {!resting && [[19.5, 1], [25, -1]].map(([x, side]) => {
          const lift = Math.max(0, step * side) * 1.5
          return (
            <g key={x}>
              <path d={`M${x} 31 V${37.6 - lift}`} stroke={orange} strokeWidth="1.3" strokeLinecap="round" />
              <path d={`M${x - 0.8} ${37.8 - lift} h4`} stroke={orange} strokeWidth="1.6" strokeLinecap="round" />
            </g>
          )
        })}
        <path d="M11.5 24 L5.5 20 L8 25.5 Z" fill="white" />
        <path d="M9 25 Q9 19 16 20.5 Q22 17.5 30 21 Q37 25 33.5 30.5 Q29 35 19 34.5 Q10.5 33 9 25 Z" fill="white" />
        <g transform={`rotate(${-flap}, 17, 24)`}>
          <path d="M15 23.5 Q23 20 30 25 Q25 30.5 17 28.5 Q13.5 27 15 23.5 Z" fill="white" fillOpacity="0.8" />
        </g>
        <g transform={sleeping ? 'translate(-2.5 4.5) rotate(-12 33 15)' : undefined}>
          <path d="M28.5 22 Q29.5 17 32 15" stroke="white" strokeWidth="5" fill="none" strokeLinecap="round" />
          <circle cx="33.5" cy="13.5" r="5" fill="white" />
          <path d="M37.6 13.8 Q42.5 13.2 43.6 15.4 Q41 17.4 37.5 16.6 Z" fill={orange} />
          <SpriteEye sleeping={sleeping} cx="35" cy="12" r="0.95" />
        </g>
      </g>
    </SeatableSprite>
  )
}

function WadingFlamingo({ legPhase, seated, sleeping }: AnimalSpriteProps) {
  const resting = seated || sleeping
  const step = resting ? 0 : Math.sin(legPhase) * 20
  const bob = resting ? 0 : Math.abs(Math.sin(legPhase)) * 0.8
  const ink = 'oklch(0.22 0.01 250)'

  return (
    <SeatableSprite seat={resting ? 'translate(0 16)' : undefined}>
      <g transform={`translate(0 ${-bob})`}>
        {!resting && [-step, step].map((angle, index) => (
          <g key={index} transform={`rotate(${angle}, 21, 21)`}>
            <path d="M21 21 L21.6 29.5 L21 37.4 l2.8 0.3" stroke="white" opacity={index ? undefined : '0.8'} strokeWidth="1.2" fill="none" strokeLinecap="round" strokeLinejoin="round" />
          </g>
        ))}
        <path d="M13 15.5 Q7 16 5.5 19.5 Q9.5 20 13 19 Z" fill={ink} />
        <ellipse cx="20.5" cy="17" rx="9" ry="5.3" fill="white" />
        <path d="M14 15.5 Q20 12.5 27 15.5 Q22 20 14 18.5 Z" fill="white" fillOpacity="0.8" />
        <g transform={sleeping ? 'rotate(-80 28 15)' : undefined}>
          <path d="M27.5 15 C34 12.5 26.5 8 31 3.6" stroke="white" strokeWidth="2.4" fill="none" strokeLinecap="round" />
          <circle cx="32.3" cy="3.6" r="2.6" fill="white" />
          <path d="M34.3 2.4 Q38.6 2.6 38.6 5.6 L37.4 8.2 Q37.2 5.4 34.6 5.2 Z" fill="oklch(0.95 0.02 90)" />
          <path d="M38.6 5.6 L37.4 8.2 L36.9 6.3 Z" fill={ink} />
          <SpriteEye sleeping={sleeping} cx="32.8" cy="2.9" r="0.75" fill={ink} />
        </g>
      </g>
    </SeatableSprite>
  )
}

function SquawkingParrot({ legPhase, seated, sleeping }: AnimalSpriteProps) {
  const resting = seated || sleeping
  const flap = resting ? 0 : Math.sin(legPhase * 2) * 30
  const bob = resting ? 0 : Math.abs(Math.sin(legPhase)) * 1.4
  const ink = 'oklch(0.25 0.01 250)'

  return (
    <SeatableSprite seat={sleeping ? 'translate(0 1.5)' : seated ? 'translate(0 1)' : undefined}>
      <g transform={`translate(0 ${-bob})`}>
        <path d="M21 29 L11.5 38.5 L14.5 39 L24 31 Z" fill="white" fillOpacity="0.8" />
        <g transform={`rotate(${-flap * 0.7}, 28, 19)`}>
          <path d="M28 19 Q36 14 39 22 Q35 28 29 28 Z" fill="white" fillOpacity="0.8" />
        </g>
        <path d="M25 33 v4 M28.5 32.5 v4" stroke="oklch(0.55 0.02 60)" strokeWidth="1.5" strokeLinecap="round" />
        <ellipse cx="26.5" cy="25" rx="6.8" ry="9" transform="rotate(-18 26.5 25)" fill="white" />
        <circle cx="31" cy="14.5" r="5" fill="white" />
        <ellipse cx="32.8" cy="15" rx="2.8" ry="2.3" fill="oklch(0.97 0.01 90)" />
        <path d="M34.6 12.3 Q40 12 39.3 17.8 Q37.8 15.6 35 16.6 Z" fill={ink} />
        <SpriteEye sleeping={sleeping} cx="33" cy="14.4" r="0.9" fill={ink} />
        <g transform={`rotate(${sleeping ? 2 : seated ? 10 : flap}, 23, 20)`}>
          <path d="M23 19 Q15 21 16.5 32 Q21 33.5 26 27 Z" fill="white" fillOpacity="0.8" />
          <path d="M18 29.5 Q20.5 27.5 22.5 23.5" stroke="white" opacity="0.7" strokeWidth="1.3" fill="none" strokeLinecap="round" />
        </g>
      </g>
    </SeatableSprite>
  )
}

const PEACOCK_EYESPOTS = [[4.5, 32.6], [8.8, 30.4], [13, 28.2], [8.5, 34.2], [13, 31.6]] as const

function StruttingPeacock({ legPhase, seated, sleeping }: AnimalSpriteProps) {
  const resting = seated || sleeping
  const step = resting ? 0 : Math.sin(legPhase) * 22
  const sway = resting ? 0 : Math.sin(legPhase) * 3
  const leg = 'oklch(0.62 0.03 60)'
  const ink = 'oklch(0.25 0.06 260)'

  return (
    <SeatableSprite seat={resting ? 'translate(0 7)' : undefined}>
      <g transform={`rotate(${sway}, 20, 25)`}>
        <path d="M19 22.5 Q9 25 0.5 33.5 Q6 37.5 18 30 Z" fill="white" fillOpacity="0.8" />
        {PEACOCK_EYESPOTS.map(([cx, cy]) => (
          <g key={`${cx} ${cy}`}>
            <circle cx={cx} cy={cy} r="1.35" fill="white" fillOpacity="0.7" />
            <circle cx={cx} cy={cy} r="0.6" fill={ink} />
          </g>
        ))}
      </g>
      {!resting && [-step, step].map((angle, index) => (
        <g key={index} transform={`rotate(${angle}, 24, 29)`}>
          <path d="M24 29 L24 37.4 l2.4 0.3" stroke={leg} strokeOpacity={index ? 1 : 0.75} strokeWidth="1.3" fill="none" strokeLinecap="round" strokeLinejoin="round" />
        </g>
      ))}
      <ellipse cx="24.5" cy="25" rx="8" ry="5.8" fill="white" />
      <ellipse cx="22.5" cy="24.5" rx="5.2" ry="3.4" fill="white" fillOpacity="0.85" />
      <g transform={sleeping ? 'translate(-2 6) rotate(-14 30 20)' : undefined}>
        <path d="M29.5 22.5 Q33.5 17 32 10.5" stroke="white" strokeWidth="4" fill="none" strokeLinecap="round" />
        <path d="M31.4 6.8 l-1.2 -3.6 M32.6 6.4 v-3.9 M33.8 6.8 l1.2 -3.6" stroke="white" opacity="0.8" strokeWidth="0.5" strokeLinecap="round" />
        {[[30.2, 3], [32.6, 2.4], [35, 3]].map(([cx, cy]) => <circle key={cx} cx={cx} cy={cy} r="0.8" fill="white" fillOpacity="0.7" />)}
        <circle cx="32.8" cy="9.3" r="2.9" fill="white" />
        <path d="M35.4 8.6 L38.4 9.6 L35.4 10.6 Z" fill={leg} />
        <SpriteEye sleeping={sleeping} cx="34" cy="8.8" r="0.75" fill={ink} />
      </g>
    </SeatableSprite>
  )
}

function GallumphingSeal({ legPhase, seated, sleeping }: AnimalSpriteProps) {
  const resting = seated || sleeping
  const hump = resting ? 0 : Math.max(0, Math.sin(legPhase)) * 2.6
  const flip = resting ? 0 : Math.sin(legPhase) * 18
  const ink = 'oklch(0.22 0.01 250)'

  return (
    <SeatableSprite seat={resting ? 'translate(0 0.5)' : undefined}>
      <path d="M7 33.5 L1 29.5 L2.6 34 L1 38.5 Z" fill="white" fillOpacity="0.8" />
      <path d={`M6.5 34 Q12 ${30 - hump} 22 ${27.5 - hump} Q31 24 37 24 Q43 25 42 31 Q40 37.5 32 38 L13 38 Q7.5 37.5 6.5 34 Z`} fill="white" />
      <path d="M14 37.2 Q27 38.4 38 34.5 Q33 38.6 14 38.4 Z" fill="white" fillOpacity="0.8" />
      <g transform={`translate(0 ${-hump * 0.6})`}>
        {[[16, 31.5, 1], [21, 29.8, 0.8], [26, 28.6, 1.1], [19, 33.5, 0.7]].map(([cx, cy, r]) => <circle key={cx} cx={cx} cy={cy} r={r} fill="white" fillOpacity="0.7" />)}
      </g>
      <g transform={`rotate(${flip}, 30, 33)`}>
        <path d="M30 32.5 Q31 36.5 35.5 38.6 Q34 35 33 32.5 Z" fill="white" fillOpacity="0.8" />
      </g>
      <g transform={seated && !sleeping ? 'translate(-1 -3.5) rotate(-10 40 25)' : sleeping ? 'translate(0 2) rotate(8 40 25)' : undefined}>
        <circle cx="40" cy="24.5" r="6" fill="white" />
        <ellipse cx="45" cy="26.6" rx="3" ry="2.3" fill="white" />
        <ellipse cx="47.6" cy="25.6" rx="0.9" ry="0.7" fill={ink} />
        <path d="M45.5 27.4 l3.8 -0.6 M45.5 28.2 l3.8 0.7" stroke={ink} strokeOpacity="0.45" strokeWidth="0.35" strokeLinecap="round" />
        <SpriteEye sleeping={sleeping} cx="41.4" cy="23" r="1.25" fill={ink} />
      </g>
    </SeatableSprite>
  )
}

function LeapingDolphin({ legPhase, seated, sleeping }: AnimalSpriteProps) {
  const arc = Math.sin(legPhase * 1.2) * 2
  const flukes = Math.sin(legPhase * 1.8) * 22
  const fin = Math.sin(legPhase * 2) * 10
  const ink = 'oklch(0.22 0.02 250)'

  return (
    <svg viewBox="-5 0 60 40" preserveAspectRatio={seated ? 'xMidYMax meet' : undefined} className="w-full h-full">
      <g transform={sleeping ? 'translate(0 9)' : seated ? 'translate(0 8) rotate(-4 26 22)' : `translate(0 ${arc})`}>
        <g transform={`rotate(${seated || sleeping ? 6 : flukes}, 7, 21)`}>
          <path d="M8 21 Q3 15 -1 15.5 Q2 19 3 21 Q2 23 -1 26.5 Q3 27 8 21 Z" fill="white" fillOpacity="0.85" />
        </g>
        <path d="M7 21 Q14 13 28 12.5 Q40 12.5 45 18.5 Q47 21 45 23.5 Q38 29 26 28.5 Q14 28 7 21 Z" fill="white" />
        <path d="M12 23 Q24 29 42 24.5 Q36 28.8 25 28.5 Q15 27.6 12 23 Z" fill="white" fillOpacity="0.8" />
        <path d="M26 13 Q25 6.5 21 5.5 Q23.5 9.5 21.5 13.5 Z" fill="white" />
        <path d="M44.5 18.8 Q50 19.2 53 21 Q50 22.8 44.5 22.6 Z" fill="white" />
        <path d="M45.5 22 Q49 22.8 52.5 21.4" stroke={ink} strokeOpacity="0.4" strokeWidth="0.5" fill="none" strokeLinecap="round" />
        <g transform={`rotate(${sleeping ? 70 : seated ? 30 : fin}, 30, 25.5)`}>
          <path d="M30 25.5 L26 32 L33.5 26.5 Z" fill="white" fillOpacity="0.8" />
        </g>
        <SpriteEye sleeping={sleeping} cx="40" cy="18" r="1.1" fill={ink} />
      </g>
    </svg>
  )
}

function DriftingJellyfish({ legPhase, seated, sleeping }: AnimalSpriteProps) {
  const resting = seated || sleeping
  const pulse = resting ? 0 : Math.sin(legPhase * 2)
  const drift = resting ? 0 : Math.sin(legPhase) * 1.5
  const reach = resting ? 9 : 14
  const ink = 'oklch(0.3 0.05 320)'
  const tentacle = (x: number, index: number) => {
    const sway = resting ? (index % 2 ? 1.5 : -1.5) : Math.sin(legPhase * 2 + index) * 2.2
    return `M${x} 22 q${sway} ${reach / 4} 0 ${reach / 2} q${-sway} ${reach / 4} 0 ${reach / 2}`
  }

  return (
    <SeatableSprite seat={resting ? 'translate(0 5)' : undefined}>
      <g transform={`translate(0 ${drift - 1})`}>
        {[16.5, 20.5, 29.5, 33.5].map((x, index) => <path key={x} d={tentacle(x, index)} stroke="white" opacity="0.6" strokeWidth="0.8" fill="none" strokeLinecap="round" />)}
        {[23, 27].map((x, index) => <path key={x} d={tentacle(x, index + 1)} stroke="white" opacity="0.8" strokeWidth="2.2" fill="none" strokeLinecap="round" />)}
        <g transform={`translate(25 22) scale(${1 + pulse * 0.05} ${1 - pulse * 0.08}) translate(-25 -22)`}>
          <path d="M12 22.5 Q11.5 7 25 7 Q38.5 7 38 22.5 Q34.8 20.8 31.6 22.5 Q28.3 20.8 25 22.5 Q21.7 20.8 18.4 22.5 Q15.2 20.8 12 22.5 Z" fill="white" />
          <path d="M16 15 Q18 10 23 9.5" stroke="white" opacity="0.8" strokeWidth="1.4" fill="none" strokeLinecap="round" />
          <SpriteEye sleeping={sleeping} cx="26.5" cy="16" r="0.95" fill={ink} />
          <SpriteEye sleeping={sleeping} cx="31.5" cy="16" r="0.95" fill={ink} />
          {!sleeping && <path d="M27.8 18.4 q1.2 1 2.4 0" stroke={ink} strokeWidth="0.6" fill="none" strokeLinecap="round" />}
        </g>
      </g>
    </SeatableSprite>
  )
}

function ScurryingLadybug({ legPhase, seated, sleeping }: AnimalSpriteProps) {
  const resting = seated || sleeping
  const flutter = resting ? 0 : Math.sin(legPhase * 5) * 22
  const ink = 'oklch(0.2 0.01 250)'
  const wing = { fill: 'oklch(0.95 0.03 230)', fillOpacity: 0.75, stroke: 'oklch(0.7 0.04 230)', strokeWidth: 0.5 }
  const leg = (x: number, index: number, far: boolean) => {
    const angle = resting ? 0 : Math.sin(legPhase * 2 + index * 2.1 + (far ? Math.PI : 0)) * 22
    return (
      <g key={`${far}${x}`} transform={`rotate(${angle}, ${x}, 30.5)`}>
        <path d={`M${x} 30.5 l${(index - 1) * 1.2} 5.6 l1.4 0.5`} stroke={ink} strokeOpacity={far ? 0.6 : 1} strokeWidth="0.9" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      </g>
    )
  }

  return (
    <SeatableSprite seat={resting ? 'translate(0 2.5)' : undefined}>
      {[20.5, 26.5, 32.5].map((x, index) => leg(x, index, true))}
      {!resting && <g transform={`rotate(${-20 - flutter}, 26, 18)`}>
        <ellipse cx="22" cy="10.5" rx="3.6" ry="8" transform="rotate(-28 22 10.5)" {...wing} />
      </g>}
      <path d="M10.5 31 Q10.5 16 24.5 16 Q37.5 16 37.5 31 Z" fill="white" />
      {[[17, 24.5, 2.2], [23.8, 20.6, 2], [29.5, 25.5, 2.3], [21.6, 28.4, 1.6], [33.4, 21.4, 1.4]].map(([cx, cy, r]) => (
        <circle key={cx} cx={cx} cy={cy} r={r} fill="white" fillOpacity="0.8" />
      ))}
      <path d="M10.6 31 H37.4" stroke={ink} strokeWidth="1" strokeLinecap="round" />
      <circle cx="39" cy="28" r="4.3" fill="white" fillOpacity="0.8" />
      <ellipse cx="40.4" cy="25.6" rx="1.4" ry="1" fill="white" fillOpacity="0.7" />
      <SpriteEye sleeping={sleeping} cx="41.4" cy="28" r="0.85" fill="oklch(0.96 0 0)" />
      <path d="M40.5 24.2 q1.8 -3.6 4.6 -3.8 M42 24.8 q2.8 -2.4 5 -1.4" stroke={ink} strokeWidth="0.6" fill="none" strokeLinecap="round" />
      {[19.5, 25.5, 31.5].map((x, index) => leg(x, index, false))}
      {!resting && <g transform={`rotate(${flutter}, 24, 18)`}>
        <ellipse cx="19" cy="11" rx="4" ry="8.5" transform="rotate(-38 19 11)" {...wing} />
      </g>}
    </SeatableSprite>
  )
}

function CreepingSpider({ legPhase, seated, sleeping }: AnimalSpriteProps) {
  const resting = seated || sleeping
  const bob = resting ? 0 : Math.abs(Math.sin(legPhase * 2)) * 0.7
  const ink = 'oklch(0.16 0.01 40)'
  const shine = 'oklch(0.9 0.02 40)'
  const leg = (index: number, far: boolean) => {
    const hip = 26 + index * 1.6 + (far ? 1 : 0)
    const spread = [-13, -6.5, 6, 12.5][index] * (sleeping ? 0.45 : seated ? 0.75 : 1)
    const phase = legPhase * 2 + index * 1.6 + (far ? Math.PI : 0)
    const foot = hip + spread + (resting ? 0 : Math.sin(phase) * 2.2)
    const footY = sleeping ? 34.5 : 38 - (resting ? 0 : Math.max(0, Math.sin(phase)) * 1.6)
    const knee = sleeping ? 29 : 18.5 + Math.abs(index - 1.5) * 0.8
    return (
      <path key={`${far}${index}`} d={`M${hip} 26.5 L${(hip + foot) / 2 + spread * 0.15} ${knee} L${foot} ${footY}`}
        stroke="white" opacity={far ? '0.8' : undefined} strokeWidth="1.3" fill="none" strokeLinecap="round" strokeLinejoin="round" />
    )
  }

  return (
    <SeatableSprite seat={sleeping ? 'translate(0 3)' : undefined}>
      <g transform={`translate(0 ${-bob})`}>
        {[0, 1, 2, 3].map(index => leg(index, true))}
        <ellipse cx="17" cy="23.5" rx="9" ry="7.5" fill="white" />
        <path d="M11.5 21 l3 2 3-2 3 2 3-2" stroke="white" opacity="0.7" strokeWidth="1.1" fill="none" strokeLinecap="round" strokeLinejoin="round" />
        <ellipse cx="29.5" cy="26" rx="6" ry="4.6" fill="white" />
        {[0, 1, 2, 3].map(index => leg(index, false))}
        <path d="M34.6 27.8 q1.2 2.2 -0.4 3.4 M33.2 28.4 q1 2 -0.6 3" stroke="white" opacity="0.8" strokeWidth="1" fill="none" strokeLinecap="round" />
        <SpriteEye sleeping={sleeping} cx="33.2" cy="24.2" r="1.05" fill={sleeping ? shine : ink} />
        <SpriteEye sleeping={sleeping} cx="34.8" cy="26" r="0.7" fill={sleeping ? shine : ink} />
        <SpriteEye sleeping={sleeping} cx="31.4" cy="23.3" r="0.6" fill={sleeping ? shine : ink} />
        {!sleeping && <circle cx="32.9" cy="23.8" r="0.35" fill={shine} />}
      </g>
    </SeatableSprite>
  )
}

const SHEEP_FLEECE = [[14, 20, 5], [18.5, 16.5, 5.3], [24.5, 15.6, 5.5], [30.5, 17, 5.1], [33.5, 22.5, 4.8], [29, 26.3, 5], [22, 27, 5.4], [15, 25.8, 4.8], [23.5, 21.5, 7]] as const

function BouncingSheep({ legPhase, seated, sleeping }: AnimalSpriteProps) {
  const bob = seated || sleeping ? 0 : Math.abs(Math.sin(legPhase)) * 1.6
  const ink = 'oklch(0.22 0.01 60)'
  const pale = 'oklch(0.96 0.01 90)'

  return (
    <SeatableSprite seat={sleeping ? 'translate(0 7.5)' : seated ? 'translate(0 6.5) rotate(-10 23 30)' : undefined}>
      <g transform={`translate(0 ${-bob})`}>
        <SpriteLegs hips={[15.5, 19, 28.5, 32]} top={28} length={9.5} width={2.4} swing={26} near="0.8" far="0.8"
          legPhase={legPhase} seated={seated} sleeping={sleeping} />
        <circle cx="9.5" cy="19.5" r="2.6" fill="white" />
        {SHEEP_FLEECE.map(([cx, cy, r]) => <circle key={`${cx} ${cy}`} cx={cx} cy={cy} r={r} fill="white" />)}
        <g transform={sleeping ? 'translate(-1 6) rotate(16 38 17)' : undefined}>
          <ellipse cx="35.2" cy="15.6" rx="3" ry="1.3" transform="rotate(-28 35.2 15.6)" fill="white" fillOpacity="0.8" />
          <ellipse cx="39.5" cy="18" rx="4.1" ry="5.6" transform="rotate(-38 39.5 18)" fill="white" fillOpacity="0.8" />
          <circle cx="37.2" cy="13" r="2.8" fill="white" />
          <SpriteEye sleeping={sleeping} cx="40.4" cy="16" r="1" fill={pale} />
          {!sleeping && <circle cx="40.7" cy="16" r="0.5" fill={ink} />}
          <path d="M42.4 20.6 q0.9 0.6 1.8 -0.2" stroke={pale} strokeOpacity="0.7" strokeWidth="0.5" fill="none" strokeLinecap="round" />
        </g>
      </g>
    </SeatableSprite>
  )
}

function StrollingLlama({ legPhase, seated, sleeping }: AnimalSpriteProps) {
  const nod = seated || sleeping ? 0 : Math.sin(legPhase * 2) * 3
  const bob = seated || sleeping ? 0 : Math.abs(Math.sin(legPhase)) * 0.8
  const ink = 'oklch(0.28 0.03 60)'

  return (
    <SeatableSprite seat={sleeping ? 'translate(0 9.5)' : seated ? 'translate(0 8.5) rotate(-8 22 28)' : undefined}>
      <g transform={`translate(0 ${-bob})`}>
        <path d="M11.5 20 q-3.2 0.6 -3 4.2" stroke="white" strokeWidth="2.6" fill="none" strokeLinecap="round" />
        <SpriteLegs hips={[14.5, 18, 28, 31.5]} top={26} length={11.5} width={2.7} swing={24}
          legPhase={legPhase} seated={seated} sleeping={sleeping}
          foot={(x, y) => <path d={`M${x - 1} ${y + 1} h2.4`} stroke={ink} strokeWidth="1.4" strokeLinecap="round" />} />
        <ellipse cx="22.5" cy="22" rx="11.5" ry="6.8" fill="white" />
        <path d="M17 15.8 Q22.5 14 28 15.8 L28.6 22.5 Q22.5 24 16.4 22.5 Z" fill="white" fillOpacity="0.7" />
        <path d="M16.6 22.6 Q22.5 24.2 28.5 22.6" stroke="white" opacity="0.8" strokeWidth="1" strokeDasharray="1 0.8" fill="none" />
        <g transform={`rotate(${sleeping ? 25 : seated ? -4 : nod}, 30, 21)`}>
          <path d="M30 21 L34.5 8.5" stroke="white" strokeWidth="6" strokeLinecap="round" />
          <path d="M32.6 5.6 Q31.6 0.4 33.4 0.6 Q34.6 2.6 34.4 5.4 Z M35 5.2 Q35.6 -0.2 37.2 0.6 Q37.2 3.2 36.6 5.6 Z" fill="white" />
          <ellipse cx="37" cy="7.6" rx="4.6" ry="3.2" transform="rotate(8 37 7.6)" fill="white" />
          <ellipse cx="40.4" cy="9" rx="2.2" ry="1.9" fill="white" fillOpacity="0.8" />
          <path d="M40.2 10.4 q0.9 0.6 1.9 0" stroke={ink} strokeWidth="0.5" fill="none" strokeLinecap="round" />
          <SpriteEye sleeping={sleeping} cx="37.2" cy="6.6" r="0.95" fill={ink} />
        </g>
      </g>
    </SeatableSprite>
  )
}

const TIGER_STRIPES = [15, 19, 23, 27, 31].map((x, index) => {
  const top = 21 - 6.8 * Math.sqrt(1 - ((x - 23) / 13) ** 2)
  return `M${x} ${(top + 0.2).toFixed(2)} q-1.3 2.6 0.3 ${index % 2 ? 4.4 : 5.4}`
}).join(' ')

function StalkingTiger({ legPhase, seated, sleeping }: AnimalSpriteProps) {
  const tailCurve = Math.sin(legPhase) * 8
  const ink = 'oklch(0.2 0.01 40)'

  return (
    <SeatableSprite seat={sleeping ? 'translate(0 10)' : seated ? 'translate(0 8.5) rotate(-22 24 23)' : undefined}>
      <g transform={sleeping ? 'rotate(-40 11 19)' : seated ? 'rotate(30 11 19)' : undefined}>
        <path d={`M11 19 Q3 ${21 + tailCurve * 0.4} ${4 + tailCurve * 0.3} 30`} stroke="white" strokeWidth="2.1" fill="none" strokeLinecap="round" />
        <path d={`M${4.3 + tailCurve * 0.3} 26.6 L${4 + tailCurve * 0.3} 30`} stroke={ink} strokeWidth="2.1" strokeLinecap="round" />
      </g>
      <SpriteLegs hips={[14, 18, 29, 33]} top={24} length={14} width={3} swing={32}
        legPhase={legPhase} seated={seated} sleeping={sleeping}
        foot={(x, y) => <>
          <path d={`M${x - 1.5} ${y - 8} h3 M${x - 1.5} ${y - 4.5} h3`} stroke={ink} strokeWidth="0.9" />
          <ellipse cx={x + 0.6} cy={y} rx="1.9" ry="1.2" fill="white" fillOpacity="0.8" />
        </>} />
      <ellipse cx="23" cy="21" rx="13" ry="6.8" fill="white" />
      <ellipse cx="26" cy="25.6" rx="8" ry="2.2" fill="white" fillOpacity="0.8" />
      <path d={TIGER_STRIPES} stroke={ink} strokeWidth="1.2" fill="none" strokeLinecap="round" />
      <g transform={sleeping ? 'translate(-2 6) rotate(10 38 16)' : undefined}>
        <circle cx="35.6" cy="11.4" r="2" fill="white" />
        <circle cx="35.6" cy="11.4" r="0.9" fill="white" fillOpacity="0.8" />
        <circle cx="39" cy="16.5" r="5.6" fill="white" />
        <ellipse cx="42.2" cy="19" rx="3" ry="2.2" fill="white" fillOpacity="0.8" />
        <path d="M43 16.8 L45.1 17.2 L44 18.6 Z" fill="oklch(0.55 0.1 20)" />
        <path d="M37.4 11.6 l0.6 2 M39.6 11.2 v2.2 M34.4 16.5 l2.2 0.6 M34.8 19 l2 -0.4" stroke={ink} strokeWidth="0.8" strokeLinecap="round" />
        <SpriteEye sleeping={sleeping} cx="40.6" cy="15" r="1.05" />
      </g>
    </SeatableSprite>
  )
}

function LopingWolf({ legPhase, seated, sleeping }: AnimalSpriteProps) {
  const tailSwing = Math.sin(legPhase) * 8
  const bob = seated || sleeping ? 0 : Math.abs(Math.sin(legPhase)) * 1.2
  const ink = 'oklch(0.2 0.01 250)'

  return (
    <SeatableSprite seat={sleeping ? 'translate(0 9)' : seated ? 'translate(0 7.5) rotate(-22 24 24)' : undefined}>
      <g transform={`translate(0 ${-bob})`}>
        <g transform={`rotate(${sleeping ? 30 : seated ? 60 : tailSwing}, 13, 19.5)`}>
          <path d="M13.5 18.5 C7 17.5 2.5 21.5 2 28 C6 27.5 10.5 25 14 23 Z" fill="white" />
          <path d="M2 28 C2.3 25 3.5 23.2 5.5 22 C5.4 24.6 4.6 26.6 2 28 Z" fill="white" fillOpacity="0.7" />
        </g>
        <SpriteLegs hips={[15, 18.5, 30, 33.5]} top={24} length={13.5} width={2.7} swing={30}
          legPhase={legPhase} seated={seated} sleeping={sleeping}
          foot={(x, y) => <ellipse cx={x + 0.6} cy={y} rx="1.8" ry="1.1" fill="white" fillOpacity="0.8" />} />
        <ellipse cx="24" cy="20.5" rx="12.5" ry="6.8" fill="white" />
        <ellipse cx="33.5" cy="23" rx="4" ry="4.2" fill="white" fillOpacity="0.8" />
        <path d="M14 15.8 Q22 12.6 30 15" stroke="white" opacity="0.7" strokeWidth="1.6" fill="none" strokeLinecap="round" />
        <g transform={sleeping ? 'translate(-2 7) rotate(12 38 16)' : undefined}>
          <path d="M33.6 12.5 L34.4 4.5 L38.2 10.5 Z M37.6 10.6 L40.6 4.6 L41.2 12.2 Z" fill="white" />
          <path d="M34.8 10.6 L35.2 6.8 L37 9.8 Z" fill="white" fillOpacity="0.7" />
          <circle cx="37.6" cy="15" r="5.4" fill="white" />
          <path d="M40 12.8 L48.8 16 Q48.6 18.4 46 19 L39.6 19.6 Z" fill="white" />
          <path d="M39.2 18.2 Q44 20.6 47.4 18.8 Q44 21.6 39.6 20.6 Z" fill="white" fillOpacity="0.8" />
          <circle cx="48.6" cy="16.2" r="1" fill={ink} />
          <SpriteEye sleeping={sleeping} cx="39.5" cy="13.6" r="0.95" fill={ink} />
        </g>
      </g>
    </SeatableSprite>
  )
}

const NARWHAL_SPOTS = [[15, 18, 1.2], [20, 16.2, 1], [25.5, 16.8, 1.3], [31, 16, 0.9], [18.5, 22, 0.8], [27, 21.5, 1]] as const

function SwimmingNarwhal({ legPhase, seated, sleeping }: AnimalSpriteProps) {
  const roll = Math.sin(legPhase * 0.9) * 1.8
  const flukes = Math.sin(legPhase * 1.3) * 20
  const fin = Math.sin(legPhase * 1.6) * 12
  const ink = 'oklch(0.25 0.02 250)'

  return (
    <svg viewBox="-4 0 62 40" preserveAspectRatio={seated ? 'xMidYMax meet' : undefined} className="w-full h-full">
      <g transform={sleeping ? 'translate(0 8)' : seated ? 'translate(0 7) rotate(-3 26 24)' : `translate(0 ${roll})`}>
        <g transform={`rotate(${seated || sleeping ? -5 : flukes}, 6, 23)`}>
          <path d="M7 23 Q2 16 -3 17 Q0 20.5 1 23 Q0 25.5 -3 29 Q2 30 7 23 Z" fill="white" fillOpacity="0.85" />
        </g>
        <path d="M6 23 Q14 13.5 28 13.5 Q40 13.5 43 21 Q43.5 27 36 29.5 Q24 32 14 28.5 Q8 26.5 6 23 Z" fill="white" />
        <path d="M14 27.5 Q26 31 37 28 Q30 31.8 22 31.2 Q16 30.5 14 27.5 Z" fill="white" fillOpacity="0.8" />
        {NARWHAL_SPOTS.map(([cx, cy, r]) => <circle key={`${cx} ${cy}`} cx={cx} cy={cy} r={r} fill="white" fillOpacity="0.7" />)}
        <path d="M42.5 19.5 L57 14.5" stroke="oklch(0.88 0.05 85)" strokeWidth="2" strokeLinecap="round" />
        <path d="M44.5 18.6 l1 1.1 M47.5 17.6 l1 1.1 M50.5 16.5 l1 1.1 M53.5 15.5 l0.9 1" stroke="oklch(0.62 0.05 75)" strokeWidth="0.55" />
        <g transform={`rotate(${sleeping ? 60 : seated ? 28 : fin}, 33, 27)`}>
          <path d="M33 26.5 Q30 31.5 27.5 33 Q32.5 32 35.5 27.5 Z" fill="white" fillOpacity="0.8" />
        </g>
        <SpriteEye sleeping={sleeping} cx="37.5" cy="21" r="1.05" fill={ink} />
        <path d="M39.5 25.4 q2 0.8 3.4 -0.6" stroke={ink} strokeOpacity="0.45" strokeWidth="0.5" fill="none" strokeLinecap="round" />
      </g>
    </svg>
  )
}

// Indexed by animal ID, independent of the order in the picker.
const ANIMAL_SPRITES = [
  RunningDog, RunningCat, RunningBunny, RunningBird, RunningSnake,
  RunningOstrich, RunningGorilla, RunningPanther, RunningDragon, RunningGriffin,
  RunningCthulhu, RunningBanana, RunningSquirrel, RunningSasquatch, RunningLizardKing,
  RunningZombie, RunningTRex, RunningAlligator, SwimmingAnglerfish, SwimmingShark,
  SwimmingWhale, RunningMouse, RunningSnail, RunningGerm, RunningBeer,
  RunningWalrus, SwimmingBlobfish, RunningDice, RunningUnicorn, RunningAnteater, CrawlingCaterpillar, RunningPlatypus,
  RunningFox, HoppingFrog, WaddlingPenguin, FlyingOwl, FlyingBat, FlutteringButterfly, BuzzingBee, PloddingTurtle,
  CrawlingOctopus, ScuttlingCrab, StompingElephant, GallopingGiraffe, ProwlingLion, LumberingBear, TrottingPig, GrazingCow,
  AmblingSloth, ScurryingHedgehog, SneakingRaccoon, BlazingPhoenix, WigglingAxolotl, BumblingTardigrade,
  HoppingKangaroo, ClingingKoala, RollingPanda, GallopingZebra, WallowingHippo, SwingingMonkey, WaddlingDuck, WadingFlamingo,
  SquawkingParrot, StruttingPeacock, GallumphingSeal, LeapingDolphin, DriftingJellyfish, ScurryingLadybug, CreepingSpider, BouncingSheep,
  StrollingLlama, StalkingTiger, LopingWolf, SwimmingNarwhal,
]

function RunningAnimal({ variant, legPhase, pose, paletteId = variant }: {
  variant: number; legPhase: number; pose?: GardenRestPose; paletteId?: number
}) {
  const Sprite = ANIMAL_SPRITES[variant] ?? RunningDog
  return (
    <span className={`animal-sprite animal-sprite-${paletteId}`}>
      <Sprite legPhase={legPhase} seated={pose !== undefined} sleeping={pose === 'sleep'} />
    </span>
  )
}

function PeekingAnimal({ variant, side }: { variant: number; side: 'left' | 'right' }) {
  const peekAmount = 12
  const isLargeAnimal = variant === 8 || variant === 9 || variant === 10 || variant === 13 || variant === 14 || variant === 15 || variant === 16 || variant === 18 || variant === 20 || variant === 21 || [42, 43, 44, 45, 47, 51, 57, 58, 65, 71, 73].includes(variant)
  const isBanana = variant === 11
  
  return (
    <div
      className={`absolute ${isLargeAnimal ? 'w-16 h-16 md:w-20 md:h-20' : isBanana ? 'w-14 h-14 md:w-16 md:h-16' : 'w-10 h-10 md:w-12 md:h-12'}`}
      style={{
        top: '60%',
        left: side === 'left' ? `-${peekAmount}%` : 'auto',
        right: side === 'right' ? `-${peekAmount}%` : 'auto',
        transform: `translateY(-50%) scaleX(${side === 'left' ? 1 : -1})`,
      }}
    >
      <RunningAnimal variant={variant} legPhase={0} />
    </div>
  )
}

type IdleState = 'hidden' | 'peeking' | 'walking' | 'running' | 'feeding'

function TileAnimal({ isAnimating, isHovered, animalIndex, totalAnimals, animalType, forcePeek, forceFeeding }: { isAnimating: boolean; isHovered: boolean; animalIndex: number; totalAnimals: number; animalType: number; forcePeek?: boolean; forceFeeding?: boolean }) {
  const [legPhase, setLegPhase] = useState(0)
  const [position, setPosition] = useState({ x: -20, y: 65 })
  const [direction, setDirection] = useState(1)
  const [idleState, setIdleState] = useState<IdleState>('hidden')
  const [peekSide, setPeekSide] = useState<'left' | 'right'>('left')
  const animationRef = useRef<number | null>(null)
  const startTimeRef = useRef<number | null>(null)
  const idleTimerRef = useRef<number | null>(null)
  const walkStartPosRef = useRef({ x: 0, y: 65 })
  const staggerDelay = animalIndex * 120

  const clearAnimations = () => {
    if (animationRef.current) {
      cancelAnimationFrame(animationRef.current)
      animationRef.current = null
    }
    startTimeRef.current = null
  }

  const speedUpRef = useRef(false)

  const speedUp = () => {
    speedUpRef.current = true
  }

  useEffect(() => {
    if (isHovered && idleState === 'walking') {
      speedUp()
    } else if (isHovered && idleState === 'peeking') {
      setIdleState('hidden')
    }
  }, [isHovered, idleState])

  useEffect(() => {
    if (forcePeek) {
      clearAnimations()
      if (idleTimerRef.current) {
        clearTimeout(idleTimerRef.current)
        idleTimerRef.current = null
      }
      const side = Math.random() > 0.5 ? 'left' : 'right'
      setPeekSide(side)
      setIdleState('peeking')
    } else if (!forcePeek && idleState === 'peeking') {
      setIdleState('hidden')
    }
  }, [forcePeek])

  const forceFeedingRef = useRef(forceFeeding)
  forceFeedingRef.current = forceFeeding

  useEffect(() => {
    if (forceFeeding) {
      clearAnimations()
      if (idleTimerRef.current) {
        clearTimeout(idleTimerRef.current)
        idleTimerRef.current = null
      }
      
      const newDirection = Math.random() > 0.5 ? 1 : -1
      setDirection(newDirection)
      const startX = newDirection === 1 ? -25 : 125
      setPosition({ x: startX, y: 50 })
      setIdleState('feeding')
      startTimeRef.current = null
      
      const targetX = 50
      
      const animateToCenter = (timestamp: number) => {
        if (!forceFeedingRef.current) return
        if (!startTimeRef.current) startTimeRef.current = timestamp
        const elapsed = timestamp - startTimeRef.current
        
        const phase = elapsed * 0.02
        setLegPhase(phase)
        
        const progress = Math.min(elapsed / 600, 1)
        const eased = 1 - Math.pow(1 - progress, 3)
        
        const newX = startX + (targetX - startX) * eased
        const bounce = Math.sin(phase * 2) * 2
        setPosition({ x: newX, y: 50 + bounce })
        
        if (progress < 1) {
          animationRef.current = requestAnimationFrame(animateToCenter)
        } else {
          startTimeRef.current = null
          const animateJump = (ts: number) => {
            if (!forceFeedingRef.current) return
            if (!startTimeRef.current) startTimeRef.current = ts
            const jumpElapsed = ts - startTimeRef.current
            
            const jumpPhase = jumpElapsed * 0.005
            setLegPhase(jumpPhase)
            
            const jumpHeight = Math.abs(Math.sin(jumpPhase * 1.2)) * 12
            setPosition({ x: 50, y: 50 - jumpHeight })
            
            animationRef.current = requestAnimationFrame(animateJump)
          }
          animationRef.current = requestAnimationFrame(animateJump)
        }
      }
      
      animationRef.current = requestAnimationFrame(animateToCenter)
    } else if (!forceFeeding && idleState === 'feeding') {
      clearAnimations()
      
      const exitDirection = direction
      const startX = 50
      const targetX = exitDirection === 1 ? 125 : -25
      setPosition({ x: startX, y: 50 })
      startTimeRef.current = null
      
      const animateExit = (timestamp: number) => {
        if (!startTimeRef.current) startTimeRef.current = timestamp
        const elapsed = timestamp - startTimeRef.current
        
        const phase = elapsed * 0.025
        setLegPhase(phase)
        
        const progress = Math.min(elapsed / 500, 1)
        const eased = progress * progress
        
        const newX = startX + (targetX - startX) * eased
        const bounce = Math.sin(phase * 2) * 2
        setPosition({ x: newX, y: 50 + bounce })
        
        if (progress < 1) {
          animationRef.current = requestAnimationFrame(animateExit)
        } else {
          setIdleState('hidden')
        }
      }
      
      animationRef.current = requestAnimationFrame(animateExit)
    }
  }, [forceFeeding])

  useEffect(() => {
    if (isAnimating) {
      clearAnimations()
      if (idleTimerRef.current) {
        clearTimeout(idleTimerRef.current)
        idleTimerRef.current = null
      }
      
      const startTimer = window.setTimeout(() => {
        setIdleState('running')
        const newDirection = Math.random() > 0.5 ? 1 : -1
        setDirection(newDirection)
        const yOffset = totalAnimals > 1 ? (animalIndex % 3) * 8 - 8 : 0
        const startX = newDirection === 1 ? -25 : 125
        const targetX = newDirection === 1 ? 125 : -25
        setPosition({ x: startX, y: 65 + yOffset })
        startTimeRef.current = null
        
        const animate = (timestamp: number) => {
          if (!startTimeRef.current) startTimeRef.current = timestamp
          const elapsed = timestamp - startTimeRef.current
          
          const phase = elapsed * 0.025
          setLegPhase(phase)
          
          const progress = Math.min(elapsed / 1200, 1)
          const eased = 1 - Math.pow(1 - progress, 3)
          
          const newX = startX + (targetX - startX) * eased
          const bounce = Math.sin(phase * 2) * 2
          setPosition({ x: newX, y: 65 + yOffset + bounce })
          
          if (progress < 1) {
            animationRef.current = requestAnimationFrame(animate)
          } else {
            setIdleState('hidden')
          }
        }
        
        animationRef.current = requestAnimationFrame(animate)
      }, staggerDelay)

      return () => window.clearTimeout(startTimer)
    }
  }, [isAnimating, staggerDelay, animalIndex, totalAnimals])

  useEffect(() => {
    if (idleState !== 'hidden' && idleState !== 'peeking') return
    if (forcePeek || forceFeeding) return
    
    const scheduleIdleAction = () => {
      if (idleTimerRef.current) {
        clearTimeout(idleTimerRef.current)
        idleTimerRef.current = null
      }
      
      const delay = 3000 + Math.random() * 8000
      
      idleTimerRef.current = window.setTimeout(() => {
        if (isAnimating || isHovered || forcePeek || forceFeeding) {
          scheduleIdleAction()
          return
        }
        
        const action = Math.random()
        
        if (action < 0.5) {
          const side = Math.random() > 0.5 ? 'left' : 'right'
          setPeekSide(side)
          setIdleState('peeking')
          
          setTimeout(() => {
            if (!forcePeek && !forceFeeding) {
              setIdleState('hidden')
              scheduleIdleAction()
            }
          }, 2000 + Math.random() * 2000)
        } else {
          const walkDir = Math.random() > 0.5 ? 1 : -1
          setDirection(walkDir)
          const startX = walkDir === 1 ? -25 : 125
          walkStartPosRef.current = { x: startX, y: 65 }
          setPosition({ x: startX, y: 65 })
          setIdleState('walking')
          startTimeRef.current = null
          speedUpRef.current = false
          
          let currentSpeed = 1
          let currentX = startX
          const targetX = walkDir === 1 ? 125 : -25
          const totalDistance = Math.abs(targetX - startX)
          let lastTimestamp: number | null = null
          
          const animateWalk = (timestamp: number) => {
            if (forceFeedingRef.current) {
              return
            }
            
            if (!lastTimestamp) lastTimestamp = timestamp
            const deltaTime = timestamp - lastTimestamp
            lastTimestamp = timestamp
            
            if (speedUpRef.current && currentSpeed < 8) {
              currentSpeed = Math.min(currentSpeed + deltaTime * 0.02, 8)
            }
            
            const baseSpeed = totalDistance / 6000
            const actualSpeed = baseSpeed * currentSpeed * deltaTime
            
            if (walkDir === 1) {
              currentX += actualSpeed
            } else {
              currentX -= actualSpeed
            }
            
            const legSpeed = speedUpRef.current ? 0.025 : 0.008
            const phase = (timestamp * legSpeed)
            setLegPhase(phase)
            
            const bounce = Math.sin(phase * 2) * (speedUpRef.current ? 2 : 1)
            setPosition({ x: currentX, y: 65 + bounce })
            
            const reachedEnd = walkDir === 1 ? currentX >= targetX : currentX <= targetX
            
            if (!reachedEnd) {
              animationRef.current = requestAnimationFrame(animateWalk)
            } else {
              setIdleState('hidden')
              speedUpRef.current = false
              scheduleIdleAction()
            }
          }
          
          animationRef.current = requestAnimationFrame(animateWalk)
        }
      }, delay)
    }
    
    if (idleState === 'hidden') {
      scheduleIdleAction()
    }
    
    return () => {
      if (idleTimerRef.current) {
        clearTimeout(idleTimerRef.current)
        idleTimerRef.current = null
      }
    }
  }, [idleState, isAnimating, isHovered, forcePeek, forceFeeding])

  useEffect(() => {
    return () => {
      clearAnimations()
      if (idleTimerRef.current) {
        clearTimeout(idleTimerRef.current)
      }
    }
  }, [])

  const isLargeAnimal = animalType === 8 || animalType === 9 || animalType === 10 || animalType === 13 || animalType === 14 || animalType === 15 || animalType === 16 || animalType === 18 || animalType === 20

  return (
    <AnimatePresence mode="wait">
      {idleState === 'peeking' && (
        <motion.div
          key="peeking"
          initial={{ opacity: 0, x: peekSide === 'left' ? -20 : 20 }}
          animate={{ opacity: 0.9, x: 0 }}
          exit={{ opacity: 0, x: peekSide === 'left' ? -20 : 20 }}
          transition={{ 
            duration: 0.4,
            ease: "easeInOut"
          }}
          className="absolute inset-0 pointer-events-none overflow-visible"
        >
          <PeekingAnimal variant={animalType} side={peekSide} />
        </motion.div>
      )}
      {(idleState === 'walking' || idleState === 'running' || idleState === 'feeding') && (
        <motion.div
          key="moving"
          className={`absolute pointer-events-none ${isLargeAnimal ? 'w-24 h-24 md:w-28 md:h-28' : 'w-14 h-14 md:w-18 md:h-18'}`}
          style={{ 
            left: `${position.x}%`, 
            top: `${position.y}%`,
            transform: `translateX(-50%) translateY(-50%) scaleX(${direction})`,
          }}
          initial={{ opacity: 0 }}
          animate={{ opacity: 0.95 }}
          exit={{ opacity: 0 }}
        >
          <RunningAnimal variant={animalType} legPhase={legPhase} />
        </motion.div>
      )}
    </AnimatePresence>
  )
}

function TallyTile({ 
  tally, 
  goalTotal,
  isAnimating,
  animatingCount,
  animationRunId,
  forcePeek,
  forceFeeding,
  onIncrement, 
  onStartLongPress, 
  onCancelLongPress,
  onOpenEdit 
}: { 
  tally: Tally
  goalTotal?: number
  isAnimating: boolean
  animatingCount: number
  animationRunId: number
  forcePeek?: boolean
  forceFeeding?: boolean
  onIncrement: () => void
  onStartLongPress: () => void
  onCancelLongPress: () => void
  onOpenEdit: () => void
}) {
  const [isHovered, setIsHovered] = useState(false)
  const maxAnimals = Math.min(animatingCount, 20)
  const animalType = tally.animalType ?? 0
  const goal = getGoal(tally)
  
  return (
    <motion.button
      whileTap={{ scale: 0.95 }}
      onClick={onIncrement}
      onContextMenu={(e) => {
        e.preventDefault()
        onOpenEdit()
      }}
      onTouchStart={onStartLongPress}
      onTouchEnd={onCancelLongPress}
      onTouchMove={onCancelLongPress}
      onMouseDown={onStartLongPress}
      onMouseUp={onCancelLongPress}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => {
        setIsHovered(false)
        onCancelLongPress()
      }}
      className="w-full focus:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 rounded-xl"
    >
      <Card 
        className="aspect-square cursor-pointer transition-all hover:shadow-lg hover:-translate-y-0.5 border-0 overflow-hidden relative"
        style={{ backgroundColor: tally.color }}
      >
        {animalType !== NO_ANIMAL && (isAnimating ? (
          Array.from({ length: maxAnimals }).map((_, i) => (
            <TileAnimal 
              key={`${animationRunId}-${i}`}
              isAnimating={isAnimating} 
              isHovered={isHovered} 
              animalIndex={i}
              totalAnimals={maxAnimals}
              animalType={animalType}
              forcePeek={false}
              forceFeeding={false}
            />
          ))
        ) : (
          <TileAnimal 
            isAnimating={false} 
            isHovered={isHovered} 
            animalIndex={0} 
            totalAnimals={1} 
            animalType={animalType}
            forcePeek={forcePeek}
            forceFeeding={forceFeeding}
          />
        ))}
        <CardContent className="relative z-10 h-full flex flex-col items-center justify-center p-4">
          <motion.span
            key={tally.count}
            initial={{ scale: 1.3, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="text-5xl md:text-6xl font-bold text-white drop-shadow-sm"
          >
            {tally.count}
          </motion.span>
          {goal?.period === 'lifetime' && goal.direction === 'at-least' && tally.count < goal.amount && (
            <span className="text-xs text-white/70 font-medium">
              / {goal.amount}
            </span>
          )}
          {goal?.period === 'lifetime' && goal.direction === 'at-least' && tally.count >= goal.amount && (
            <span className="text-xs text-white/90 font-medium flex items-center gap-1">
              <Trophy size={12} weight="fill" /> Goal!
            </span>
          )}
          {goal && goalTotal !== undefined && (goal.period !== 'lifetime' || goal.direction === 'at-most') && (
            <span className="text-xs text-white/95 font-medium drop-shadow-sm">
              {goal.period}: {goalTotal} / {goal.direction === 'at-least' ? '≥' : '≤'} {goal.amount}
              {goal.direction === 'at-least' ? (goalTotal >= goal.amount ? ' · Goal met' : '') : (goalTotal > goal.amount ? ' · Over limit' : ' · Within limit')}
            </span>
          )}
          <span 
            className="font-medium text-white/90 mt-2 w-full text-center break-words px-1 leading-tight"
            style={{
              fontSize: tally.title.length > 40 ? '0.65rem' : tally.title.length > 25 ? '0.75rem' : tally.title.length > 15 ? '0.85rem' : '0.875rem',
            }}
          >
            {tally.title}
          </span>
        </CardContent>
      </Card>
    </motion.button>
  )
}

interface ActiveTallyAnimation {
  count: number
  runId: number
}

function getTallyAnimationDuration(count: number) {
  const maxAnimals = Math.min(Math.max(count, 1), 20)
  const lastAnimalStaggerDelay = (maxAnimals - 1) * 120
  return lastAnimalStaggerDelay + 1200 + 100
}

function CalendarView({ 
  events, 
  tallies, 
  dailyNotes,
  dailyChallengeAttempts,
  onClose,
  onSaveHistoryEdits
}: { 
  events: TallyEvent[]
  tallies: Tally[]
  dailyNotes: DailyTallyNote[]
  dailyChallengeAttempts: DailyChallengeAttempts
  onClose: () => void
  onSaveHistoryEdits: (edits: HistoryEdits) => boolean
}) {
  const [currentDate, setCurrentDate] = useState(new Date())
  const [historyQuery, setHistoryQuery] = useState('')
  const searchResults = useMemo(() => searchHistory(events, tallies, dailyNotes, historyQuery), [events, tallies, dailyNotes, historyQuery])
  
  const year = currentDate.getFullYear()
  const month = currentDate.getMonth()
  
  const firstDayOfMonth = new Date(year, month, 1)
  const lastDayOfMonth = new Date(year, month + 1, 0)
  const daysInMonth = lastDayOfMonth.getDate()
  const startingDay = firstDayOfMonth.getDay()
  
  const monthNames = ['January', 'February', 'March', 'April', 'May', 'June', 
    'July', 'August', 'September', 'October', 'November', 'December']
  const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
  
  const getEventsForDay = (day: number, date = currentDate) => {
    const dayStart = new Date(date.getFullYear(), date.getMonth(), day).getTime()
    const dayEnd = new Date(date.getFullYear(), date.getMonth(), day + 1).getTime()
    return events.filter(e => e.timestamp >= dayStart && e.timestamp < dayEnd)
  }
  
  const getTallyById = (id: string) => tallies.find(t => t.id === id)
  
  const goToPrevMonth = () => {
    setCurrentDate(new Date(year, month - 1, 1))
  }
  
  const goToNextMonth = () => {
    setCurrentDate(new Date(year, month + 1, 1))
  }
  
  const goToToday = () => {
    setCurrentDate(new Date())
  }
  
  const today = new Date()
  const isToday = (day: number) => 
    day === today.getDate() && month === today.getMonth() && year === today.getFullYear()

  const [selectedDayEvents, setSelectedDayEvents] = useState<TallyEvent[]>([])
  const [selectedDay, setSelectedDay] = useState<number | null>(null)
  const [editingNotes, setEditingNotes] = useState<Record<number, string>>({})
  const [editingDailyNotes, setEditingDailyNotes] = useState<Record<string, string>>({})
  const [originalDailyNotes, setOriginalDailyNotes] = useState<Record<string, string>>({})
  const [collapsedTallies, setCollapsedTallies] = useState<Record<string, boolean>>({})
  const [editingChanges, setEditingChanges] = useState<Record<number, string>>({})
  const [pendingDeletes, setPendingDeletes] = useState<Set<number>>(new Set())
  const [selectedEntries, setSelectedEntries] = useState<Set<number>>(new Set())
  const [destinationDate, setDestinationDate] = useState('')
  const [editingDates, setEditingDates] = useState<Record<number, string>>({})

  const getDateKey = (day: number, date = currentDate) => getHistoryDateKey(date, day)
  const selectedDailyChallengeAttempt = selectedDay === null
    ? undefined
    : dailyChallengeAttempts[getDateKey(selectedDay)]

  const getDailyNoteForTally = (dateKey: string, tallyId: string) => {
    return dailyNotes.find(n => n.date === dateKey && n.tallyId === tallyId)?.note || ''
  }

  const getEventsByTallyForDay = (dayEvents: TallyEvent[]) => {
    return dayEvents.reduce((acc, event) => {
      if (!acc[event.tallyId]) {
        acc[event.tallyId] = { count: 0, tally: getTallyById(event.tallyId), events: [] }
      }
      acc[event.tallyId].count += event.change
      acc[event.tallyId].events.push(event)
      return acc
    }, {} as Record<string, { count: number; tally: Tally | undefined; events: TallyEvent[] }>)
  }

  const handleDayClick = (day: number, dayEvents: TallyEvent[], date = currentDate) => {
    const dateKey = getDateKey(day, date)
    if (dayEvents.length === 0 && !dailyChallengeAttempts[dateKey]) return
    setCurrentDate(date)
    setSelectedDay(day)
    setSelectedDayEvents(dayEvents)
    const notesMap: Record<number, string> = {}
    const changesMap: Record<number, string> = {}
    dayEvents.forEach((e, index) => {
      notesMap[index] = e.note || ''
      changesMap[index] = String(e.change)
    })
    setEditingNotes(notesMap)
    setEditingChanges(changesMap)
    setPendingDeletes(new Set())
    setSelectedEntries(new Set())
    setDestinationDate('')
    setEditingDates({})
    
    const dailyNotesMap: Record<string, string> = {}
    const tallyIds = [...new Set(dayEvents.map(e => e.tallyId))]
    tallyIds.forEach(tallyId => {
      dailyNotesMap[tallyId] = getDailyNoteForTally(dateKey, tallyId)
    })
    setEditingDailyNotes(dailyNotesMap)
    setOriginalDailyNotes(dailyNotesMap)
    setCollapsedTallies({})
  }

  const toggleTallyCollapse = (tallyId: string) => {
    setCollapsedTallies(prev => ({
      ...prev,
      [tallyId]: !prev[tallyId]
    }))
  }

  const collapseAllTallies = () => {
    const allCollapsed: Record<string, boolean> = {}
    Object.keys(getEventsByTallyForDay(selectedDayEvents)).forEach(tallyId => {
      allCollapsed[tallyId] = true
    })
    setCollapsedTallies(allCollapsed)
  }

  const expandAllTallies = () => {
    setCollapsedTallies({})
  }

  const allCollapsed = Object.keys(getEventsByTallyForDay(selectedDayEvents)).length > 0 &&
    Object.keys(getEventsByTallyForDay(selectedDayEvents)).every(tallyId => collapsedTallies[tallyId])

  const handleSaveNotes = () => {
    if (selectedDay === null) return
    const invalidChange = selectedDayEvents.some((_, index) =>
      !pendingDeletes.has(index) && !/^-?\d+$/.test(editingChanges[index] ?? '')
    )
    if (invalidChange) {
      toast.error('Entry amounts must be whole numbers.')
      return
    }
    const saved = onSaveHistoryEdits({
      sourceDate: getDateKey(selectedDay),
      entries: selectedDayEvents.map((original, index) => ({
        original,
        note: editingNotes[index] ?? '',
        change: pendingDeletes.has(index) ? original.change : Number(editingChanges[index]),
        deleted: pendingDeletes.has(index),
        destinationDate: editingDates[index],
      })),
      originalDailyNotes,
      dailyNotes: editingDailyNotes,
    })
    if (!saved) return
    setSelectedDayEvents([])
    setSelectedDay(null)
    setEditingNotes({})
    setEditingChanges({})
    setEditingDailyNotes({})
    setPendingDeletes(new Set())
    setSelectedEntries(new Set())
    setEditingDates({})
    toast.success('Changes saved')
  }

  const formatEventTime = (timestamp: number) => {
    const date = new Date(timestamp)
    return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
  }
  
  const cells: React.ReactNode[] = []
  for (let i = 0; i < startingDay; i++) {
    cells.push(<div key={`empty-${i}`} className="h-20 md:h-24" />)
  }
  
  for (let day = 1; day <= daysInMonth; day++) {
    const dayEvents = getEventsForDay(day)
    const eventsByTally = getEventsByTallyForDay(dayEvents)
    const hasEvents = dayEvents.length > 0
    const dailyChallengeAttempt = dailyChallengeAttempts[getDateKey(day)]
    const hasDetails = hasEvents || Boolean(dailyChallengeAttempt)
    
    cells.push(
      <button 
        key={day}
        onClick={() => handleDayClick(day, dayEvents)}
        disabled={!hasDetails}
        className={`h-20 md:h-24 border border-border/50 rounded-lg p-1.5 md:p-2 transition-colors text-left w-full ${
          isToday(day) ? 'bg-primary/10 border-primary/50' : 'bg-card/50'
        } ${hasDetails ? 'hover:bg-card hover:border-primary/30 cursor-pointer' : 'cursor-default'}`}
      >
        <div className={`text-xs md:text-sm font-medium mb-1 ${isToday(day) ? 'text-primary' : 'text-muted-foreground'}`}>
          {day}
        </div>
        <div className="space-y-0.5 overflow-y-auto max-h-12 md:max-h-16">
          {dailyChallengeAttempt && (
            <div className="flex items-center gap-1 rounded bg-amber-500/15 text-amber-600 dark:text-amber-400 px-1 py-0.5 text-[9px] md:text-[10px] font-semibold">
              <Trophy size={10} weight="fill" className="shrink-0" />
              <span className="truncate">Daily complete</span>
              <span className="ml-auto tabular-nums">{dailyChallengeAttempt.score}/{dailyChallengeAttempt.maxScore}</span>
            </div>
          )}
          {Object.entries(eventsByTally).map(([tallyId, { count, tally, events: tallyEvents }]) => {
            const hasDailyNote = getDailyNoteForTally(getDateKey(day), tallyId)
            return tally && (
              <div 
                key={tallyId}
                className="flex items-center gap-1 text-[10px] md:text-xs w-full px-0.5"
              >
                <div 
                  className="w-2 h-2 rounded-full shrink-0"
                  style={{ backgroundColor: tally.color }}
                />
                <span className="truncate text-foreground/80">{tally.title}</span>
                <span className="font-medium text-foreground ml-auto flex items-center gap-0.5">
                  +{count}
                  {(tallyEvents.some(e => e.note) || hasDailyNote) && <NotePencil size={10} className="text-primary" />}
                </span>
              </div>
            )
          })}
        </div>
      </button>
    )
  }
  
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 bg-background/95 backdrop-blur-sm z-50 overflow-y-auto"
    >
      <div className="max-w-4xl mx-auto p-4 md:p-8">
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-2xl md:text-3xl font-bold text-foreground">Tally History</h2>
          <Button variant="ghost" size="icon" onClick={onClose}>
            <X size={24} weight="bold" />
          </Button>
        </div>

        <div className="mb-6 space-y-2" role="search" aria-label="Tally history">
          <label htmlFor="history-search" className="text-sm font-medium">Search history</label>
          <Input
            id="history-search"
            type="search"
            placeholder="Search tile titles or notes"
            value={historyQuery}
            onChange={event => setHistoryQuery(event.target.value)}
          />
          {historyQuery.trim() && (
            <>
              <p role="status" className="text-sm text-muted-foreground">
                {searchResults.length === 0 ? 'No matches.' : `${searchResults.length} ${searchResults.length === 1 ? 'match' : 'matches'}`}
              </p>
              {searchResults.length > 0 && (
                <ul className="max-h-64 overflow-y-auto divide-y divide-border rounded-lg border border-border">
                  {searchResults.map(({ key, timestamp, title, kind, preview }) => {
                    const date = new Date(timestamp)
                    return (
                      <li key={key}>
                        <button
                          type="button"
                          className="w-full space-y-1 px-3 py-2 text-left hover:bg-accent/50 focus-visible:outline focus-visible:-outline-offset-2 focus-visible:outline-ring"
                          onClick={() => handleDayClick(date.getDate(), getEventsForDay(date.getDate(), date), date)}
                        >
                          <span className="block break-words text-sm font-medium">{title}</span>
                          <span className="block text-xs text-muted-foreground">
                            {date.toLocaleDateString([], { year: 'numeric', month: 'short', day: 'numeric' })} · {kind === 'summary' ? 'Daily Summary Note' : formatEventTime(timestamp)}
                          </span>
                          {preview && <span className="block break-words text-sm">{preview}</span>}
                        </button>
                      </li>
                    )
                  })}
                </ul>
              )}
            </>
          )}
        </div>

        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <Button variant="outline" size="icon" onClick={goToPrevMonth}>
              <CaretLeft size={20} weight="bold" />
            </Button>
            <Button variant="outline" size="icon" onClick={goToNextMonth}>
              <CaretRight size={20} weight="bold" />
            </Button>
            <Button variant="ghost" size="sm" onClick={goToToday}>
              Today
            </Button>
          </div>
          <h3 className="text-lg md:text-xl font-semibold text-foreground">
            {monthNames[month]} {year}
          </h3>
        </div>
        
        <div className="grid grid-cols-7 gap-1 md:gap-2 mb-2">
          {dayNames.map(day => (
            <div key={day} className="text-center text-xs md:text-sm font-medium text-muted-foreground py-2">
              {day}
            </div>
          ))}
        </div>
        
        <div className="grid grid-cols-7 gap-1 md:gap-2">
          {cells}
        </div>
        
        <div className="mt-6 p-4 bg-card rounded-xl border border-border">
          <h4 className="font-semibold text-foreground mb-3">Legend</h4>
          <div className="flex flex-wrap gap-3">
            {tallies.map(tally => (
              <div key={tally.id} className="flex items-center gap-2 text-sm">
                <div 
                  className="w-3 h-3 rounded-full"
                  style={{ backgroundColor: tally.color }}
                />
                <span className="text-foreground/80">{tally.title}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="mt-4 text-xs text-muted-foreground text-center">
          Click on a day to view tally and daily challenge details
        </div>
      </div>

      <Dialog open={selectedDay !== null} onOpenChange={(open) => {
        if (!open) {
          setSelectedDayEvents([])
          setSelectedDay(null)
        }
      }}>
        <DialogContent className="sm:max-w-lg max-h-[80vh] overflow-hidden flex flex-col">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <CalendarBlank size={20} className="text-primary" weight="bold" />
              {selectedDay && `${monthNames[month]} ${selectedDay}, ${year}`}
            </DialogTitle>
            <DialogDescription className="flex items-center justify-between">
              <span>
                {selectedDayEvents.length} tally {selectedDayEvents.length === 1 ? 'entry' : 'entries'}
                {selectedDailyChallengeAttempt ? ' • Daily challenge completed' : ''}
              </span>
              {Object.keys(getEventsByTallyForDay(selectedDayEvents)).length > 1 && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={allCollapsed ? expandAllTallies : collapseAllTallies}
                  className="h-7 text-xs gap-1"
                >
                  {allCollapsed ? (
                    <>
                      <CaretDown size={14} weight="bold" />
                      Expand All
                    </>
                  ) : (
                    <>
                      <CaretUp size={14} weight="bold" />
                      Collapse All
                    </>
                  )}
                </Button>
              )}
            </DialogDescription>
          </DialogHeader>
          {selectedDay !== null && (
            <>
              <div className="space-y-4 pt-2 overflow-y-auto flex-1 min-h-0">
                {selectedDayEvents.length > 0 && (
                  <div className="space-y-2 rounded-lg border border-border p-3">
                    <label htmlFor="history-destination" className="block text-sm font-medium">
                      Move selected entries to another day
                    </label>
                    <div className="flex items-center gap-2">
                      <Input id="history-destination" type="date" className="dark:[color-scheme:dark]" value={destinationDate} onChange={event => setDestinationDate(event.target.value)} />
                      <Button type="button" variant="outline" className="dark:hover:text-foreground" disabled={!destinationDate || selectedEntries.size === 0} onClick={() => {
                        setEditingDates(current => {
                          const next = { ...current }
                          selectedEntries.forEach(index => { next[index] = destinationDate })
                          return next
                        })
                        setSelectedEntries(new Set())
                      }}>
                        Move ({selectedEntries.size})
                      </Button>
                    </div>
                    <p className="text-xs text-muted-foreground">Entry times stay the same. Summary notes move with entries and are appended to existing notes.</p>
                  </div>
                )}
                {selectedDailyChallengeAttempt && (
                  <div className="flex items-center gap-3 rounded-lg border border-amber-500/30 bg-amber-500/10 p-4">
                    <div className="rounded-full bg-amber-500/20 p-2 text-amber-600 dark:text-amber-400">
                      <Trophy size={24} weight="fill" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="font-semibold text-foreground">Daily Animal Dash</div>
                      <div className="text-xs text-muted-foreground">
                        First attempt completed at {formatEventTime(selectedDailyChallengeAttempt.completedAt)}
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-xl font-bold tabular-nums text-amber-600 dark:text-amber-400">
                        {selectedDailyChallengeAttempt.score}/{selectedDailyChallengeAttempt.maxScore}
                      </div>
                      <div className="text-xs text-muted-foreground tabular-nums">
                        {Math.round((selectedDailyChallengeAttempt.score / selectedDailyChallengeAttempt.maxScore) * 100)}%
                      </div>
                    </div>
                  </div>
                )}
                {Object.entries(getEventsByTallyForDay(selectedDayEvents)).map(([tallyId, { tally, events: tallyEvents }]) => {
                  const indices = tallyEvents.map(event => selectedDayEvents.indexOf(event))
                  const selectableIndices = indices.filter(index => !pendingDeletes.has(index))
                  const activeEvents = tallyEvents.filter(event => !pendingDeletes.has(selectedDayEvents.indexOf(event)))
                  const editedCount = activeEvents.reduce((sum, e) => {
                    const value = editingChanges[selectedDayEvents.indexOf(e)]
                    const editedChange = /^-?\d+$/.test(value ?? '') ? Number(value) : e.change
                    return sum + editedChange
                  }, 0)
                  
                  return tally && (
                    <div key={tallyId} className="space-y-3">
                      <label className="flex items-center gap-2 px-2 text-xs text-muted-foreground">
                        <input type="checkbox" checked={selectableIndices.length > 0 && selectableIndices.every(index => selectedEntries.has(index))} disabled={selectableIndices.length === 0} onChange={event => {
                          const checked = event.target.checked
                          setSelectedEntries(current => {
                            const next = new Set(current)
                            selectableIndices.forEach(index => checked ? next.add(index) : next.delete(index))
                            return next
                          })
                        }} />
                        Select all {tally.title} entries
                      </label>
                      <button
                        onClick={() => toggleTallyCollapse(tallyId)}
                        className="flex items-center gap-3 p-3 bg-secondary/50 rounded-lg w-full text-left hover:bg-secondary/70 transition-colors"
                      >
                        <div 
                          className="w-4 h-4 rounded-full shrink-0"
                          style={{ backgroundColor: tally.color }}
                        />
                        <div className="flex-1 min-w-0">
                          <div className="font-medium text-foreground truncate">
                            {tally.title}
                          </div>
                          <div className="text-xs text-muted-foreground">
                            {activeEvents.length} {activeEvents.length === 1 ? 'entry' : 'entries'}
                            {pendingDeletes.size > 0 && indices.some(index => pendingDeletes.has(index)) && (
                              <span className="text-destructive ml-1">
                                ({indices.filter(index => pendingDeletes.has(index)).length} to delete)
                              </span>
                            )}
                          </div>
                        </div>
                        <div className="text-lg font-bold text-primary">
                          {editedCount > 0 ? '+' : ''}{editedCount}
                        </div>
                        <div className="text-muted-foreground">
                          {collapsedTallies[tallyId] ? (
                            <CaretDown size={18} weight="bold" />
                          ) : (
                            <CaretUp size={18} weight="bold" />
                          )}
                        </div>
                      </button>
                      
                      <AnimatePresence>
                        {!collapsedTallies[tallyId] && (
                          <motion.div
                            initial={{ height: 0, opacity: 0 }}
                            animate={{ height: 'auto', opacity: 1 }}
                            exit={{ height: 0, opacity: 0 }}
                            transition={{ duration: 0.2 }}
                            className="overflow-hidden"
                          >
                            <div className="space-y-3 pl-2">
                              <div className="p-3 bg-primary/10 rounded-lg border border-primary/20">
                                <label 
                                  htmlFor={`daily-note-${tallyId}`}
                                  className="text-xs font-medium text-primary mb-2 block"
                                >
                                  Daily Summary Note
                                </label>
                                <Textarea
                                  id={`daily-note-${tallyId}`}
                                  placeholder={`Overall note for ${tally.title} on this day...`}
                                  value={editingDailyNotes[tallyId] || ''}
                                  onChange={(e) => setEditingDailyNotes(prev => ({
                                    ...prev,
                                    [tallyId]: e.target.value
                                  }))}
                                  className="min-h-[60px] resize-none text-sm bg-background"
                                />
                              </div>
                              
                              <div className="text-xs text-muted-foreground font-medium px-1">
                                Individual Entries
                              </div>
                              
                              {tallyEvents.map((event, index) => {
                                const entryIndex = selectedDayEvents.indexOf(event)
                                const isMarkedForDelete = pendingDeletes.has(entryIndex)
                                return (
                                  <div 
                                    key={entryIndex}
                                    className={`space-y-2 p-3 rounded-lg border transition-all ${
                                      isMarkedForDelete 
                                        ? 'bg-destructive/10 border-destructive/30 opacity-60' 
                                        : 'bg-card/50 border-border/50'
                                    }`}
                                  >
                                    <div className="flex items-center justify-between text-sm gap-2">
                                      <span className="text-muted-foreground">
                                        {formatEventTime(event.timestamp)}
                                      </span>
                                      <div className="flex items-center gap-2">
                                        {!isMarkedForDelete && (
                                          <label className="flex items-center gap-1 text-xs text-muted-foreground">
                                            <input type="checkbox" aria-label={`Select ${tally.title} entry ${index + 1} to move`} checked={selectedEntries.has(entryIndex)} onChange={e => {
                                              const checked = e.target.checked
                                              setSelectedEntries(current => {
                                                const next = new Set(current)
                                                if (checked) next.add(entryIndex)
                                                else next.delete(entryIndex)
                                                return next
                                              })
                                            }} />
                                            Select
                                          </label>
                                        )}
                                        {isMarkedForDelete ? (
                                          <Button
                                            variant="ghost"
                                            size="sm"
                                            onClick={() => setPendingDeletes(prev => {
                                              const next = new Set(prev)
                                              next.delete(entryIndex)
                                              return next
                                            })}
                                            className="h-7 text-xs text-primary"
                                          >
                                            Undo
                                          </Button>
                                        ) : (
                                          <>
                                            <div className="flex items-center gap-1">
                                              <Input
                                                type="number"
                                                value={editingChanges[entryIndex] ?? ''}
                                                onChange={(e) => setEditingChanges(prev => ({
                                                  ...prev,
                                                  [entryIndex]: e.target.value
                                                }))}
                                                className="w-16 h-7 text-sm text-center font-medium [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                                              />
                                            </div>
                                            <Button
                                              variant="ghost"
                                              size="icon"
                                              onClick={() => {
                                                setPendingDeletes(prev => new Set([...prev, entryIndex]))
                                                setSelectedEntries(prev => {
                                                  const next = new Set(prev)
                                                  next.delete(entryIndex)
                                                  return next
                                                })
                                              }}
                                              className="h-7 w-7 text-destructive hover:text-destructive hover:bg-destructive/10"
                                              aria-label={`Delete ${tally.title} entry ${index + 1}`}
                                            >
                                              <Trash size={14} weight="bold" />
                                            </Button>
                                          </>
                                        )}
                                      </div>
                                    </div>
                                    {!isMarkedForDelete && editingDates[entryIndex] && editingDates[entryIndex] !== getDateKey(selectedDay) && (
                                      <div className="flex items-center justify-between gap-2 text-xs text-primary">
                                        <span>Moving to {editingDates[entryIndex]} when saved</span>
                                        <button type="button" className="underline" onClick={() => setEditingDates(current => {
                                          const next = { ...current }
                                          delete next[entryIndex]
                                          return next
                                        })}>Undo move</button>
                                      </div>
                                    )}
                                    {!isMarkedForDelete && (
                                      <Textarea
                                        id={`event-note-${tallyId}-${index}`}
                                        placeholder="Add a note for this entry..."
                                        value={editingNotes[entryIndex] ?? ''}
                                        onChange={(e) => setEditingNotes(prev => ({
                                          ...prev,
                                          [entryIndex]: e.target.value
                                        }))}
                                        className="min-h-[60px] resize-none text-sm"
                                      />
                                    )}
                                  </div>
                                )
                              })}
                            </div>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>
                  )
                })}
              </div>
              
              <div className="flex justify-end gap-2 pt-4 border-t border-border/50 shrink-0">
                {selectedDayEvents.length > 0 ? (
                  <>
                    <Button
                      variant="outline"
                      className="dark:hover:text-foreground"
                      onClick={() => {
                        setSelectedDayEvents([])
                        setSelectedDay(null)
                      }}
                    >
                      Cancel
                    </Button>
                    <Button onClick={handleSaveNotes}>
                      Save Changes
                    </Button>
                  </>
                ) : (
                  <Button onClick={() => setSelectedDay(null)}>
                    Close
                  </Button>
                )}
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </motion.div>
  )
}

function GoalCelebration({ 
  tally, 
  goal, 
  onClose 
}: { 
  tally: Tally
  goal: number
  onClose: () => void 
}) {
  const [legPhase, setLegPhase] = useState(0)
  const [showContent, setShowContent] = useState(false)
  const animalType = tally.animalType ?? 0
  const isLargeAnimal = animalType === 8 || animalType === 9 || animalType === 10 || animalType === 13 || animalType === 14 || animalType === 15 || animalType === 16 || animalType === 18 || animalType === 20

  useEffect(() => {
    const timer = setTimeout(() => setShowContent(true), 300)
    return () => clearTimeout(timer)
  }, [])

  useEffect(() => {
    if (animalType === NO_ANIMAL) return
    let animationId: number
    const animate = () => {
      setLegPhase(prev => prev + 0.08)
      animationId = requestAnimationFrame(animate)
    }
    animationId = requestAnimationFrame(animate)
    return () => cancelAnimationFrame(animationId)
  }, [animalType])

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 bg-background/95 backdrop-blur-sm z-50 flex items-center justify-center p-4"
      onClick={onClose}
    >
      <motion.div
        initial={{ scale: 0.5, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        exit={{ scale: 0.8, opacity: 0 }}
        transition={{ type: 'spring', stiffness: 300, damping: 25, delay: 0.1 }}
        className="max-w-md w-full text-center space-y-6"
        onClick={(e) => e.stopPropagation()}
      >
        <motion.div
          initial={{ y: 50, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ delay: 0.3 }}
          className="relative"
        >
          <div 
            className={`mx-auto rounded-3xl flex items-center justify-center ${isLargeAnimal ? 'w-40 h-40 md:w-48 md:h-48' : 'w-32 h-32 md:w-40 md:h-40'}`}
            style={{ backgroundColor: tally.color }}
          >
            <motion.div
              animate={{ 
                y: [0, -8, 0],
              }}
              transition={{ 
                duration: 0.5, 
                repeat: Infinity,
                ease: "easeInOut"
              }}
              className={`${isLargeAnimal ? 'w-32 h-32 md:w-40 md:h-40' : 'w-24 h-24 md:w-32 md:h-32'}`}
            >
              {animalType !== NO_ANIMAL && <RunningAnimal variant={animalType} legPhase={legPhase} />}
            </motion.div>
          </div>
          
          <motion.div
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            transition={{ delay: 0.5, type: 'spring', stiffness: 400 }}
            className="absolute -top-4 -right-4 w-16 h-16 rounded-full bg-amber-400 flex items-center justify-center shadow-lg"
          >
            <Trophy size={32} weight="fill" className="text-amber-800" />
          </motion.div>
        </motion.div>

        {showContent && (
          <motion.div
            initial={{ y: 20, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ delay: 0.2 }}
            className="space-y-3"
          >
            <motion.h2
              initial={{ scale: 0.8 }}
              animate={{ scale: [0.8, 1.1, 1] }}
              transition={{ delay: 0.3, duration: 0.5 }}
              className="text-3xl md:text-4xl font-bold text-foreground"
            >
              🎉 Congrats! 🎉
            </motion.h2>
            <p className="text-xl md:text-2xl text-foreground/90">
              You hit <span className="font-bold text-primary">{goal} {tally.title}</span>!
            </p>
            <p className="text-lg text-muted-foreground">
              What a pro! Keep up the great work!
            </p>
          </motion.div>
        )}

        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.8 }}
        >
          <Button 
            onClick={onClose}
            size="lg"
            className="mt-4"
          >
            Awesome!
          </Button>
        </motion.div>
      </motion.div>
    </motion.div>
  )
}

type ThemeMode = 'light' | 'dark'

interface Snapshot {
  id: string
  name: string
  createdAt: number
  data: {
    tallies: Tally[]
    purchasedAnimals: number[]
    tallyEvents: TallyEvent[]
    dailyTallyNotes: DailyTallyNote[]
  }
}

interface AppData {
  tallies: Tally[]
  purchasedAnimals: number[]
  tallyEvents: TallyEvent[]
  dailyTallyNotes: DailyTallyNote[]
}

function SnapshotsDialog({
  open,
  onOpenChange,
  currentData,
  onRestoreSnapshot,
  userId,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  currentData: AppData
  onRestoreSnapshot: (data: AppData) => void
  userId: string
}) {
  const [snapshots, setSnapshots] = useStorage<Snapshot[]>(`snapshots-${userId}`, [], true)
  const currentSnapshots = snapshots ?? []
  
  const [newSnapshotName, setNewSnapshotName] = useState('')
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const saveSnapshot = () => {
    const name = newSnapshotName.trim() || `Snapshot ${currentSnapshots.length + 1}`
    const snapshot: Snapshot = {
      id: Date.now().toString(),
      name,
      createdAt: Date.now(),
      data: currentData,
    }
    setSnapshots((prev) => [...(prev ?? []), snapshot])
    setNewSnapshotName('')
    toast.success(`Snapshot "${name}" saved`)
  }

  const deleteSnapshot = (id: string) => {
    setSnapshots((prev) => (prev ?? []).filter((s) => s.id !== id))
    setConfirmDeleteId(null)
    toast.success('Snapshot deleted')
  }

  const restoreSnapshot = (snapshot: Snapshot) => {
    onRestoreSnapshot(snapshot.data)
    onOpenChange(false)
    toast.success(`Restored "${snapshot.name}"`)
  }

  const exportSnapshot = (snapshot: Snapshot) => {
    const dataStr = JSON.stringify(snapshot, null, 2)
    const blob = new Blob([dataStr], { type: 'application/json' })
    const filename = `${snapshot.name.replace(/[^a-z0-9]/gi, '_')}_${new Date(snapshot.createdAt).toISOString().split('T')[0]}.json`
    
    if (typeof navigator !== 'undefined' && navigator.share && /mobile/i.test(navigator.userAgent)) {
      const file = new File([blob], filename, { type: 'application/json' })
      navigator.share({ files: [file], title: snapshot.name }).catch(() => {
        fallbackDownload(blob, filename)
      })
    } else {
      fallbackDownload(blob, filename)
    }
    toast.success(`Exported "${snapshot.name}"`)
  }

  const fallbackDownload = (blob: Blob, filename: string) => {
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = filename
    link.target = '_blank'
    link.rel = 'noopener noreferrer'
    link.style.display = 'none'
    document.body.appendChild(link)
    
    setTimeout(() => {
      link.click()
      setTimeout(() => {
        document.body.removeChild(link)
        URL.revokeObjectURL(url)
      }, 100)
    }, 0)
  }

  const exportCurrentState = () => {
    const snapshot: Snapshot = {
      id: Date.now().toString(),
      name: 'Current State',
      createdAt: Date.now(),
      data: currentData,
    }
    exportSnapshot(snapshot)
  }

  const handleImport = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    if (!file) return

    const reader = new FileReader()
    reader.onload = (e) => {
      try {
        const content = e.target?.result as string
        const imported = JSON.parse(content)
        
        if (imported.data && imported.data.tallies) {
          const snapshot: Snapshot = {
            id: Date.now().toString(),
            name: imported.name || `Imported ${new Date().toLocaleDateString()}`,
            createdAt: Date.now(),
            data: {
              tallies: imported.data.tallies || [],
              purchasedAnimals: imported.data.purchasedAnimals || [],
              tallyEvents: imported.data.tallyEvents || [],
              dailyTallyNotes: imported.data.dailyTallyNotes || [],
            },
          }
          setSnapshots((prev) => [...(prev ?? []), snapshot])
          toast.success(`Imported "${snapshot.name}"`)
        } else if (imported.tallies) {
          const snapshot: Snapshot = {
            id: Date.now().toString(),
            name: `Imported ${new Date().toLocaleDateString()}`,
            createdAt: Date.now(),
            data: {
              tallies: imported.tallies || [],
              purchasedAnimals: imported.purchasedAnimals || [],
              tallyEvents: imported.tallyEvents || [],
              dailyTallyNotes: imported.dailyTallyNotes || [],
            },
          }
          setSnapshots((prev) => [...(prev ?? []), snapshot])
          toast.success(`Imported "${snapshot.name}"`)
        } else {
          toast.error('Invalid snapshot file format')
        }
      } catch {
        toast.error('Failed to parse snapshot file')
      }
    }
    reader.readAsText(file)
    if (fileInputRef.current) {
      fileInputRef.current.value = ''
    }
  }

  const formatDate = (timestamp: number) => {
    return new Date(timestamp).toLocaleString(undefined, {
      dateStyle: 'medium',
      timeStyle: 'short',
    })
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg max-h-[85vh] flex flex-col">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Camera size={20} className="text-primary" weight="bold" />
            Snapshots
          </DialogTitle>
          <DialogDescription>
            Save, export, and restore your tally data.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 pt-2">
          <div className="flex gap-2">
            <Input
              placeholder="Snapshot name (optional)"
              value={newSnapshotName}
              onChange={(e) => setNewSnapshotName(e.target.value)}
              className="flex-1"
            />
            <Button onClick={saveSnapshot} className="gap-1.5">
              <FloppyDisk size={16} weight="bold" />
              Save
            </Button>
          </div>

          <div className="flex gap-2">
            <Button
              variant="outline"
              onClick={exportCurrentState}
              className="flex-1 gap-1.5"
            >
              <DownloadSimple size={16} weight="bold" />
              Export Current
            </Button>
            <Button
              variant="outline"
              onClick={() => fileInputRef.current?.click()}
              className="flex-1 gap-1.5"
            >
              <UploadSimple size={16} weight="bold" />
              Import
            </Button>
            <input
              ref={fileInputRef}
              type="file"
              accept=".json"
              onChange={handleImport}
              className="hidden"
            />
          </div>
        </div>

        <div className="flex-1 min-h-0 mt-4">
          <div className="text-sm font-medium text-muted-foreground mb-2">
            Saved Snapshots ({currentSnapshots.length})
          </div>
          {currentSnapshots.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground text-sm">
              No snapshots saved yet
            </div>
          ) : (
            <ScrollArea className="h-[280px] pr-3">
              <div className="space-y-2">
                {currentSnapshots
                  .slice()
                  .sort((a, b) => b.createdAt - a.createdAt)
                  .map((snapshot) => (
                    <div
                      key={snapshot.id}
                      className="p-3 rounded-lg border border-border bg-card/50 space-y-2"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0 flex-1">
                          <div className="font-medium text-foreground truncate">
                            {snapshot.name}
                          </div>
                          <div className="text-xs text-muted-foreground">
                            {formatDate(snapshot.createdAt)}
                          </div>
                          <div className="text-xs text-muted-foreground mt-1">
                            {snapshot.data.tallies.length} tallies • {snapshot.data.tallyEvents.length} events
                          </div>
                        </div>
                      </div>
                      <div className="flex gap-2 flex-wrap">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => restoreSnapshot(snapshot)}
                          className="h-7 text-xs gap-1"
                        >
                          <UploadSimple size={12} weight="bold" />
                          Restore
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => exportSnapshot(snapshot)}
                          className="h-7 text-xs gap-1"
                        >
                          <DownloadSimple size={12} weight="bold" />
                          Export
                        </Button>
                        {confirmDeleteId === snapshot.id ? (
                          <>
                            <Button
                              size="sm"
                              variant="destructive"
                              onClick={() => deleteSnapshot(snapshot.id)}
                              className="h-7 text-xs"
                            >
                              Confirm
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => setConfirmDeleteId(null)}
                              className="h-7 text-xs"
                            >
                              Cancel
                            </Button>
                          </>
                        ) : (
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => setConfirmDeleteId(snapshot.id)}
                            className="h-7 text-xs text-destructive hover:text-destructive"
                          >
                            <Trash size={12} weight="bold" />
                          </Button>
                        )}
                      </div>
                    </div>
                  ))}
              </div>
            </ScrollArea>
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}

function useTheme() {
  const [theme, setTheme, isLoaded] = useStorage<ThemeMode>('theme-mode', 'dark', true)
  
  useEffect(() => {
    if (!isLoaded) return
    const root = document.documentElement
    if (theme === 'dark') {
      root.classList.add('dark')
      root.classList.remove('light')
    } else {
      root.classList.add('light')
      root.classList.remove('dark')
    }
  }, [theme, isLoaded])
  
  return { theme: theme ?? 'dark', setTheme, isLoaded }
}

function SettingsMenu({ 
  theme, 
  setTheme,
  onOpenSnapshots,
}: { 
  theme: ThemeMode
  setTheme: (theme: ThemeMode) => void
  onOpenSnapshots: () => void
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" className="absolute top-4 right-4 z-10">
          <GearSix size={24} weight="bold" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-48">
        <DropdownMenuLabel>Settings</DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem 
          onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
          className="flex items-center justify-between cursor-pointer"
        >
          <span className="flex items-center gap-2">
            {theme === 'dark' ? <Moon size={18} weight="bold" /> : <Sun size={18} weight="bold" />}
            Theme
          </span>
          <span className="text-xs text-muted-foreground capitalize">{theme}</span>
        </DropdownMenuItem>
        <DropdownMenuItem 
          onClick={onOpenSnapshots}
          className="flex items-center gap-2 cursor-pointer"
        >
          <Camera size={18} weight="bold" />
          Snapshots
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

function TallyApp({ deviceId, account, openAccount, theme, setTheme }: { deviceId: string; account: { id: string; email?: string } | null; openAccount: () => void; theme: ThemeMode; setTheme: (theme: ThemeMode) => void }) {
  const [guestTallies, setGuestTallies, talliesLoaded] = useStorage<Tally[]>(`tallies-${deviceId}`, [], !account)
  const [purchasedAnimals, setPurchasedAnimals, purchasedAnimalsLoaded] = useStorage<number[]>(`purchased-animals-${deviceId}`, [], true)
  const [guestEvents, setGuestEvents, tallyEventsLoaded] = useStorage<TallyEvent[]>(`tally-events-${deviceId}`, [], !account)
  const [guestNotes, setGuestNotes, dailyTallyNotesLoaded] = useStorage<DailyTallyNote[]>(`daily-tally-notes-${deviceId}`, [], !account)
  const [guestGarden, setGuestGarden, guestGardenLoaded] = useStorage<GardenState | null>(`garden-${deviceId}`, null, !account)
  const [guestGame, setGuestGame, guestGameLoaded] = useStorage<GameEvent[]>(`garden-game-${deviceId}`, [], !account)
  const accountSync = useAccountSync(account?.id ?? null, deviceId)
  const game = account ? accountSync.data?.gardenGame : guestGame
  const progress = useMemo(() => gardenProgress(game ?? []), [game])
  const recordEvent = (event: GameEvent) => {
    const update = (previous: GameEvent[] = []) => mergeGameEvents(previous, [event])
    if (account) accountSync.setGardenGame(update)
    else setGuestGame(update)
  }
  const garden = account ? accountSync.data?.garden : guestGarden ?? undefined
  const tallies = account ? accountSync.data?.tallies : guestTallies
  const setTallies = account ? accountSync.setTallies : setGuestTallies
  const tallyEvents = account ? accountSync.data?.tallyEvents : guestEvents
  const setTallyEvents = account ? accountSync.setTallyEvents : setGuestEvents
  const dailyTallyNotes = account ? accountSync.data?.dailyTallyNotes : guestNotes
  const setDailyTallyNotes = account ? accountSync.setDailyTallyNotes : setGuestNotes
  const [dailyChallengeAttempts, setDailyChallengeAttempts, dailyChallengeAttemptsLoaded] = useStorage<DailyChallengeAttempts>(DAILY_CHALLENGE_ATTEMPTS_KEY, {}, true)
  const storageLoaded = (account ? !!accountSync.data : talliesLoaded && tallyEventsLoaded && dailyTallyNotesLoaded && guestGameLoaded) && purchasedAnimalsLoaded && dailyChallengeAttemptsLoaded
  
  const [newTitle, setNewTitle] = useState('')
  const [dialogOpen, setDialogOpen] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editingTitle, setEditingTitle] = useState('')
  const [isEditingName, setIsEditingName] = useState(false)
  const [activeTallyAnimations, setActiveTallyAnimations] = useState<Record<string, ActiveTallyAnimation>>({})
  const animationQueuesRef = useRef<Record<string, number[]>>({})
  const animationTimersRef = useRef<Record<string, number>>({})
  const animationRunIdsRef = useRef<Record<string, number>>({})
  const activeAnimationIdsRef = useRef(new Set<string>())
  const longPressTimerRef = useRef<number | null>(null)
  const isLongPressRef = useRef(false)
  const [isLoaded, setIsLoaded] = useState(false)
  const gridRef = useRef<HTMLDivElement>(null)
  const [forcePeekAll, setForcePeekAll] = useState(false)
  const [forceFeedingAll, setForceFeedingAll] = useState(false)
  const [showCalendar, setShowCalendar] = useState(false)
  const [showGraph, setShowGraph] = useState(false)
  const [showGarden, setShowGarden] = useState(() => new URLSearchParams(window.location.search).get('view') === 'garden')
  const gardenButtonRef = useRef<HTMLButtonElement>(null)
  const wasInGarden = useRef(false)
  const [goalDay, setGoalDay] = useState(() => getHistoryDateKey(new Date()))
  const [customAmountDialogOpen, setCustomAmountDialogOpen] = useState(false)
  const [customAmountTallyId, setCustomAmountTallyId] = useState<string | null>(null)
  const [customAmount, setCustomAmount] = useState('1')
  const [customNote, setCustomNote] = useState('')
  const [goalCelebration, setGoalCelebration] = useState<{ tally: Tally; goal: number } | null>(null)
  const [colorPickerOpen, setColorPickerOpen] = useState(false)
  const [colorPickerTallyId, setColorPickerTallyId] = useState<string | null>(null)
  const [snapshotsDialogOpen, setSnapshotsDialogOpen] = useState(false)
  const isMobile = useIsMobile()
  
  const currentTallies = tallies ?? []
  const currentPurchased = purchasedAnimals ?? []
  const currentEvents = tallyEvents ?? []
  const currentDailyNotes = dailyTallyNotes ?? []
  const currentDailyChallengeAttempts = dailyChallengeAttempts ?? {}
  const [showNewButton, setShowNewButton] = useState(false)
  const goalTotals = useMemo(() => getGoalTotals(currentTallies, currentEvents, Date.now()), [currentTallies, currentEvents, goalDay])
  const hasAnimals = currentTallies.some(tally => tally.animalType !== NO_ANIMAL)

  useEffect(() => {
    const refresh = () => setGoalDay(getHistoryDateKey(new Date()))
    const timer = window.setInterval(refresh, 30_000)
    window.addEventListener('focus', refresh)
    return () => {
      window.clearInterval(timer)
      window.removeEventListener('focus', refresh)
    }
  }, [])
  
  const totalTallies = useMemo(() => 
    currentTallies.reduce((sum, t) => sum + t.count, 0),
    [currentTallies]
  )
  
  const nextUnlock = useMemo(() => 
    UNLOCKABLE_ANIMALS.find(a => a.unlockAt > totalTallies),
    [totalTallies]
  )

  useEffect(() => {
    const updateView = () => setShowGarden(new URLSearchParams(window.location.search).get('view') === 'garden')
    window.addEventListener('popstate', updateView)
    return () => window.removeEventListener('popstate', updateView)
  }, [])

  useEffect(() => {
    if (!showGarden && wasInGarden.current) gardenButtonRef.current?.focus({ preventScroll: true })
    wasInGarden.current = showGarden
  }, [showGarden])

  useEffect(() => {
    if (tallies !== undefined && storageLoaded) {
      setIsLoaded(true)
      const timer = setTimeout(() => {
        setShowNewButton(true)
      }, 200)
      return () => clearTimeout(timer)
    }
  }, [tallies, storageLoaded])

  useEffect(() => {
    return () => {
      if (longPressTimerRef.current) {
        clearTimeout(longPressTimerRef.current)
      }
      Object.values(animationTimersRef.current).forEach((timer) => clearTimeout(timer))
    }
  }, [])

  useEffect(() => {
    if (!editingId) return

    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as Node
      if (gridRef.current && !gridRef.current.contains(target)) {
        const radixPortal = (target as Element).closest?.('[data-slot="dialog-content"], [data-slot="dialog-overlay"]')
        if (radixPortal) return
        closeEditMode()
      }
    }

    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [editingId])

  if (!isLoaded) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-center space-y-4">
          <div className="w-12 h-12 mx-auto rounded-full bg-primary/10 animate-pulse" />
          <p className="text-muted-foreground">Loading your tallies...</p>
          {accountSync.error && (
            <div className="max-w-sm space-y-3">
              <p role="alert" className="text-destructive">{accountSync.error}</p>
              <Button onClick={() => window.location.reload()}>Retry</Button>
              <Button variant="outline" onClick={() => { void supabase?.auth.signOut() }}>Sign out</Button>
            </div>
          )}
        </div>
      </div>
    )
  }

  const startLongPress = (id: string) => {
    isLongPressRef.current = false
    longPressTimerRef.current = window.setTimeout(() => {
      isLongPressRef.current = true
      const tally = currentTallies.find(t => t.id === id)
      if (tally) {
        setEditingTitle(tally.title)
      }
      setEditingId(id)
    }, 500)
  }

  const cancelLongPress = () => {
    if (longPressTimerRef.current) {
      clearTimeout(longPressTimerRef.current)
      longPressTimerRef.current = null
    }
  }

  const handleClick = (id: string) => {
    if (!isLongPressRef.current) {
      incrementTally(id)
    }
    isLongPressRef.current = false
  }

  const addTally = () => {
    if (!newTitle.trim()) return
    const color = COLORS[currentTallies.length % COLORS.length]
    const animalType = Math.floor(Math.random() * 4)
    setTallies((current) => [
      ...(current ?? []),
      { id: typeof crypto.randomUUID === 'function' ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`, title: newTitle.trim(), count: 0, color, animalType }
    ])
    setNewTitle('')
    setDialogOpen(false)
  }

  const startNextTallyAnimation = (id: string) => {
    const queue = animationQueuesRef.current[id]
    const nextCount = queue?.shift()

    if (nextCount === undefined) {
      activeAnimationIdsRef.current.delete(id)
      delete animationQueuesRef.current[id]
      delete animationTimersRef.current[id]
      setActiveTallyAnimations((current) => {
        const remaining = { ...current }
        delete remaining[id]
        return remaining
      })
      return
    }

    activeAnimationIdsRef.current.add(id)
    const runId = (animationRunIdsRef.current[id] ?? 0) + 1
    animationRunIdsRef.current[id] = runId
    setActiveTallyAnimations((current) => ({
      ...current,
      [id]: { count: nextCount, runId },
    }))

    animationTimersRef.current[id] = window.setTimeout(
      () => startNextTallyAnimation(id),
      getTallyAnimationDuration(nextCount)
    )
  }

  const queueTallyAnimation = (id: string, count: number) => {
    const queue = animationQueuesRef.current[id] ?? []
    queue.push(count)
    animationQueuesRef.current[id] = queue

    if (!activeAnimationIdsRef.current.has(id)) {
      startNextTallyAnimation(id)
    }
  }

  const clearTallyAnimation = (id: string) => {
    const timer = animationTimersRef.current[id]
    if (timer !== undefined) clearTimeout(timer)
    delete animationTimersRef.current[id]
    delete animationQueuesRef.current[id]
    delete animationRunIdsRef.current[id]
    activeAnimationIdsRef.current.delete(id)
    setActiveTallyAnimations((current) => {
      const remaining = { ...current }
      delete remaining[id]
      return remaining
    })
  }

  const incrementTally = (id: string) => {
    const currentTally = currentTallies.find(t => t.id === id)
    const newCount = currentTally ? currentTally.count + 1 : 1
    const timestamp = Date.now()
    
    setTallies((current) =>
      (current ?? []).map((t) => (t.id === id ? { ...t, count: t.count + 1 } : t))
    )
    
    setTallyEvents((current) => [
      ...(current ?? []),
      { tallyId: id, timestamp, change: 1 }
    ])
    
    if (currentTally) celebrateGoalCrossing(currentTally, 1, timestamp)
    
    if (currentTally?.animalType !== NO_ANIMAL) queueTallyAnimation(id, newCount)
  }

  const decrementTally = (id: string) => {
    const currentTally = currentTallies.find(t => t.id === id)
    if (currentTally && currentTally.count > 0) {
      setTallies((current) =>
        (current ?? []).map((t) => (t.id === id ? { ...t, count: Math.max(0, t.count - 1) } : t))
      )
      setTallyEvents((current) => [
        ...(current ?? []),
        { tallyId: id, timestamp: Date.now(), change: -1 }
      ])
    }
  }

  const updateTallyTitle = (id: string, newTitleValue: string) => {
    if (!newTitleValue.trim()) return
    setTallies((current) =>
      (current ?? []).map((t) => (t.id === id ? { ...t, title: newTitleValue.trim() } : t))
    )
    setIsEditingName(false)
  }

  const updateTallyColor = (id: string, color: string) => {
    setTallies((current) =>
      (current ?? []).map((t) => (t.id === id ? { ...t, color } : t))
    )
  }

  const updateTallyAnimal = (id: string, animalType: number) => {
    if (animalType === NO_ANIMAL) clearTallyAnimation(id)
    setTallies((current) =>
      (current ?? []).map((t) => (t.id === id ? { ...t, animalType } : t))
    )
  }

  const updateTallyGoal = (id: string, fields: Pick<Tally, 'goal' | 'goalPeriod' | 'goalDirection'>) => {
    setTallies((current) =>
      (current ?? []).map((t) => (t.id === id ? { ...t, ...fields } : t))
    )
  }

  const celebrateGoalCrossing = (tally: Tally, change: number, timestamp: number) => {
    const goal = getGoal(tally)
    if (!goal || goal.direction !== 'at-least') return
    const before = getGoalTotals([tally], currentEvents, timestamp).get(tally.id) ?? 0
    if (before < goal.amount && before + change >= goal.amount) {
      setTimeout(() => setGoalCelebration({ tally, goal: goal.amount }), 300)
    }
  }

  const handleAnimalSelect = (tallyId: string, animalId: number) => {
    const animal = ANIMAL_OPTIONS.find(a => a.id === animalId)
    if (!animal) return
    
    if (animal.unlockAt > 0 && animal.unlockAt > totalTallies) {
      toast.error(`${animal.name} is locked`, {
        description: `Reach ${animal.unlockAt} total tallies to unlock.`,
      })
      return
    }
    
    updateTallyAnimal(tallyId, animalId)
  }

  const deleteTally = (id: string) => {
    clearTallyAnimation(id)
    setTallies((current) => (current ?? []).filter((t) => t.id !== id))
    setEditingId(null)
    setIsEditingName(false)
  }

  const openCustomAmountDialog = (tallyId: string) => {
    setCustomAmountTallyId(tallyId)
    setCustomAmount('1')
    setCustomNote('')
    setCustomAmountDialogOpen(true)
  }

  const handleAddCustomAmount = () => {
    if (!customAmountTallyId) return
    const amount = Math.max(1, parseInt(customAmount) || 1)
    
    const currentTally = currentTallies.find(t => t.id === customAmountTallyId)
    const newCount = currentTally ? currentTally.count + amount : amount
    const timestamp = Date.now()
    
    setTallies((current) =>
      (current ?? []).map((t) => (t.id === customAmountTallyId ? { ...t, count: t.count + amount } : t))
    )
    
    setTallyEvents((current) => [
      ...(current ?? []),
      { tallyId: customAmountTallyId, timestamp, change: amount, note: customNote.trim() || undefined }
    ])
    
    if (currentTally) celebrateGoalCrossing(currentTally, amount, timestamp)
    
    if (currentTally?.animalType !== NO_ANIMAL) queueTallyAnimation(customAmountTallyId, newCount)
    
    setCustomAmountDialogOpen(false)
    setCustomAmountTallyId(null)
    setEditingId(null)
    toast.success(`Added ${amount} to tally${customNote.trim() ? ' with note' : ''}`)
  }

  const handleCallAnimals = () => {
    if (currentTallies.length === 0) return
    setForceFeedingAll(false)
    setForcePeekAll(true)
    setTimeout(() => {
      setForcePeekAll(false)
    }, 2500)
  }

  const handleFeedAnimals = () => {
    if (currentTallies.length === 0) return
    setForcePeekAll(false)
    setForceFeedingAll(true)
    setTimeout(() => {
      setForceFeedingAll(false)
    }, 4000)
  }

  const closeEditMode = () => {
    setEditingId(null)
    setIsEditingName(false)
    setEditingTitle('')
  }

  const saveHistoryEdits = (edits: HistoryEdits) => {
    try {
      const updated = applyHistoryEdits(currentTallies, currentEvents, currentDailyNotes, edits)
      setTallies(updated.tallies)
      setTallyEvents(updated.events)
      setDailyTallyNotes(updated.dailyNotes)
      return true
    } catch (error) {
      toast.error('Could not save history changes', {
        description: error instanceof Error ? error.message : String(error),
      })
      return false
    }
  }

  const handleRestoreSnapshot = (data: AppData) => {
    setTallies(data.tallies)
    setPurchasedAnimals(data.purchasedAnimals)
    setTallyEvents(data.tallyEvents)
    setDailyTallyNotes(data.dailyTallyNotes)
  }

  if (window.location.pathname.replace(/\/+$/, '').endsWith('/daily')) {
    if (accountSync.pending) return <SyncConflictDialog conflict={accountSync.pending} resolve={accountSync.resolveConflicts} />
    return <DailyChallenge animals={DAILY_ANIMALS} counted={new Set([...progress.counted, ...Object.keys(currentDailyChallengeAttempts)])}
      onComplete={(date, score, maxScore) => {
        const at = Date.now()
        setDailyChallengeAttempts(current => current?.[date] ? current : {
          ...current, [date]: { completedAt: at, score, maxScore },
        })
        if (progress.counted.has(date) || currentDailyChallengeAttempts[date]) return 0
        const coins = countingCoins(score, maxScore)
        recordEvent({ kind: 'count', at, date, coins })
        return coins
      }}
      renderAnimal={(animalId, legPhase) => <RunningAnimal variant={animalId} legPhase={legPhase} />} />
  }

  if (showGarden) {
    const exitGarden = () => {
      if (window.history.state?.fromTallies === true) {
        window.history.back()
      } else {
        const url = new URL(window.location.href)
        url.searchParams.delete('view')
        window.history.replaceState(window.history.state, '', url)
        setShowGarden(false)
      }
    }

    return accountSync.pending ? (
      <SyncConflictDialog conflict={accountSync.pending} resolve={accountSync.resolveConflicts} />
    ) : !account && !guestGardenLoaded ? (
      <p role="status" className="p-4">Loading your garden…</p>
    ) : (
      <Garden key={garden ? `${garden.kind}-${garden.animalId}` : 'empty'} state={garden}
        progressData={progress} recordEvent={recordEvent}
        onChange={account ? accountSync.setGarden : next => setGuestGarden(previous =>
          typeof next === 'function' ? next(previous ?? undefined) ?? null : next)}
        onClose={exitGarden}
        renderAnimal={(animalId, phase, pose, paletteId) => <RunningAnimal variant={animalId} legPhase={phase} pose={pose} paletteId={paletteId} />} />
    )
  }

  return (
    <div className="min-h-screen bg-background p-4 md:p-8">
      <SettingsMenu theme={theme} setTheme={setTheme} onOpenSnapshots={() => setSnapshotsDialogOpen(true)} />
      <div 
        className="fixed inset-0 opacity-[0.08] pointer-events-none"
        style={{
          backgroundImage: `radial-gradient(circle at 1px 1px, oklch(0.7 0.1 280) 1px, transparent 0)`,
          backgroundSize: '24px 24px'
        }}
      />
      
      <div className="relative max-w-4xl mx-auto space-y-6">
        <header className="text-center space-y-2 py-6">
          <h1 className="text-4xl md:text-5xl font-bold tracking-tight text-foreground flex items-center justify-center gap-3">
            <span className="w-10 h-10 md:w-12 md:h-12 inline-block" style={{ filter: 'drop-shadow(0 2px 4px rgba(0,0,0,0.3))' }}>
              <RunningAnimal variant={11} legPhase={0} />
            </span>
            Tally Me Banana
            <span className="w-10 h-10 md:w-12 md:h-12 inline-block" style={{ filter: 'drop-shadow(0 2px 4px rgba(0,0,0,0.3))', transform: 'scaleX(-1)' }}>
              <RunningAnimal variant={11} legPhase={0} />
            </span>
          </h1>
          <p className="text-muted-foreground">
            Tap to count. Long press to edit.
          </p>
          <div className="flex flex-col items-center gap-1">
            {account ? (
              <>
                <p className="text-xs text-muted-foreground">{account.email} · {accountSync.status}</p>
                <Button variant="ghost" size="sm" onClick={async () => {
                  try {
                    await accountSync.waitForLocal()
                    const result = await supabase?.auth.signOut()
                    if (result?.error) throw result.error
                  } catch (error) {
                    toast.error('Could not sign out', { description: error instanceof Error ? error.message : String(error) })
                  }
                }}>Sign out</Button>
                {accountSync.error && <p role="alert" className="max-w-lg text-sm text-destructive">{accountSync.error} <button type="button" className="underline" onClick={() => { void accountSync.retry() }}>Retry</button></p>}
              </>
            ) : (
              <Button variant="outline" size="sm" onClick={openAccount}>Sign in or create account</Button>
            )}
          </div>
          
          <div className="flex flex-wrap items-center justify-center gap-2 pt-2 md:gap-3">
            <Button
              variant="outline"
              size="sm"
              onClick={handleCallAnimals}
              disabled={forcePeekAll || !hasAnimals}
              className="gap-2 hover:text-white"
            >
              <Megaphone size={16} weight="bold" />
              Call
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={handleFeedAnimals}
              disabled={forceFeedingAll || !hasAnimals}
              className="gap-2 hover:text-white"
            >
              <PersonSimpleTaiChi size={16} weight="bold" />
              Dance
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setShowCalendar(true)}
              className="gap-2 hover:text-white"
            >
              <CalendarBlank size={16} weight="bold" />
              History
            </Button>
            <Button variant="outline" size="sm" onClick={() => setShowGraph(true)} className="gap-2 hover:text-white">
              <ChartLine size={16} weight="bold" />
              Graph
            </Button>
            <Button ref={gardenButtonRef} variant="outline" size="sm" onClick={() => {
              const url = new URL(window.location.href)
              url.searchParams.set('view', 'garden')
              window.history.pushState({ ...window.history.state, fromTallies: true }, '', url)
              setShowGarden(true)
            }}
              disabled={account ? Boolean(accountSync.pending) : !guestGardenLoaded} className="gap-2 hover:text-white">
              <Plant size={16} weight="fill" />
              Garden
            </Button>
            <Button variant="outline" size="sm" className="hover:text-white" asChild>
              <a href={`${import.meta.env.BASE_URL}daily/`} className="gap-2">
                <Target size={16} weight="bold" />
                Daily
              </a>
            </Button>
          </div>
          

          {nextUnlock && (
            <div className="pt-2">
              <div className="inline-flex items-center gap-2 px-3 py-1.5 bg-secondary/70 rounded-full text-sm">
                <Lock size={14} className="text-muted-foreground" />
                <span className="text-muted-foreground">
                  <span className="font-semibold text-foreground">{totalTallies}</span>
                  <span className="mx-1">/</span>
                  <span>{nextUnlock.unlockAt}</span>
                  <span className="ml-1.5">to unlock</span>
                  <span className="ml-1 font-medium text-foreground">{nextUnlock.name}</span>
                </span>
              </div>
            </div>
          )}
          {!nextUnlock && totalTallies >= 100 && (
            <div className="pt-2">
              <div className="inline-flex items-center gap-2 px-3 py-1.5 bg-accent/20 rounded-full text-sm">
                <span className="text-accent-foreground font-medium">
                  🎉 All animals unlocked! Total: {totalTallies}
                </span>
              </div>
            </div>
          )}
        </header>

        <div ref={gridRef} className="grid grid-cols-2 md:grid-cols-3 gap-4">
          <AnimatePresence mode="popLayout">
            {currentTallies.map((tally) => (
              <motion.div
                key={tally.id}
                layout
                initial={{ opacity: 0, scale: 0.8 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.8 }}
                transition={{ type: 'spring', stiffness: 500, damping: 30 }}
                className={editingId === tally.id && isMobile ? 'col-span-2 row-span-2' : ''}
              >
                {editingId === tally.id ? (
                  <Card className="aspect-square border-2 border-primary/50 bg-card overflow-hidden">
                    <CardContent className="h-full overflow-y-auto p-4 md:p-6">
                      <div className="flex flex-col items-center gap-4 md:gap-5 min-h-full justify-between">
                        <div className="flex flex-col items-center gap-3 md:gap-4 w-full">
                          <Input
                            id={`count-input-${tally.id}`}
                            type="number"
                            min="0"
                            value={tally.count}
                            onChange={(e) => {
                              const newCount = Math.max(0, parseInt(e.target.value) || 0)
                              setTallies((current) =>
                                (current ?? []).map((t) => (t.id === tally.id ? { ...t, count: newCount } : t))
                              )
                            }}
                            className="w-28 h-12 text-4xl md:text-5xl font-bold text-center [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                          />
                          
                          {isEditingName ? (
                            <form 
                              onSubmit={(e) => {
                                e.preventDefault()
                                updateTallyTitle(tally.id, editingTitle)
                              }}
                              className="flex gap-2 w-full max-w-xs"
                            >
                              <Input
                                id="edit-title"
                                value={editingTitle}
                                onChange={(e) => setEditingTitle(e.target.value)}
                                className="h-9 text-sm"
                                autoFocus
                              />
                              <Button
                                type="submit"
                                size="icon"
                                className="h-9 w-9 shrink-0 text-white dark:bg-violet-700 dark:hover:bg-violet-600 dark:hover:text-white"
                                aria-label="Save tally name"
                              >
                                <Check size={16} weight="bold" />
                              </Button>
                            </form>
                          ) : (
                            <button
                              onClick={() => setIsEditingName(true)}
                              className="flex items-center gap-2 text-base font-medium text-muted-foreground hover:text-foreground transition-colors text-center"
                            >
                              <span className="line-clamp-2 break-words">{tally.title}</span>
                              <PencilSimple size={16} className="shrink-0" />
                            </button>
                          )}
                        </div>

                        <div className="flex flex-col gap-4 md:gap-5 w-full items-center">
                          <div className="flex flex-col items-center gap-2 w-full">
                            <div className="flex justify-center gap-2 md:gap-3 flex-wrap">
                              {COLORS.map((color) => (
                                <button
                                  key={color}
                                  onClick={() => updateTallyColor(tally.id, color)}
                                  className={`w-8 h-8 md:w-10 md:h-10 rounded-full transition-all ${tally.color === color ? 'ring-2 ring-offset-2 md:ring-offset-3 ring-primary scale-110' : 'hover:scale-105'}`}
                                  style={{ backgroundColor: color }}
                                />
                              ))}
                              <button
                                onClick={() => {
                                  setColorPickerTallyId(tally.id)
                                  setColorPickerOpen(true)
                                }}
                                className="w-8 h-8 md:w-10 md:h-10 rounded-full transition-all hover:scale-105 bg-gradient-to-br from-red-400 via-green-400 to-blue-400 flex items-center justify-center"
                                title="Custom color"
                              >
                                <Palette size={16} weight="bold" className="text-white drop-shadow-sm" />
                              </button>
                            </div>
                          </div>

                          <AnimalPicker value={tally.animalType ?? 0} total={totalTallies} onSelect={value => handleAnimalSelect(tally.id, value)} />
                          <TallyGoalEditor tally={tally} onSave={fields => updateTallyGoal(tally.id, fields)} />
                        </div>
                        
                        <div className="flex flex-col items-center gap-3 md:gap-4 w-full">
                          <div className="flex gap-3">
                            <Button
                              variant="outline"
                              size="icon"
                              onClick={() => decrementTally(tally.id)}
                              className="h-10 w-10 md:h-12 md:w-12 dark:hover:bg-violet-600 dark:hover:text-white"
                              aria-label="Decrease tally"
                            >
                              <Minus size={18} weight="bold" />
                            </Button>
                            <Button
                              variant="outline"
                              size="icon"
                              onClick={() => openCustomAmountDialog(tally.id)}
                              className="h-10 w-10 md:h-12 md:w-12 dark:hover:bg-violet-600 dark:hover:text-white"
                              title="Add with note"
                            >
                              <NotePencil size={18} weight="bold" />
                            </Button>
                            <Button
                              variant="destructive"
                              size="icon"
                              onClick={() => deleteTally(tally.id)}
                              className="h-10 w-10 md:h-12 md:w-12 dark:hover:bg-red-600 dark:hover:text-white"
                              aria-label="Delete tally"
                            >
                              <Trash size={18} weight="bold" />
                            </Button>
                            <Button
                              size="icon"
                              onClick={closeEditMode}
                              className="h-10 w-10 md:h-12 md:w-12 bg-green-700 text-white hover:bg-green-600 hover:text-white dark:hover:bg-green-600 dark:hover:text-white"
                              aria-label="Done editing tally"
                              title="Done"
                            >
                              <Check size={18} weight="bold" />
                            </Button>
                          </div>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                ) : (
                  <TallyTile
                    goalTotal={goalTotals.get(tally.id)}
                    tally={tally}
                    isAnimating={Boolean(activeTallyAnimations[tally.id])}
                    animatingCount={activeTallyAnimations[tally.id]?.count ?? 0}
                    animationRunId={activeTallyAnimations[tally.id]?.runId ?? 0}
                    forcePeek={forcePeekAll}
                    forceFeeding={forceFeedingAll}
                    onIncrement={() => handleClick(tally.id)}
                    onStartLongPress={() => startLongPress(tally.id)}
                    onCancelLongPress={cancelLongPress}
                    onOpenEdit={() => {
                      const t = currentTallies.find(item => item.id === tally.id)
                      if (t) setEditingTitle(t.title)
                      setEditingId(tally.id)
                    }}
                  />
                )}
              </motion.div>
            ))}
          </AnimatePresence>

          {showNewButton && (
            <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
              <DialogTrigger asChild>
                <motion.button
                  initial={{ opacity: 0, scale: 0.8 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ type: 'spring', stiffness: 500, damping: 30 }}
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                  className="w-full focus:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 rounded-xl"
                >
                  <Card className="aspect-square border-2 border-dashed border-muted-foreground/30 bg-transparent hover:bg-secondary/50 hover:border-primary/50 transition-all cursor-pointer">
                    <CardContent className="h-full flex flex-col items-center justify-center gap-2 p-4">
                      <div className="w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center">
                        <Plus size={28} weight="bold" className="text-primary" />
                      </div>
                      <span className="text-sm font-medium text-muted-foreground">
                        New Tally
                      </span>
                    </CardContent>
                  </Card>
                </motion.button>
              </DialogTrigger>
              <DialogContent className="sm:max-w-md">
                <DialogHeader>
                  <DialogTitle>Create New Tally</DialogTitle>
                </DialogHeader>
                <form
                  onSubmit={(e) => {
                    e.preventDefault()
                    addTally()
                  }}
                  className="space-y-4 pt-4"
                >
                  <Input
                    id="tally-title"
                    placeholder="e.g. Movies watched, Coffees, Pushups..."
                    value={newTitle}
                    onChange={(e) => setNewTitle(e.target.value)}
                    className="text-lg"
                    autoFocus
                  />
                  <div className="flex justify-end gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => setDialogOpen(false)}
                    >
                      Cancel
                    </Button>
                    <Button type="submit" disabled={!newTitle.trim()}>
                      Create
                    </Button>
                  </div>
                </form>
              </DialogContent>
            </Dialog>
          )}
        </div>

        {currentTallies.length === 0 && (
          <div className="text-center py-12">
            <p className="text-muted-foreground">
              Create your first tally to start counting!
            </p>
          </div>
        )}

        <footer className="text-center text-xs text-muted-foreground pb-8 pt-8">
          Right-click or long-press a tile to edit or delete
        </footer>
      </div>

      <Dialog open={customAmountDialogOpen} onOpenChange={setCustomAmountDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <NotePencil size={20} className="text-primary" weight="bold" />
              Add with Note
            </DialogTitle>
            <DialogDescription>
              Add a custom amount with an optional note.
            </DialogDescription>
          </DialogHeader>
          <form
            onSubmit={(e) => {
              e.preventDefault()
              handleAddCustomAmount()
            }}
            className="space-y-4 pt-4"
          >
            <div className="space-y-2">
              <label htmlFor="custom-amount" className="text-sm font-medium">Amount</label>
              <Input
                id="custom-amount"
                type="number"
                min="1"
                value={customAmount}
                onChange={(e) => setCustomAmount(e.target.value)}
                className="text-lg"
                autoFocus
              />
            </div>
            <div className="space-y-2">
              <label htmlFor="custom-note" className="text-sm font-medium">Note (optional)</label>
              <Textarea
                id="custom-note"
                placeholder="e.g. Watched Inception with friends..."
                value={customNote}
                onChange={(e) => setCustomNote(e.target.value)}
                className="min-h-[80px] resize-none"
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setCustomAmountDialogOpen(false)
                  setCustomAmountTallyId(null)
                }}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={!customAmount || parseInt(customAmount) < 1}>
                Add
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      <AnimatePresence>
        {showCalendar && (
          <CalendarView 
            events={currentEvents} 
            tallies={currentTallies}
            dailyNotes={currentDailyNotes}
            dailyChallengeAttempts={currentDailyChallengeAttempts}
            onClose={() => setShowCalendar(false)}
            onSaveHistoryEdits={saveHistoryEdits}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {goalCelebration && (
          <GoalCelebration
            tally={goalCelebration.tally}
            goal={goalCelebration.goal}
            onClose={() => setGoalCelebration(null)}
          />
        )}
      </AnimatePresence>

      {showGraph && <TallyGraph tallies={currentTallies} events={currentEvents} now={Date.now()} onClose={() => setShowGraph(false)} />}

      <ColorPickerDialog
        open={colorPickerOpen}
        onOpenChange={setColorPickerOpen}
        currentColor={colorPickerTallyId ? currentTallies.find(t => t.id === colorPickerTallyId)?.color || COLORS[0] : COLORS[0]}
        onColorSelect={(color) => {
          if (colorPickerTallyId) {
            updateTallyColor(colorPickerTallyId, color)
          }
          setColorPickerTallyId(null)
        }}
      />

      <SnapshotsDialog
        open={snapshotsDialogOpen}
        onOpenChange={setSnapshotsDialogOpen}
        currentData={{
          tallies: currentTallies,
          purchasedAnimals: currentPurchased,
          tallyEvents: currentEvents,
          dailyTallyNotes: currentDailyNotes,
        }}
        onRestoreSnapshot={handleRestoreSnapshot}
        userId={account?.id ?? deviceId}
      />
      {accountSync.pending && (
        <SyncConflictDialog conflict={accountSync.pending} resolve={accountSync.resolveConflicts} />
      )}
    </div>
  )
}

function App() {
  const deviceId = useDeviceUserId()
  const auth = useAuth()
  const [accountDialogOpen, setAccountDialogOpen] = useState(false)
  const { theme, setTheme, isLoaded: themeLoaded } = useTheme()

  if (!themeLoaded) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-center space-y-4">
          <div className="w-12 h-12 mx-auto rounded-full bg-primary/10 animate-pulse" />
          <p className="text-muted-foreground">Loading your tallies...</p>
        </div>
      </div>
    )
  }

  if (!deviceId || !auth.ready) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-center space-y-4">
          <div className="w-12 h-12 mx-auto rounded-full bg-primary/10 animate-pulse" />
          <p className="text-muted-foreground">Loading your tallies...</p>
        </div>
      </div>
    )
  }

  return (
    <>
      {auth.error && <p role="alert" className="text-center text-destructive">{auth.error}</p>}
      <TallyApp key={auth.user?.id ?? deviceId} deviceId={deviceId} account={auth.user} openAccount={() => setAccountDialogOpen(true)} theme={theme} setTheme={setTheme} />
      <AccountDialog open={accountDialogOpen} onOpenChange={setAccountDialogOpen} />
      <Toaster position="top-center" />
    </>
  )
}

export default App
