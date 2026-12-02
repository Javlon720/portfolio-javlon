import type { RapierCollider, RapierRigidBody } from '@react-three/rapier'
import { gameConfig } from '@/config/game.config'
import { makeAnim } from '@/game/animations/pose'
import type { ShotLaunch } from '@/game/ball/shots'
import { createKeeper } from '@/game/goalkeeper/ai'
import type { ShotButton, ShotType, Vec3 } from '@/types/game'

/* Har bir fizika qadamida / kadrda o'zgaradigan holat. React state EMAS — o'qish va yozish
   re-render keltirib chiqarmaydi. O'yin tizimlari (player, ball, goalkeeper) shu obyektda
   ishlaydi; render komponentlari faqat o'qiydi. Bu fayl three.js'ni import qilmaydi. */

const vec = (x = 0, y = 0, z = 0): Vec3 => ({ x, y, z })

export const rt = {
  /** Simulyatsiya vaqti (s) — sekin kadrda sekin o'tadi */
  time: 0,

  input: { moveX: 0, moveY: 0, sprint: false, shoot: false, chip: false, lob: false },

  /** Kamera yo'nalishi: yaw π/2 = darvoza (+X) tomonga; pitch 0..1 — balandlik */
  camera: { yaw: Math.PI / 2, pitch: 0.35 },

  player: {
    x: 0,
    z: 0,
    heading: Math.PI / 2,
    speed: 0,
    /** Qadam fazasi — dribling tegishlari va animatsiya shundan sinxronlanadi */
    stride: 0,
    hasBall: false,
    /** Foydalanuvchi bormoqchi bo'lgan yo'nalish (birlik vektor) */
    wantX: 1,
    wantZ: 0,
    sprinting: false,
    /** Dribling tegishlari orasidagi kutish va zarbadan keyingi "tegmaslik" vaqti */
    touchCooldown: 0,
    kickLock: 0,
  },
  anim: makeAnim(),

  keeper: createKeeper(gameConfig),
  keeperAnim: makeAnim(),
  /** Seyvdan keyin qayta tekshirmaslik vaqti */
  saveCooldown: 0,

  ball: {
    p: vec(1, gameConfig.ball.radius, 0),
    v: vec(),
    w: vec(),
    /** Darvozabon qo'lida */
    held: false,
    /** Gol sensori bilan kesishmoqda (Rapier hodisasi) */
    inSensor: false,
    /** Oxirgi marta o'yinchi tepgan vaqt (rt.time) */
    lastKickAt: -10,
  },

  shot: {
    /** Hozir bosib turilgan zarba tugmasi */
    button: null as ShotButton | null,
    charge: 0,
    /** Kuch to'planayotganda taxminiy tur (HUD uchun) */
    type: null as ShotType | null,
    /** Tugma qo'yib yuborilgan, lekin to'p hali oyoq yetmaydigan joyda: o'yinchi to'pga yetishi
        bilan zarba beriladi (qisqa vaqt ichida) */
    queued: null as { button: ShotButton; charge: number; ttl: number } | null,
    /** Oyoq orqaga tortilgan: `timer` tugagach to'p uchiriladi */
    pending: null as { launch: ShotLaunch; timer: number } | null,
  },

  /** Nishon ko'rsatkichi (AimGuide komponenti chizadi) */
  aim: { visible: false, x: 0, y: 0, z: 0, onTarget: false },

  fx: {
    shake: 0,
    /** Gol nishonlanishi (0..1): mushaklar, konfetti, chiroqlar */
    cheer: 0,
    /** Tomoshabinlar hayajoni (0..1): animatsiya va shovqin balandligi */
    crowd: 0.2,
    timeScale: 1,
    /** 0 — o'yin kechasi, 1 — portfolio muhiti */
    mood: 0,
    /** To'rga urilish: joyi, vaqti (rt.time) va kuchi */
    net: { y: 1, z: 0, at: -10, power: 0 },
  },

  /** Render qilingan (interpolyatsiyalangan) pozitsiyalar — kamera va effektlar shundan o'qiydi */
  view: { player: vec(), ball: vec(1, gameConfig.ball.radius, 0) },

  bodies: {
    ball: null as RapierRigidBody | null,
    player: null as RapierRigidBody | null,
    keeper: null as RapierRigidBody | null,
    keeperHands: null as RapierCollider | null,
  },

  replay: { cursor: 0, start: 0, end: 0 },
}

export type Runtime = typeof rt

export function resetInput() {
  const i = rt.input
  i.moveX = i.moveY = 0
  i.sprint = i.shoot = i.chip = i.lob = false
}

export function resetEffects() {
  rt.fx.shake = 0
  rt.fx.cheer = 0
  rt.fx.timeScale = 1
  rt.shot.button = null
  rt.shot.charge = 0
  rt.shot.type = null
  rt.shot.pending = null
  rt.shot.queued = null
  rt.aim.visible = false
}
