import { describe, expect, it } from 'vitest'
import { gameConfig as cfg } from '@/config/game.config'
import { solveShot } from '@/game/ball/shots'
import { stepFlight, type FlightState } from '@/game/physics/ballistics'
import { seededRandom } from '@/game/physics/math'
import { createKeeper, keeperTouches, stepKeeper, type KeeperMode, type KeeperState } from './ai'

const DT = cfg.physics.fixedStep
const GOAL = cfg.pitch.goalX
const R = cfg.ball.radius

interface Result {
  modes: KeeperMode[]
  firstMoveAt: number | null
  maxStep: number
  touched: boolean
  /** Eng katta og'ish (ishorasi bilan) */
  peakRoll: number
  crossedLineAt: { y: number; z: number } | null
  keeper: KeeperState
}

/** Zarbani soddalashtirilgan fizika bilan uchirib, darvozabon AI'sini qadam-baqadam yuritadi */
function simulate(
  ball: FlightState,
  { keeper = createKeeper(cfg), seconds = 2.5, seed = 7 }: { keeper?: KeeperState; seconds?: number; seed?: number } = {},
): Result {
  const rng = seededRandom(seed)
  const modes: KeeperMode[] = [keeper.mode]
  let firstMoveAt: number | null = null
  let maxStep = 0
  let touched = false
  let peakRoll = 0
  let crossed: Result['crossedLineAt'] = null
  let stopped = false

  for (let t = 0; t < seconds; t += DT) {
    const before = { x: keeper.x, z: keeper.z, lift: keeper.lift }
    stepKeeper(keeper, { ball: { p: ball.p, v: ball.v }, possessed: false, player: { x: 30, z: 0 } }, cfg, DT, rng)
    const moved = Math.hypot(keeper.x - before.x, keeper.z - before.z, keeper.lift - before.lift)
    maxStep = Math.max(maxStep, moved)
    if (keeper.mode !== modes[modes.length - 1]) modes.push(keeper.mode)
    if (Math.abs(keeper.roll) > Math.abs(peakRoll)) peakRoll = keeper.roll
    if (firstMoveAt === null && !['ready', 'reacting'].includes(keeper.mode)) firstMoveAt = t

    if (!stopped) {
      const px = ball.p.x
      const py = ball.p.y
      const pz = ball.p.z
      stepFlight(ball, cfg.ball, cfg.physics.gravity, DT)
      // Darvozabonga tegdi — to'p to'xtaydi (ushlab oldi / qaytardi)
      if (keeperTouches(keeper, ball.p, R)) {
        touched = true
        stopped = true
      }
      if (!crossed && px < GOAL && ball.p.x >= GOAL) {
        const f = (GOAL - px) / (ball.p.x - px)
        crossed = { y: py + (ball.p.y - py) * f, z: pz + (ball.p.z - pz) * f }
        stopped = true
      }
    }
  }
  return { modes, firstMoveAt, maxStep, touched, peakRoll, crossedLineAt: crossed, keeper }
}

const shot = (from: { x: number; z?: number }, v: [number, number, number]): FlightState => ({
  p: { x: from.x, y: R, z: from.z ?? 0 },
  v: { x: v[0], y: v[1], z: v[2] },
  w: { x: 0, y: 0, z: 0 },
})
const isGoal = (r: Result) =>
  !!r.crossedLineAt && Math.abs(r.crossedLineAt.z) < cfg.pitch.goalHalfWidth && r.crossedLineAt.y < cfg.pitch.goalHeight

describe('darvozabon: zarbani tanish', () => {
  it('pastki burchakka zarba → o\'sha tomonga pastki sakrash', () => {
    const right = simulate(shot({ x: 34 }, [20, 1, 3.2]))
    expect(right.modes).toContain('low')
    expect(right.keeper.decision?.dir).toBe(1)
    const left = simulate(shot({ x: 34 }, [20, 1, -3.2]))
    expect(left.modes).toContain('low')
    expect(left.keeper.decision?.dir).toBe(-1)
  })

  it('baland burchakka zarba → yonga sakrash (dive), ikkala tomonga', () => {
    const right = simulate(shot({ x: 30 }, [24, 7.2, 2.6]))
    expect(right.modes).toContain('dive')
    expect(right.keeper.decision?.dir).toBe(1)
    const left = simulate(shot({ x: 30 }, [24, 7.2, -2.6]))
    expect(left.modes).toContain('dive')
    expect(left.keeper.decision?.dir).toBe(-1)
    // Sakrashda og'irlik markazi ko'tariladi va tana o'sha tomonga og'adi
    expect(left.peakRoll).toBeLessThan(-1)
    expect(right.peakRoll).toBeGreaterThan(1)
  })

  it('markazga baland zarba → tepaga sakraydi; markazga past zarba → ushlashga tayyorlanadi', () => {
    const high = simulate(shot({ x: 30 }, [22, 8.2, 0]))
    expect(high.modes).toContain('jump')
    const low = simulate(shot({ x: 30 }, [16, 1.5, 0.1]))
    expect(low.modes).toContain('set')
    expect(low.touched).toBe(true)
    expect(isGoal(low)).toBe(false)
  })

  it('darvozadan tashqariga ketayotgan to\'pga sakramaydi', () => {
    const wide = simulate(shot({ x: 30 }, [20, 2, 8]))
    expect(wide.modes).not.toContain('dive')
    expect(wide.modes).not.toContain('low')
    expect(wide.keeper.decision?.action).toBe('leave')
  })

  it('chip: oldinga chiqqan darvozabon orqaga chekinadi', () => {
    const keeper = createKeeper(cfg)
    keeper.x = GOAL - 5.5
    const chip = solveShot({ button: 'chip', charge: 0.55, aimYaw: Math.PI / 2, curl: 0, rng: () => 0.5 }, cfg.shots)
    const r = simulate({ p: { x: GOAL - 16, y: R, z: 0 }, v: chip.velocity, w: chip.spin }, { keeper })
    expect(r.modes).toContain('backpedal')
    // Chekinish — yugurish tezligida, teleportatsiyasiz
    expect(r.maxStep).toBeLessThan(cfg.keeper.jumpSpeed * DT * 1.6)
  })
})

describe('darvozabon: kelajakni bilmaydi', () => {
  it('reaksiya vaqti o\'tmaguncha harakat boshlamaydi', () => {
    for (const seed of [1, 2, 3, 4, 5]) {
      const r = simulate(shot({ x: 30 }, [24, 3, 3]), { seed })
      expect(r.firstMoveAt).not.toBeNull()
      expect(r.firstMoveAt!).toBeGreaterThanOrEqual(cfg.keeper.reactionTime - cfg.keeper.reactionJitter - DT)
    }
  })

  it('zarba bo\'lmaguncha tomon tanlamaydi: to\'p hujumchida ekan faqat pozitsiya oladi', () => {
    const keeper = createKeeper(cfg)
    const rng = seededRandom(3)
    const ball = { p: { x: 30, y: R, z: 6 }, v: { x: 6, y: 0, z: 0 } }
    for (let t = 0; t < 2; t += DT) {
      stepKeeper(keeper, { ball, possessed: true, player: { x: 29.5, z: 6 } }, cfg, DT, rng)
      expect(keeper.mode).toBe('ready')
    }
    // To'p tomoniga siljigan, lekin sakramagan
    expect(keeper.z).toBeGreaterThan(0.2)
    expect(keeper.roll).toBe(0)
  })

  it('yaqin masofadan kuchli zarbaga ulgurmaydi; uzoqdan markazga sekin zarbani oladi', () => {
    const close = simulate(shot({ x: GOAL - 8 }, [27, 2, 9]))
    expect(isGoal(close)).toBe(true)
    const far = simulate(shot({ x: GOAL - 26 }, [15, 2, 0.6]))
    expect(isGoal(far)).toBe(false)
  })
})

describe('darvozabon: jismoniy cheklovlar', () => {
  it('hech qachon teleportatsiya qilmaydi: bir qadamdagi siljish tezlik chegarasida', () => {
    const limit = Math.hypot(cfg.keeper.diveSpeed, cfg.keeper.jumpSpeed) * DT * 1.25
    for (const v of [
      [22, 2, 3],
      [26, 6, -3],
      [18, 9, 0],
      [14, 1, 1],
    ] as [number, number, number][]) {
      expect(simulate(shot({ x: 32 }, v)).maxStep).toBeLessThan(limit)
    }
  })

  it('sakrashdan keyin yerga tushadi, turadi va o\'z joyiga qaytadi', () => {
    const r = simulate(shot({ x: 32 }, [22, 2, 3.2]), { seconds: 5 })
    const order = r.modes
    expect(order).toContain('grounded')
    expect(order.indexOf('getup')).toBeGreaterThan(order.indexOf('grounded'))
    expect(r.keeper.mode).toBe('ready')
    expect(r.keeper.roll).toBe(0)
    expect(r.keeper.lift).toBe(0)
  })

  it('birga-bir: hujumchi yaqinlashganda oldinga chiqadi, uzoqda — chiziqda turadi', () => {
    const rng = seededRandom(1)
    const farKeeper = createKeeper(cfg)
    const nearKeeper = createKeeper(cfg)
    for (let t = 0; t < 3; t += DT) {
      stepKeeper(farKeeper, { ball: { p: { x: 10, y: R, z: 0 }, v: { x: 0, y: 0, z: 0 } }, possessed: true, player: { x: 9.5, z: 0 } }, cfg, DT, rng)
      stepKeeper(nearKeeper, { ball: { p: { x: GOAL - 12, y: R, z: 0 }, v: { x: 0, y: 0, z: 0 } }, possessed: true, player: { x: GOAL - 12.5, z: 0 } }, cfg, DT, rng)
    }
    expect(GOAL - farKeeper.x).toBeCloseTo(cfg.keeper.lineDepth, 1)
    expect(GOAL - nearKeeper.x).toBeGreaterThan(3)
  })

  it('yordam: o\'tkazib yuborilmagan urinishlardan keyin reaksiya sekinlashadi', () => {
    const tired = createKeeper(cfg)
    tired.misses = 5
    const a = simulate(shot({ x: 30 }, [24, 3, 3]), { seed: 2 })
    const b = simulate(shot({ x: 30 }, [24, 3, 3]), { seed: 2, keeper: tired })
    expect(b.firstMoveAt!).toBeGreaterThan(a.firstMoveAt! + 0.15)
  })
})
