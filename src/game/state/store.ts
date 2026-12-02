import { create } from 'zustand'
import type { Phase, ShotType } from '@/types/game'

/* O'yinning UI'ga ta'sir qiladigan, kam o'zgaradigan holati (Zustand).
   Har kadrda o'zgaradigan qiymatlar (pozitsiya, kiritish, kamera) — runtime.ts da. */

export type Quality = 'high' | 'low'

interface GameStore {
  phase: Phase
  goals: number
  /** Darvozaga qilingan zarbalar soni (joriy o'yinda) */
  attempts: number
  toast: string
  quality: Quality
  lastShot: ShotType | null
  setPhase: (phase: Phase) => void
  scored: () => void
  shotTaken: (type: ShotType) => void
  say: (toast: string, ms?: number) => void
  setQuality: (quality: Quality) => void
  newMatch: () => void
}

let toastTimer: ReturnType<typeof setTimeout> | undefined

export const useGame = create<GameStore>((set) => ({
  phase: 'loading',
  goals: 0,
  attempts: 0,
  toast: '',
  quality: 'high',
  lastShot: null,
  setPhase: (phase) => set({ phase }),
  scored: () => set((s) => ({ phase: 'goal', goals: s.goals + 1, toast: '' })),
  shotTaken: (type) => set((s) => ({ attempts: s.attempts + 1, lastShot: type })),
  say: (toast, ms = 1700) => {
    clearTimeout(toastTimer)
    set({ toast })
    if (toast) toastTimer = setTimeout(() => set({ toast: '' }), ms)
  },
  setQuality: (quality) => set({ quality }),
  newMatch: () => set({ attempts: 0, toast: '', lastShot: null }),
}))

/** O'yin bosqichidami (portfolio emas) */
export const isMatchPhase = (phase: Phase) => phase !== 'portfolio' && phase !== 'loading'
/** Foydalanuvchi boshqara oladigan bosqich */
export const isControlPhase = (phase: Phase) => phase === 'play'
