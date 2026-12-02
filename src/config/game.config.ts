import type { GameConfig } from '@/types/game'
import { audioSources } from './audio.sources'

/* ===================================================================
   O'YIN SOZLAMALARI: harakat, zarba, to'p fizikasi, darvozabon, ovoz.
   Portfolio kontenti — yonidagi portfolio.config.ts da.
   Birliklar: metr, soniya, m/s, gradus (burchaklar uchun).
   =================================================================== */

export const gameConfig: GameConfig = {
  /* Maydon o'lchamlari (FIFA standarti) */
  pitch: {
    length: 105,
    width: 68,
    goalX: 52.5,
    goalHalfWidth: 3.66,
    goalHeight: 2.44,
    goalDepth: 2.2,
    postRadius: 0.06,
  },

  physics: {
    fixedStep: 1 / 60,
    gravity: 9.81,
  },

  /* To'p: 5-o'lcham, 430 g */
  ball: {
    radius: 0.11,
    mass: 0.43,
    drag: 0.0125, // ½·ρ·Cd·A / m, Cd ≈ 0.24
    magnus: 0.0042,
    rollingFriction: 1.25,
    spinDecay: 0.35,
    restitution: 0.62,
    friction: 0.85,
  },

  /* O'yinchi harakati */
  player: {
    walkSpeed: 2.3,
    runSpeed: 6.2,
    runSpeedWithBall: 5.8,
    sprintSpeed: 8.7,
    sprintSpeedWithBall: 7.9,
    acceleration: 15,
    deceleration: 15,
    turnRateSlow: 11,
    turnRateFast: 3.4,
    radius: 0.34,
    kickReach: 1.3,
    controlRadius: 0.95,
  },

  dribble: {
    touchInterval: 0.2,
    touchLead: [0.55, 1.25],
    shieldDistance: 4,
  },

  /* Zarbalar. Space = ground/power (kuchga qarab), E = chip, Q = lob */
  shots: {
    chargeTime: 0.9,
    powerThreshold: 0.6,
    curlSpin: 38,
    ground: { speed: [13, 21], angle: [2.5, 5.5], windup: 0.1, backspin: -12, error: 1.1 },
    power: { speed: [25, 31], angle: [7, 11], windup: 0.24, backspin: 4, error: 2.4 },
    chip: { speed: [10, 15.5], angle: [44, 38], windup: 0.12, backspin: 32, error: 1.4 },
    lob: { speed: [15, 22], angle: [54, 48], windup: 0.16, backspin: 18, error: 1.8 },
  },

  /* Darvozabon sun'iy intellekti */
  keeper: {
    reactionTime: 0.24,
    reactionJitter: 0.05,
    assistPerMiss: 0.06,
    assistMax: 0.3,
    shuffleSpeed: 3,
    advanceSpeed: 3.8,
    backpedalSpeed: 3.2,
    diveSpeed: 5.4,
    jumpSpeed: 4.2,
    standingReach: 2.35,
    lineDepth: 1,
    maxAdvance: 6,
    advanceStartDistance: 26,
    smotherDistance: 2.3,
    catchSpeed: 17,
    perceptionNoise: 0.04,
    recoverTime: 0.75,
    getUpTime: 0.55,
    holdTime: 1.3,
  },

  match: {
    handoverX: 9,
    restartX: 18,
    slowMoScale: 0.25,
    slowMoSeconds: 1.3,
    celebrationSeconds: 3.2,
    replaySeconds: 1.35,
    replaySpeed: 0.5,
    transitionSeconds: 1.5,
  },

  camera: {
    fov: 38,
    distance: 7.2,
    height: 3.1,
    portraitDistance: 10.5,
    portraitHeight: 4.4,
    dragSensitivity: 0.005,
  },

  /* Sifat darajalari: 'low' — telefon va kuchsiz qurilmalar uchun */
  quality: {
    crowd: { high: 9000, low: 3200 },
    shadowMap: { high: 1024, low: 512 },
    maxDpr: { high: 2, low: 1.25 },
  },

  /* Ovoz. Barcha qo'shiq/ovoz linklari — audio.sources.ts faylida. */
  audio: {
    sources: audioSources,
    ambienceOffsets: [15, 0],
    crossfadeSeconds: 2,
    volumes: { master: 0.8, music: 0.55, stadium: 0.7 },
  },
}
