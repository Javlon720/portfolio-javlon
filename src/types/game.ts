/* O'yin tizimlarining umumiy tiplari. Bu fayl three.js yoki React'ga bog'liq emas —
   sof mantiq modullari (fizika, AI, harakat) va testlar shu tiplardan foydalanadi. */

export interface Vec3 {
  x: number
  y: number
  z: number
}

export type Phase =
  | 'loading' // yuklanish ekrani
  | 'intro' // kinematik kirish: kamera stadionga kiradi, chiroqlar yonadi
  | 'walk' // o'yinchi to'p bilan o'zi yura boshlaydi (hushtak)
  | 'play' // boshqaruv foydalanuvchida
  | 'goal' // gol tasdiqlandi: sekin kadr, nishonlash
  | 'replay' // sekinlashtirilgan takror
  | 'transition' // to'p kameraga uchadi, stadion portfolioga aylanadi
  | 'portfolio' // portfolio; skroll ochiq

export type ShotType = 'ground' | 'power' | 'chip' | 'lob'
/** Zarba tugmalari: shoot → ground/power (kuchga qarab), chip, lob */
export type ShotButton = 'shoot' | 'chip' | 'lob'

export interface ShotPreset {
  /** Boshlang'ich tezlik diapazoni (m/s): kuch 0 → 1 */
  speed: [number, number]
  /** Ko'tarilish burchagi diapazoni (gradus): kuch 0 → 1 */
  angle: [number, number]
  /** Oyoqni orqaga tortish vaqti (s) — zarba shu vaqtdan keyin amalga oshadi */
  windup: number
  /** Orqa (+) yoki old (−) aylanish, rad/s */
  backspin: number
  /** Yo'nalish xatosi (gradus, ± tasodifiy) */
  error: number
}

export interface GameConfig {
  pitch: {
    length: number
    width: number
    goalX: number
    goalHalfWidth: number
    goalHeight: number
    goalDepth: number
    postRadius: number
  }
  physics: {
    /** Fizika qadami (s). Barcha o'yin mantig'i shu qadamda hisoblanadi */
    fixedStep: number
    gravity: number
  }
  ball: {
    radius: number
    mass: number
    /** Havo qarshiligi koeffitsienti k: a = −k·|v|·v (1/m) */
    drag: number
    /** Magnus koeffitsienti: a = magnus·(ω × v) */
    magnus: number
    /** Maysada dumalash qarshiligi (m/s²) */
    rollingFriction: number
    /** Aylanishning havoda so'nishi (1/s) */
    spinDecay: number
    restitution: number
    friction: number
  }
  player: {
    walkSpeed: number
    runSpeed: number
    runSpeedWithBall: number
    sprintSpeed: number
    sprintSpeedWithBall: number
    /** Tezlanish (m/s²) — tezlik oshgani sari kamayadi */
    acceleration: number
    /** Tormozlanish (m/s²) — to'xtash masofasini belgilaydi */
    deceleration: number
    /** Burilish tezligi (rad/s): joyida va to'liq tezlikda */
    turnRateSlow: number
    turnRateFast: number
    radius: number
    /** To'pga zarba bera oladigan masofa (m) */
    kickReach: number
    /** To'p "nazoratda" hisoblanadigan masofa (m) */
    controlRadius: number
  }
  dribble: {
    /** Favqulodda tegishlar (burilish, to'p ortda qoldi) orasidagi minimal vaqt (s) */
    touchInterval: number
    /** To'pni oldinga turtish masofasi: sekin → tez (m) */
    touchLead: [number, number]
    /** Raqib yaqinida tegishlar qisqaradi (to'pni himoyalash) */
    shieldDistance: number
  }
  shots: {
    /** To'liq kuch to'planish vaqti (s) */
    chargeTime: number
    /** Shu kuchdan yuqori "shoot" — kuchli zarba */
    powerThreshold: number
    /** Yon aylanish (kurl) — zarba paytida A/D bosilgan bo'lsa, rad/s */
    curlSpin: number
    ground: ShotPreset
    power: ShotPreset
    chip: ShotPreset
    lob: ShotPreset
  }
  keeper: {
    /** Zarbani ko'rgandan harakat boshlaguncha o'tadigan vaqt (s) */
    reactionTime: number
    reactionJitter: number
    /** Har bir muvaffaqiyatsiz urinishdan keyin reaksiyaga qo'shiladigan vaqt (yordam) */
    assistPerMiss: number
    assistMax: number
    shuffleSpeed: number
    advanceSpeed: number
    backpedalSpeed: number
    diveSpeed: number
    jumpSpeed: number
    /** Tik turganda qo'l yetadigan balandlik (m) */
    standingReach: number
    /** Darvoza chizig'idan odatiy masofa va birga-bir chiqishdagi maksimal masofa (m) */
    lineDepth: number
    maxAdvance: number
    /** To'p shu masofadan yaqin bo'lsa darvozabon oldinga chiqa boshlaydi */
    advanceStartDistance: number
    /** To'p shu masofada bo'lsa oyoq ostiga tashlanadi */
    smotherDistance: number
    /** Shundan sekin to'pni ushlab oladi, tezrog'ini qaytaradi (m/s) */
    catchSpeed: number
    /** To'p tezligini baholashdagi xato (ulush) */
    perceptionNoise: number
    recoverTime: number
    getUpTime: number
    holdTime: number
  }
  match: {
    /** Kirishda o'yinchi o'zi yurib keladigan nuqta — shu yerda boshqaruv topshiriladi */
    handoverX: number
    /** Qayta o'ynashda boshlang'ich nuqta */
    restartX: number
    /** Gol nishonlanishi bosqichlari (s) */
    slowMoScale: number
    slowMoSeconds: number
    celebrationSeconds: number
    replaySeconds: number
    replaySpeed: number
    transitionSeconds: number
  }
  camera: {
    fov: number
    distance: number
    height: number
    portraitDistance: number
    portraitHeight: number
    dragSensitivity: number
  }
  quality: {
    crowd: { high: number; low: number }
    shadowMap: { high: number; low: number }
    maxDpr: { high: number; low: number }
  }
  audio: {
    /** Audio fayllar (public/ ichida). null bo'lsa sintez qilingan zaxira ovoz ishlatiladi.
        YouTube havolalari bu yerga yozilmaydi — faqat sizda huquqi bor fayllar. */
    sources: {
      music: string | null
      /** Portfolio pleylisti (YouTube link yoki video ID). Rasmiy YouTube pleeri orqali ijro etiladi
          (audio yuklab olinmaydi). Bo'sh bo'lmasa, `music` fayli o'rniga shu ishlatiladi */
      playlist: { title: string; artist?: string; youtube: string }[]
      whistle: string | null
      /** Stadion shovqini: bir yoki ikki segment (krossfeyd bilan aylanadi) */
      ambience: (string | null)[]
      goal: string | null
    }
    /** Har bir ambience segmenti qaysi soniyadan boshlanadi */
    ambienceOffsets: number[]
    crossfadeSeconds: number
    /** Boshlang'ich ovoz balandliklari (0..1) — foydalanuvchi o'zgartirsa, brauzerda saqlanadi */
    volumes: { master: number; music: number; stadium: number }
  }
}
