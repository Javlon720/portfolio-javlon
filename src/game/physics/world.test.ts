import RAPIER from '@dimforge/rapier3d-compat'
import { beforeAll, describe, expect, it } from 'vitest'
import { gameConfig as cfg } from '@/config/game.config'
import { solveShot } from '@/game/ball/shots'
import type { Vec3 } from '@/types/game'
import { applyBallForces } from './ballistics'
import { crossedGoalLine, goalColliders, insideGoal, pitchColliders, type ColliderSpec } from './world'

/* Haqiqiy Rapier dvigatelida integratsion testlar: o'yindagi bilan aynan bir xil kollayderlar,
   bir xil qadam (1/60) va bir xil to'p kuchlari. Render yo'q — faqat fizika. */

const DT = cfg.physics.fixedStep
const R = cfg.ball.radius
const GOAL = cfg.pitch.goalX

beforeAll(async () => {
  await RAPIER.init()
})

function addCollider(world: RAPIER.World, spec: ColliderSpec) {
  const desc =
    spec.shape === 'box'
      ? RAPIER.ColliderDesc.cuboid(spec.size[0], spec.size[1], spec.size[2])
      : RAPIER.ColliderDesc.cylinder(spec.size[0], spec.size[1])
  desc.setTranslation(...spec.position).setRestitution(spec.restitution).setFriction(spec.friction)
  if (spec.rotation) {
    const [x, y, z] = spec.rotation
    // Faqat X o'qi atrofida burish ishlatiladi (to'sin)
    expect(y).toBe(0)
    expect(z).toBe(0)
    desc.setRotation({ x: Math.sin(x / 2), y: 0, z: 0, w: Math.cos(x / 2) })
  }
  if (spec.sensor) desc.setSensor(true).setActiveEvents(RAPIER.ActiveEvents.COLLISION_EVENTS)
  return world.createCollider(desc)
}

interface Sim {
  world: RAPIER.World
  ball: RAPIER.RigidBody
  /** Simulyatsiyani yuritadi; har qadamda `each` chaqiriladi */
  run: (seconds: number, each?: (p: Vec3, v: Vec3, t: number) => void) => void
  sensorHit: () => boolean
  maxX: () => number
}

function createSim(start: Vec3, velocity: Vec3, spin: Vec3 = { x: 0, y: 0, z: 0 }, extra: ColliderSpec[] = []): Sim {
  const world = new RAPIER.World({ x: 0, y: -cfg.physics.gravity, z: 0 })
  world.timestep = DT
  let sensorHandle = -1
  for (const spec of [...pitchColliders(cfg), ...goalColliders(cfg, 1), ...extra]) {
    const c = addCollider(world, spec)
    if (spec.role === 'goalSensor') sensorHandle = c.handle
  }
  const ball = world.createRigidBody(
    RAPIER.RigidBodyDesc.dynamic().setTranslation(start.x, start.y, start.z).setCcdEnabled(true).setCanSleep(false),
  )
  world.createCollider(
    RAPIER.ColliderDesc.ball(R).setMass(cfg.ball.mass).setRestitution(cfg.ball.restitution).setFriction(cfg.ball.friction),
    ball,
  )
  ball.setLinvel(velocity, true)
  ball.setAngvel(spin, true)

  const queue = new RAPIER.EventQueue(true)
  let hit = false
  let maxX = start.x
  return {
    world,
    ball,
    run(seconds, each) {
      for (let t = 0; t < seconds; t += DT) {
        const p = ball.translation()
        applyBallForces(ball, cfg.ball, DT, insideGoal(cfg, p.x, p.y, p.z))
        world.step(queue)
        queue.drainCollisionEvents((a, b, started) => {
          if (started && (a === sensorHandle || b === sensorHandle)) hit = true
        })
        const q = ball.translation()
        maxX = Math.max(maxX, q.x)
        each?.(q, ball.linvel(), t)
      }
    },
    sensorHit: () => hit,
    maxX: () => maxX,
  }
}

const AIM = Math.PI / 2
const exact = () => 0.5

describe('to\'p va yer', () => {
  it('tushgan to\'p sakraydi va har safar pastroq ko\'tariladi', () => {
    const sim = createSim({ x: 0, y: 2, z: 0 }, { x: 0, y: 0, z: 0 })
    const peaks: number[] = []
    let prevVy = 0
    sim.run(4, (p, v) => {
      if (prevVy > 0 && v.y <= 0) peaks.push(p.y)
      prevVy = v.y
    })
    expect(peaks.length).toBeGreaterThanOrEqual(2)
    expect(peaks[0]).toBeGreaterThan(0.35)
    expect(peaks[0]).toBeLessThan(1.3)
    expect(peaks[1]).toBeLessThan(peaks[0])
  })

  it('yerda dumalayotgan to\'p ishqalanish tufayli to\'xtaydi', () => {
    const sim = createSim({ x: 0, y: R, z: 0 }, { x: 8, y: 0, z: 0 })
    let speed = 8
    sim.run(12, (_, v) => (speed = Math.hypot(v.x, v.z)))
    expect(speed).toBeLessThan(0.05)
    expect(sim.maxX()).toBeGreaterThan(10)
    expect(sim.maxX()).toBeLessThan(40)
  })
})

describe('darvoza: ustun, to\'sin, to\'r', () => {
  it('ustunga tekkan to\'p qaytadi (ichkariga o\'tmaydi)', () => {
    const sim = createSim({ x: GOAL - 1.2, y: 1, z: cfg.pitch.goalHalfWidth }, { x: 16, y: 0.3, z: 0 })
    let minVx = Infinity
    sim.run(1, (_, v) => (minVx = Math.min(minVx, v.x)))
    expect(minVx).toBeLessThan(-3)
    expect(sim.sensorHit()).toBe(false)
  })

  it('to\'singa tekkan to\'p qaytadi', () => {
    const sim = createSim({ x: GOAL - 1.2, y: cfg.pitch.goalHeight + 0.02, z: 0.5 }, { x: 16, y: 0.75, z: 0 })
    let minVx = Infinity
    sim.run(1, (_, v) => (minVx = Math.min(minVx, v.x)))
    expect(minVx).toBeLessThan(-2)
    expect(sim.sensorHit()).toBe(false)
  })

  it('ustun ichkarisidan o\'tgan zarba — gol; to\'p to\'rda qoladi', () => {
    const sim = createSim({ x: GOAL - 14, y: R, z: 2.9 }, { x: 22, y: 2.5, z: 0 })
    let last: Vec3 = { x: 0, y: 0, z: 0 }
    let lastSpeed = 99
    sim.run(3, (p, v) => {
      last = { ...p }
      lastSpeed = Math.hypot(v.x, v.y, v.z)
    })
    expect(sim.sensorHit()).toBe(true)
    expect(crossedGoalLine(cfg, last.x, last.y, last.z)).toBe(true)
    // To'r to'pni ushlab qoladi: qaytib chiqmaydi va tinchlanadi
    expect(lastSpeed).toBeLessThan(0.6)
  })

  it('eng kuchli zarba ham to\'rni teshib o\'tmaydi (CCD)', () => {
    const power = solveShot({ button: 'shoot', charge: 1, aimYaw: AIM, curl: 0, rng: exact }, cfg.shots)
    const sim = createSim({ x: GOAL - 6, y: R, z: 0 }, power.velocity, power.spin)
    sim.run(2)
    expect(sim.sensorHit()).toBe(true)
    expect(sim.maxX()).toBeLessThan(GOAL + cfg.pitch.goalDepth + 0.25)
  })

  it('darvoza yonidan va ustidan o\'tgan zarba gol emas', () => {
    const wide = createSim({ x: GOAL - 12, y: R, z: 4.4 }, { x: 22, y: 2, z: 0 })
    wide.run(2)
    expect(wide.sensorHit()).toBe(false)
    const over = createSim({ x: GOAL - 12, y: R, z: 0 }, { x: 20, y: 9, z: 0 })
    over.run(2)
    expect(over.sensorHit()).toBe(false)
  })
})

describe('zarba turlari haqiqiy fizikada', () => {
  it('past zarba darvozaga past balandlikda kiradi', () => {
    const shot = solveShot({ button: 'shoot', charge: 0.35, aimYaw: AIM, curl: 0, rng: exact }, cfg.shots)
    const sim = createSim({ x: GOAL - 16, y: R, z: 1.5 }, shot.velocity, shot.spin)
    let apex = 0
    sim.run(3, (p) => (apex = Math.max(apex, p.y)))
    expect(sim.sensorHit()).toBe(true)
    expect(apex).toBeLessThan(1.2)
  })

  it('chip: 5 m oldinga chiqqan darvozabon (2.6 m to\'siq) ustidan oshib, gol bo\'ladi', () => {
    // Darvozabon o'rnida qo'llari ko'tarilgan balandlikdagi to'siq
    const keeperWall: ColliderSpec = {
      id: 'keeper',
      role: 'wall',
      shape: 'box',
      size: [0.3, 1.3, 0.45],
      position: [GOAL - 5, 1.3, 0],
      restitution: 0.2,
      friction: 0.5,
    }
    let goals = 0
    for (const dist of [14, 16, 18]) {
      for (const charge of [0.3, 0.5, 0.7, 0.9]) {
        const chip = solveShot({ button: 'chip', charge, aimYaw: AIM, curl: 0, rng: exact }, cfg.shots)
        const sim = createSim({ x: GOAL - dist, y: R, z: 0 }, chip.velocity, chip.spin, [keeperWall])
        sim.run(3.5)
        if (sim.sensorHit()) goals++
      }
    }
    expect(goals).toBeGreaterThanOrEqual(2)
  })

  it('xuddi shu masofadan past zarba esa o\'sha to\'siqqa uriladi', () => {
    const keeperWall: ColliderSpec = { id: 'keeper', role: 'wall', shape: 'box', size: [0.3, 1.3, 0.45], position: [GOAL - 5, 1.3, 0], restitution: 0.2, friction: 0.5 }
    const shot = solveShot({ button: 'shoot', charge: 0.4, aimYaw: AIM, curl: 0, rng: exact }, cfg.shots)
    const sim = createSim({ x: GOAL - 16, y: R, z: 0 }, shot.velocity, shot.spin, [keeperWall])
    sim.run(3)
    expect(sim.sensorHit()).toBe(false)
  })

  it('kurl bilan zarba to\'g\'ri chiziqdan og\'adi', () => {
    const curved = solveShot({ button: 'shoot', charge: 0.55, aimYaw: AIM, curl: 1, rng: exact }, cfg.shots)
    const sim = createSim({ x: 20, y: R, z: 0 }, curved.velocity, curved.spin)
    let z = 0
    sim.run(0.9, (p) => (z = p.z))
    expect(z).toBeGreaterThan(0.4)
  })

  it('fizika barqaror: 20 soniyalik simulyatsiyada to\'p maydondan chiqib ketmaydi va NaN bo\'lmaydi', () => {
    const lob = solveShot({ button: 'lob', charge: 1, aimYaw: 0.4, curl: -1, rng: exact }, cfg.shots)
    const sim = createSim({ x: 0, y: R, z: 0 }, lob.velocity, lob.spin)
    let ok = true
    sim.run(20, (p) => {
      if (!Number.isFinite(p.x + p.y + p.z) || p.y < -0.5 || Math.abs(p.x) > 60 || Math.abs(p.z) > 40) ok = false
    })
    expect(ok).toBe(true)
  })
})
