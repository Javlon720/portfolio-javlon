import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'
import { gameConfig } from '@/config/game.config'

/* Foydalanuvchining ovoz sozlamalari — brauzerda (localStorage) saqlanadi. */

export interface AudioSettings {
  /** Ovoz yoqilgan/o'chirilgan */
  enabled: boolean
  master: number
  music: number
  stadium: number
  set: (patch: Partial<Pick<AudioSettings, 'enabled' | 'master' | 'music' | 'stadium'>>) => void
}

export const useAudioSettings = create<AudioSettings>()(
  persist(
    (set) => ({
      enabled: true,
      ...gameConfig.audio.volumes,
      set: (patch) => set(patch),
    }),
    {
      name: 'stadium-audio-v1',
      storage: createJSONStorage(() => localStorage),
      // Server va brauzerdagi birinchi render bir xil bo'lishi uchun qo'lda tiklanadi
      skipHydration: true,
      partialize: ({ enabled, master, music, stadium }) => ({ enabled, master, music, stadium }),
    },
  ),
)
