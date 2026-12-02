import { describe, expect, it } from 'vitest'
import { gameConfig as cfg } from '@/config/game.config'
import { legEndpoint, solveLeg } from './ik'
import { resolveCollisions, stepMovement, type MoveState } from './movement'

const DT = cfg.physics.fixedStep
const P = cfg.player
const fresh = (): MoveState => ({ x: 0, z: 0, heading: 0, speed: 0 })
const run = (s: MoveState, seconds: number, input: Partial<Parameters<typeof stepMovement>[1]>) => {
  for (let t = 0; t < seconds; t += DT) stepMovement(s, { dirX: 0, dirZ: 0, sprint: false, hasBall: false, ...input }, P, DT)
}

describe('o\'yinchi harakati', () => {
  it('tezlanish bir zumda emas, lekin tez: yugurish tezligiga ~0.4–1.2 s da yetadi', () => {
    const s = fresh()
    run(s, 0.1, { dirZ: 1 })
    expect(s.speed).toBeGreaterThan(0.5)
    expect(s.speed).toBeLessThan(P.runSpeed * 0.5)
    run(s, 1.2, { dirZ: 1 })
    expect(s.speed).toBeCloseTo(P.runSpeed, 1)
  })

  it('sprint yugurishdan tez; to\'p bilan sprint biroz sekin', () => {
    const a = fresh()
    run(a, 3, { dirZ: 1, sprint: true })
    expect(a.speed).toBeCloseTo(P.sprintSpeed, 1)
    const b = fresh()
    run(b, 3, { dirZ: 1, sprint: true, hasBall: true })
    expect(b.speed).toBeCloseTo(P.sprintSpeedWithBall, 1)
    expect(b.speed).toBeLessThan(a.speed)
  })

  it('analog boshqaruv: dastak yarmida — yurish', () => {
    const s = fresh()
    run(s, 2, { dirZ: 0.3 })
    expect(s.speed).toBeCloseTo(P.walkSpeed, 1)
  })

  it('to\'xtash masofasi real: sprintdan 1.5–4 m da to\'xtaydi', () => {
    const s = fresh()
    run(s, 3, { dirZ: 1, sprint: true })
    const from = s.z
    run(s, 2, {})
    expect(s.speed).toBe(0)
    expect(s.z - from).toBeGreaterThan(1.5)
    expect(s.z - from).toBeLessThan(4)
  })

  it('bir zumda orqaga burilib bo\'lmaydi: avval tormozlaydi, keyin buriladi', () => {
    const s = fresh()
    run(s, 3, { dirZ: 1, sprint: true })
    const top = s.speed
    run(s, 0.1, { dirZ: -1, sprint: true })
    // 0.1 s da hali ham oldinga qarab turibdi va tezligi pasaygan
    expect(Math.abs(s.heading)).toBeLessThan(1)
    expect(s.speed).toBeLessThan(top)
    expect(s.speed).toBeGreaterThan(0)
    run(s, 1.6, { dirZ: -1, sprint: true })
    expect(Math.abs(Math.abs(s.heading) - Math.PI)).toBeLessThan(0.05)
    expect(s.speed).toBeGreaterThan(P.runSpeed)
  })

  it('aylanish inersiyasi: tez yugurganda burilish radiusi katta', () => {
    const slow = fresh()
    const fast = fresh()
    run(fast, 3, { dirZ: 1, sprint: true })
    const h0 = fast.heading
    stepMovement(slow, { dirX: 1, dirZ: 0, sprint: false, hasBall: false }, P, DT)
    stepMovement(fast, { dirX: 1, dirZ: 0, sprint: true, hasBall: false }, P, DT)
    expect(Math.abs(slow.heading)).toBeGreaterThan(Math.abs(fast.heading - h0) * 2)
  })

  it('to\'qnashuv: ustun orqali o\'tib bo\'lmaydi, maydon chegarasidan chiqib bo\'lmaydi', () => {
    const s: MoveState = { x: 0, z: -1, heading: 0, speed: 6 }
    const post = { x: 0, z: 0, r: 0.06 }
    const bounds = { minX: -5, maxX: 5, minZ: -5, maxZ: 5 }
    for (let i = 0; i < 120; i++) {
      stepMovement(s, { dirX: 0, dirZ: 1, sprint: false, hasBall: false }, P, DT)
      resolveCollisions(s, P.radius, [post], bounds)
      expect(Math.hypot(s.x - post.x, s.z - post.z)).toBeGreaterThanOrEqual(P.radius + post.r - 1e-6)
    }
    const t: MoveState = { x: 4.9, z: 0, heading: Math.PI / 2, speed: 8 }
    for (let i = 0; i < 60; i++) {
      stepMovement(t, { dirX: 1, dirZ: 0, sprint: true, hasBall: false }, P, DT)
      resolveCollisions(t, P.radius, [], bounds)
    }
    expect(t.x).toBeLessThanOrEqual(5)
  })
})

describe('oyoq IK', () => {
  it('yechim to\'piqni aynan nishonga olib boradi', () => {
    for (const [f, d] of [
      [0.236, 0.63],
      [0.4, 0.5],
      [-0.2, 0.7],
      [0, 0.8],
    ]) {
      const sol = solveLeg(f, d)
      expect(sol.reachable).toBe(true)
      expect(sol.knee).toBeGreaterThanOrEqual(0)
      const end = legEndpoint(sol.hip, sol.knee)
      expect(end.forward).toBeCloseTo(f, 4)
      expect(end.down).toBeCloseTo(d, 4)
    }
  })

  it('yetib bo\'lmaydigan nishonda oyoq to\'liq cho\'ziladi (sinmaydi)', () => {
    const sol = solveLeg(1.5, 0.5)
    expect(sol.reachable).toBe(false)
    expect(sol.knee).toBeLessThan(0.25)
    expect(Number.isFinite(sol.hip)).toBe(true)
  })
})
