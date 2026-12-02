import type { Phase } from '@/types/game'

/* Ovoz holat mashinasi (sof mantiq). AudioManager shu yerdagi qoidalar bo'yicha ishlaydi,
   shuning uchun "hushtak ikki marta chalindi" yoki "musiqa skrollda qayta boshlandi"
   kabi xatolar tuzilma darajasida istisno qilinadi. */

export type AudioState = 'IDLE' | 'MATCH_STARTING' | 'MATCH_RUNNING' | 'MATCH_FINISHED' | 'PORTFOLIO_EXPLORING'

export type AudioAction = 'whistle' | 'ambienceIn' | 'ambienceOut' | 'musicIn' | 'musicOut'

const ALLOWED: Record<AudioState, AudioState[]> = {
  IDLE: ['MATCH_STARTING', 'MATCH_FINISHED'],
  MATCH_STARTING: ['MATCH_RUNNING', 'MATCH_FINISHED'],
  MATCH_RUNNING: ['MATCH_FINISHED'],
  MATCH_FINISHED: ['PORTFOLIO_EXPLORING', 'MATCH_STARTING'],
  PORTFOLIO_EXPLORING: ['MATCH_STARTING'],
}

/** O'tish paytida bajariladigan amallar. O'tish mumkin bo'lmasa yoki holat o'zgarmasa — null. */
export function audioTransition(from: AudioState, to: AudioState): AudioAction[] | null {
  if (from === to || !ALLOWED[from].includes(to)) return null
  switch (to) {
    case 'MATCH_STARTING':
      // Hushtak — har bir o'yin boshida bir marta; portfolio musiqasi so'nadi
      return ['musicOut', 'ambienceIn', 'whistle']
    case 'MATCH_RUNNING':
      return []
    case 'MATCH_FINISHED':
      return ['ambienceOut', 'musicIn']
    case 'PORTFOLIO_EXPLORING':
      // Musiqa to'xtamaydi va qayta boshlanmaydi
      return []
    default:
      return null
  }
}

/** O'yin bosqichidan kelib chiqib, ovoz qaysi holat(lar)ga ketma-ket o'tishi kerakligini qaytaradi */
export function audioStatesForPhase(phase: Phase, current: AudioState): AudioState[] {
  switch (phase) {
    case 'loading':
    case 'intro':
      return []
    case 'walk':
      return current === 'MATCH_STARTING' || current === 'MATCH_RUNNING' ? [] : ['MATCH_STARTING']
    case 'play':
    case 'goal':
    case 'replay':
      if (current === 'MATCH_RUNNING') return []
      if (current === 'MATCH_STARTING') return ['MATCH_RUNNING']
      return ['MATCH_STARTING', 'MATCH_RUNNING']
    case 'transition':
      return current === 'MATCH_FINISHED' || current === 'PORTFOLIO_EXPLORING' ? [] : ['MATCH_FINISHED']
    case 'portfolio':
      if (current === 'PORTFOLIO_EXPLORING') return []
      if (current === 'MATCH_FINISHED') return ['PORTFOLIO_EXPLORING']
      return ['MATCH_FINISHED', 'PORTFOLIO_EXPLORING']
  }
}
