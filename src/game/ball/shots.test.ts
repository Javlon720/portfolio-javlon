import { describe, expect, it } from 'vitest'
import { gameConfig as cfg } from '@/config/game.config'
import { stepFlight, type FlightState } from '@/game/physics/ballistics'
import { resolveShotType, shotPower, solveShot } from './shots'

const noError = () => 0.5 // rng: xatosiz
const AIM_GOAL = Math.PI / 2 // +X

/** Zarbani berilgan nuqtadan uchirib, x tekisliklaridagi balandliklarni qaytaradi */
function heightsAt(fromX: number, launch: ReturnType<typeof solveShot>, planes: number[]) {
  const s: FlightState = { p: { x: fromX, y: cfg.ball.radius, z: 0 }, v: { ...launch.velocity }, w: { ...launch.spin } }
  const out: (number | null)[] = planes.map(() => null)
  let apex = 0
  for (let t = 0; t < 4; t += 1 / 240) {
    const px = s.p.x
    const py = s.p.y
    stepFlight(s, cfg.ball, cfg.physics.gravity, 1 / 240)
    apex = Math.max(apex, s.p.y)
    planes.forEach((x, i) => {
      if (out[i] === null && px < x && s.p.x >= x) out[i] = py + ((s.p.y - py) * (x - px)) / (s.p.x - px)
    })
  }
  return { heights: out, apex, end: s }
}

describe('zarba turini aniqlash', () => {
  it('Space: kam kuch — past zarba, ko\'p kuch — kuchli zarba', () => {
    expect(resolveShotType('shoot', 0.2, cfg.shots)).toBe('ground')
    expect(resolveShotType('shoot', cfg.shots.powerThreshold + 0.01, cfg.shots)).toBe('power')
    expect(resolveShotType('chip', 0.9, cfg.shots)).toBe('chip')
    expect(resolveShotType('lob', 0.1, cfg.shots)).toBe('lob')
  })

  it('kuch tur ichida 0..1 ga normallashadi', () => {
    expect(shotPower('ground', 0, cfg.shots)).toBe(0)
    expect(shotPower('ground', cfg.shots.powerThreshold, cfg.shots)).toBeCloseTo(1)
    expect(shotPower('power', 1, cfg.shots)).toBeCloseTo(1)
    expect(shotPower('chip', 0.5, cfg.shots)).toBeCloseTo(0.5)
  })
})

describe('zarba parametrlari', () => {
  it('past zarba past uchadi, kuchli zarba ancha tez', () => {
    const ground = solveShot({ button: 'shoot', charge: 0.3, aimYaw: AIM_GOAL, curl: 0, rng: noError }, cfg.shots)
    const power = solveShot({ button: 'shoot', charge: 1, aimYaw: AIM_GOAL, curl: 0, rng: noError }, cfg.shots)
    expect(ground.type).toBe('ground')
    expect(power.type).toBe('power')
    const vg = Math.hypot(ground.velocity.x, ground.velocity.y, ground.velocity.z)
    const vp = Math.hypot(power.velocity.x, power.velocity.y, power.velocity.z)
    expect(vp).toBeGreaterThan(vg + 8)
    // Past zarba 20 m masofada darvoza to'sinidan ancha pastda
    const { apex } = heightsAt(30, ground, [])
    expect(apex).toBeLessThan(1.2)
    // Kuchli zarba uzoqroq tayyorgarlik talab qiladi
    expect(power.windup).toBeGreaterThan(ground.windup)
  })

  it('nishon yo\'nalishiga uchadi; xato kuch bilan ortadi', () => {
    const straight = solveShot({ button: 'shoot', charge: 0.4, aimYaw: AIM_GOAL, curl: 0, rng: noError }, cfg.shots)
    expect(straight.velocity.x).toBeGreaterThan(10)
    expect(Math.abs(straight.velocity.z)).toBeLessThan(1e-6)
    const worst = solveShot({ button: 'shoot', charge: 1, aimYaw: AIM_GOAL, curl: 0, rng: () => 1 }, cfg.shots)
    const weak = solveShot({ button: 'shoot', charge: 0.1, aimYaw: AIM_GOAL, curl: 0, rng: () => 1 }, cfg.shots)
    const angle = (s: typeof worst) => Math.abs(Math.atan2(s.velocity.z, s.velocity.x))
    expect(angle(worst)).toBeGreaterThan(angle(weak))
  })

  it('kurl: +1 → to\'p o\'ngga buriladi', () => {
    const shot = solveShot({ button: 'shoot', charge: 0.55, aimYaw: AIM_GOAL, curl: 1, rng: noError }, cfg.shots)
    expect(shot.spin.y).toBeLessThan(0)
    const { end } = heightsAt(20, shot, [])
    expect(end.p.z).toBeGreaterThan(0.5)
  })
})

describe('chip va lob', () => {
  it('chip: 5 m oldinga chiqqan darvozabon ustidan oshadi va to\'sin ostidan kiradi', () => {
    const goalX = cfg.pitch.goalX
    let scored = 0
    // Jarima maydoni atrofidagi turli masofalar va kuchlarda kamida bir nechta variant gol bo'lishi kerak
    for (const dist of [13, 15, 17, 19]) {
      for (const charge of [0.2, 0.4, 0.6, 0.8, 1]) {
        const chip = solveShot({ button: 'chip', charge, aimYaw: AIM_GOAL, curl: 0, rng: noError }, cfg.shots)
        const from = goalX - dist
        const { heights } = heightsAt(from, chip, [goalX - 5, goalX])
        const [overKeeper, atLine] = heights
        const clearsKeeper = overKeeper !== null && overKeeper > cfg.keeper.standingReach + 0.45
        const underBar = atLine !== null && atLine < cfg.pitch.goalHeight - cfg.ball.radius
        if (clearsKeeper && underBar) scored++
      }
    }
    expect(scored).toBeGreaterThanOrEqual(3)
  })

  it('chip burchagi tik va orqa aylanishli', () => {
    const chip = solveShot({ button: 'chip', charge: 0.5, aimYaw: AIM_GOAL, curl: 0, rng: noError }, cfg.shots)
    const elevation = Math.atan2(chip.velocity.y, chip.velocity.x)
    expect(elevation).toBeGreaterThan(0.6)
    // +X ga uchganda orqa aylanish: ω.z > 0
    expect(chip.spin.z).toBeGreaterThan(0)
  })

  it('lob chipdan balandroq va uzoqroq uchadi', () => {
    const chip = solveShot({ button: 'chip', charge: 0.7, aimYaw: AIM_GOAL, curl: 0, rng: noError }, cfg.shots)
    const lob = solveShot({ button: 'lob', charge: 0.7, aimYaw: AIM_GOAL, curl: 0, rng: noError }, cfg.shots)
    const a = heightsAt(0, chip, [])
    const b = heightsAt(0, lob, [])
    expect(b.apex).toBeGreaterThan(a.apex + 1)
    expect(b.end.p.x).toBeGreaterThan(a.end.p.x)
  })
})
