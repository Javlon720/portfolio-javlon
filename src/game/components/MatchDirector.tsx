'use client'

import { useMemo, useRef } from 'react'
import { useAfterPhysicsStep, useBeforePhysicsStep } from '@react-three/rapier'
import { gameConfig } from '@/config/game.config'
import { makeAnim } from '@/game/animations/pose'
import { audio } from '@/game/audio/AudioManager'
import { placeBall, readBall, stepBallControl, stepBallForces } from '@/game/ball/ballSystem'
import { markBeaten, resumeKeeper } from '@/game/goalkeeper/ai'
import { applyKeeperTransform, heldBallPosition, resetKeeper, stepKeeperSystem, throwBallToPlayer } from '@/game/goalkeeper/keeperSystem'
import { damp, smoothstep } from '@/game/physics/math'
import { crossedGoalLine, insideGoal } from '@/game/physics/world'
import { applyPlayerTransform, placePlayer, stepPlayer } from '@/game/player/playerSystem'
import { ReplayRecorder, type ReplayFrame } from '@/game/replay/recorder'
import { resetEffects, rt } from '@/game/state/runtime'
import { useGame } from '@/game/state/store'
import type { Phase, ShotType } from '@/types/game'

/* O'yin rejissyori. Render'dan mustaqil, belgilangan fizika qadamida ishlaydi va tizimlarni
   aniq tartibda chaqiradi:

     qadamdan oldin:  bosqich almashuvi → o'yinchi → to'p nazorati/zarba → darvozabon AI → to'p kuchlari
     qadamdan keyin:  to'p holatini o'qish → qoidalar (gol / to'p chiqdi) → replay yozuvi → tomoshabinlar

   Bosqichlar oqimi:  intro → walk → play → goal → replay → transition → portfolio */

const cfg = gameConfig
const STEP = cfg.physics.fixedStep
const FPS = 1 / STEP
const SHOT_TYPES: ShotType[] = ['ground', 'power', 'chip', 'lob']

/* Replay kadri tarkibi */
const V = {
  ballX: 0, ballY: 1, ballZ: 2,
  playerX: 3, playerZ: 4, playerSpeed: 5,
  kick: 6, kickType: 7, celebrate: 8, footW: 9, footX: 10, footY: 11, footZ: 12,
  keeperX: 13, keeperLift: 14, keeperZ: 15, keeperSpeed: 16, keeperReach: 17, keeperCrouch: 18, keeperAir: 19, keeperHold: 20,
  COUNT: 21,
} as const
const A = { heading: 0, stride: 1, keeperRoll: 2, keeperStride: 3, COUNT: 4 } as const

const zero = { x: 0, y: 0, z: 0 }
const tmpPos = { x: 0, y: 0, z: 0 }
const tmpQuat = { x: 0, y: 0, z: 0, w: 1 }

export function MatchDirector() {
  const L = useRef({
    prev: 'loading' as Phase,
    /** Joriy bosqichda o'tgan haqiqiy vaqt (sekin kadrdan qat'i nazar) */
    t: 0,
    recAcc: 0,
    recording: true,
    framesAfterGoal: 0,
    postGoal: 0,
    /** Yangi to'p berilguncha qolgan vaqt (to'p o'yindan chiqqanda); −1 = kutilmayapti */
    resetIn: -1,
    countedKick: -10,
    netArmed: true,
  }).current
  const recorder = useMemo(() => new ReplayRecorder(Math.round(FPS * 5), { values: V.COUNT, angles: A.COUNT, quats: 1 }), [])
  const sample = useMemo(() => recorder.createFrame(), [recorder])

  /* ------------------------------------------------------ yordamchilar */

  const newMatch = (playerX: number) => {
    resetEffects()
    placePlayer(playerX, 0, Math.PI / 2)
    rt.camera.yaw = Math.PI / 2
    rt.camera.pitch = 0.35
    placeBall(playerX + 0.9, 0, cfg)
    resetKeeper(cfg)
    Object.assign(rt.anim, makeAnim())
    recorder.clear()
    L.recording = true
    L.recAcc = 0
    L.resetIn = -1
    L.netArmed = true
    rt.fx.net.at = -10
    useGame.getState().newMatch()
    applyPlayerTransform(true)
    applyKeeperTransform(rt.keeper)
  }

  /** Urinish gol bilan tugamadi: darvozabon yordamini bir marta oshiradi */
  const missed = () => {
    if (rt.ball.lastKickAt === L.countedKick) return
    L.countedKick = rt.ball.lastKickAt
    rt.keeper.misses++
  }

  const enter = (phase: Phase, prev: Phase) => {
    switch (phase) {
      case 'intro':
        newMatch(0)
        break
      case 'play':
        // Kirishdan keyin o'yinchi o'zi yurib kelgan joyidan davom etadi; qayta o'ynashda — yangi o'yin
        if (prev !== 'walk') newMatch(cfg.match.restartX)
        break
      case 'goal':
        rt.fx.timeScale = cfg.match.slowMoScale
        rt.fx.cheer = 1
        rt.fx.crowd = 1
        rt.fx.shake = 0.65
        rt.shot.button = null
        rt.shot.charge = 0
        rt.shot.pending = null
        rt.shot.queued = null
        markBeaten(rt.keeper)
        L.postGoal = 0
        L.framesAfterGoal = 0
        audio.goal()
        break
      case 'replay': {
        const end = recorder.length - 1
        const goalIndex = end - L.framesAfterGoal
        rt.replay.end = end
        rt.replay.start = Math.max(0, goalIndex - cfg.match.replaySeconds * FPS)
        rt.replay.cursor = rt.replay.start
        rt.fx.timeScale = 1
        rt.fx.cheer = 0
        rt.ball.held = false
        rt.bodies.ball?.setGravityScale(0, true)
        break
      }
      case 'transition':
        break
      case 'portfolio':
        // Stadion portfolio foniga aylanadi: o'yinchi markazda, to'p oyoq ostida
        resetEffects()
        placePlayer(0, 0, 0)
        resetKeeper(cfg)
        Object.assign(rt.anim, makeAnim())
        rt.bodies.ball?.setGravityScale(1, true)
        recorder.clear()
        applyPlayerTransform(true)
        applyKeeperTransform(rt.keeper)
        break
    }
  }

  const writeFrame = (f: ReplayFrame) => {
    const p = rt.player
    const a = rt.anim
    const k = rt.keeper
    const ka = rt.keeperAnim
    const v = f.values
    v[V.ballX] = rt.ball.p.x
    v[V.ballY] = rt.ball.p.y
    v[V.ballZ] = rt.ball.p.z
    v[V.playerX] = p.x
    v[V.playerZ] = p.z
    v[V.playerSpeed] = p.speed
    v[V.kick] = a.kick
    v[V.kickType] = SHOT_TYPES.indexOf(a.kickType)
    v[V.celebrate] = a.celebrate
    v[V.footW] = a.footWeight
    v[V.footX] = a.footTarget.x
    v[V.footY] = a.footTarget.y
    v[V.footZ] = a.footTarget.z
    v[V.keeperX] = k.x
    v[V.keeperLift] = k.lift
    v[V.keeperZ] = k.z
    v[V.keeperSpeed] = ka.speed
    v[V.keeperReach] = k.reach
    v[V.keeperCrouch] = k.crouch
    v[V.keeperAir] = ka.air
    v[V.keeperHold] = ka.hold
    f.angles[A.heading] = p.heading
    f.angles[A.stride] = p.stride
    f.angles[A.keeperRoll] = k.roll
    f.angles[A.keeperStride] = ka.phase
    const q = rt.bodies.ball?.rotation()
    f.quats[0] = q?.x ?? 0
    f.quats[1] = q?.y ?? 0
    f.quats[2] = q?.z ?? 0
    f.quats[3] = q?.w ?? 1
  }

  /** Takror: yozib olingan kadrlarni sekinlashtirib, jismlar va animatsiyaga qo'llaydi */
  const stepReplay = () => {
    rt.replay.cursor = Math.min(rt.replay.end, rt.replay.cursor + cfg.match.replaySpeed)
    const f = recorder.sample(rt.replay.cursor, sample)
    const v = f.values
    const p = rt.player
    const a = rt.anim
    const k = rt.keeper
    const ka = rt.keeperAnim
    p.x = v[V.playerX]
    p.z = v[V.playerZ]
    p.speed = v[V.playerSpeed]
    p.heading = f.angles[A.heading]
    p.stride = f.angles[A.stride]
    a.speed = p.speed
    a.phase = p.stride
    // Zarba progressi 1 → 0 ga "sakrashi" interpolyatsiyada teskari harakat bermasligi uchun
    a.kick = v[V.kick] > 0.02 ? v[V.kick] : 0
    a.kickType = SHOT_TYPES[Math.round(v[V.kickType])] ?? 'ground'
    a.celebrate = v[V.celebrate]
    a.footWeight = v[V.footW]
    a.footTarget.x = v[V.footX]
    a.footTarget.y = v[V.footY]
    a.footTarget.z = v[V.footZ]
    k.x = v[V.keeperX]
    k.lift = v[V.keeperLift]
    k.z = v[V.keeperZ]
    k.roll = f.angles[A.keeperRoll]
    k.reach = v[V.keeperReach]
    k.crouch = v[V.keeperCrouch]
    ka.speed = v[V.keeperSpeed]
    ka.reach = k.reach
    ka.crouch = k.crouch
    ka.air = v[V.keeperAir]
    ka.hold = v[V.keeperHold]
    ka.phase = f.angles[A.keeperStride]
    ka.dejected = 0

    const ball = rt.bodies.ball
    if (ball) {
      tmpPos.x = v[V.ballX]
      tmpPos.y = v[V.ballY]
      tmpPos.z = v[V.ballZ]
      tmpQuat.x = f.quats[0]
      tmpQuat.y = f.quats[1]
      tmpQuat.z = f.quats[2]
      tmpQuat.w = f.quats[3]
      ball.setTranslation(tmpPos, true)
      ball.setRotation(tmpQuat, true)
      ball.setLinvel(zero, true)
      ball.setAngvel(zero, true)
    }
    applyPlayerTransform()
    applyKeeperTransform(k)
    if (rt.replay.cursor >= rt.replay.end) useGame.getState().setPhase('transition')
  }

  /* --------------------------------------------------- qadamdan oldin */
  useBeforePhysicsStep(() => {
    const store = useGame.getState()
    const phase = store.phase
    if (phase !== L.prev) {
      enter(phase, L.prev)
      L.prev = phase
      L.t = 0
    }
    L.t += STEP
    const dt = STEP * rt.fx.timeScale
    rt.time += dt
    rt.fx.shake *= Math.exp(-STEP * 2.6)
    rt.fx.mood = damp(rt.fx.mood, phase === 'portfolio' ? 1 : 0, 1.3, STEP)

    if (phase === 'replay') return stepReplay()

    // Gol nishonlanishi: sekin kadr → o'yinchi tribunaga qarab yuguradi → qo'llar tepada
    let auto: { x: number; z: number } | undefined
    if (phase === 'goal') {
      if (L.t > cfg.match.slowMoSeconds) rt.fx.timeScale = Math.min(1, rt.fx.timeScale + STEP * 3)
      rt.anim.celebrate = damp(rt.anim.celebrate, L.t > 0.5 ? 1 : 0, 6, STEP)
      if (L.t > 0.7 && L.t < 2.3) auto = { x: -0.3, z: (rt.player.z >= 0 ? 1 : -1) * 0.6 }
      if (L.t > cfg.match.celebrationSeconds) store.setPhase('replay')
    }

    stepPlayer(dt, phase, cfg, auto)

    const ballEvent = stepBallControl(dt, phase, cfg, Math.random)
    if (ballEvent?.kind === 'kick') {
      store.shotTaken(ballEvent.type)
      audio.kick(0.4 + 0.6 * ballEvent.power)
      rt.fx.crowd = Math.max(rt.fx.crowd, 0.7)
    }

    const keeperEvent = stepKeeperSystem(dt, phase, cfg, Math.random)
    if (keeperEvent?.kind === 'save') {
      store.say(keeperEvent.result === 'catch' ? 'Saved!' : 'What a save!')
      audio.save()
      rt.fx.crowd = Math.max(rt.fx.crowd, 0.65)
      missed()
    } else if (keeperEvent?.kind === 'release') {
      // Darvozabon to'pni o'yinchiga qaytaradi — o'yin davom etadi
      throwBallToPlayer(cfg)
      resumeKeeper(rt.keeper)
    }

    stepBallForces(dt, cfg, rt.ball.held ? heldBallPosition() : null)

    // To'p o'yindan chiqqan: biroz kutib, o'yinchi oyog'i oldiga yangi to'p beriladi
    if (L.resetIn >= 0 && phase === 'play') {
      L.resetIn -= dt
      if (L.resetIn < 0) {
        // O'yinchi darvozaga juda yaqin bo'lsa, yangi to'p jarima maydoni chetiga tashlanadi
        // (aks holda darvozabon uni darhol olib qo'yadi)
        const close = rt.player.x > cfg.pitch.goalX - 15
        if (close) placeBall(cfg.pitch.goalX - 19, rt.player.z * 0.5, cfg)
        else placeBall(rt.player.x + Math.sin(rt.player.heading) * 0.9, rt.player.z + Math.cos(rt.player.heading) * 0.9, cfg)
        resumeKeeper(rt.keeper)
      }
    }

    if (phase === 'portfolio') {
      // Portfolio pozasi: to'p o'ng oyoq ostida
      const ball = rt.bodies.ball
      if (ball) {
        tmpPos.x = rt.player.x + 0.1
        tmpPos.y = cfg.ball.radius
        tmpPos.z = rt.player.z + 0.3
        ball.setTranslation(tmpPos, false)
        ball.setLinvel(zero, false)
        ball.setAngvel(zero, false)
      }
    }
    if (phase === 'walk' && rt.player.x >= cfg.match.handoverX) store.setPhase('play')
    if (phase === 'transition' && L.t > cfg.match.transitionSeconds) store.setPhase('portfolio')

    applyPlayerTransform()
  })

  /* --------------------------------------------------- qadamdan keyin */
  useAfterPhysicsStep(() => {
    readBall()
    const phase = L.prev
    const store = useGame.getState()
    const b = rt.ball.p
    const { goalX, goalHalfWidth, goalDepth, width } = cfg.pitch
    const dt = STEP * rt.fx.timeScale

    // --- To'rga urilish (vizual effekt uchun)
    if (insideGoal(cfg, b.x, b.y, b.z)) {
      const speed = Math.hypot(rt.ball.v.x, rt.ball.v.y, rt.ball.v.z)
      if (L.netArmed && (b.x > goalX + goalDepth - 0.35 || speed > 4)) {
        L.netArmed = false
        rt.fx.net.y = b.y
        rt.fx.net.z = b.z
        rt.fx.net.at = rt.time
        rt.fx.net.power = Math.min(0.85, 0.2 + speed / 30)
      }
    } else {
      L.netArmed = true
    }

    if (phase === 'play') {
      // --- GOL: sensor bilan kesishish (Rapier to'qnashuv hodisasi) VA to'p chiziqni to'liq kesib o'tgan
      if (rt.ball.inSensor && !rt.ball.held && crossedGoalLine(cfg, b.x, b.y, b.z)) {
        store.scored()
      } else if (L.resetIn < 0 && !rt.ball.held) {
        // --- To'p o'yindan chiqdi
        const behindLine = b.x > goalX + 0.5 && !insideGoal(cfg, b.x, b.y, b.z)
        const out = behindLine || b.x < -goalX - 1.5 || Math.abs(b.z) > width / 2 + 1.8
        if (out) {
          store.say(behindLine ? (Math.abs(b.z) < goalHalfWidth ? 'Over the bar!' : 'Wide!') : 'Out of play')
          missed()
          L.resetIn = 0.9
        }
      }
    }

    // --- Replay yozuvi: simulyatsiya vaqtida bir tekis (sekin kadrda kamroq kadr)
    if (L.recording && (phase === 'play' || phase === 'goal')) {
      if (phase === 'goal') {
        L.postGoal += dt
        if (L.postGoal > 0.55) L.recording = false
      }
      L.recAcc += dt
      while (L.recAcc >= STEP) {
        L.recAcc -= STEP
        writeFrame(recorder.next())
        if (phase === 'goal') L.framesAfterGoal++
      }
    }

    // --- Tomoshabinlar hayajoni
    let crowd = 0.14
    if (phase === 'play') {
      const dist = Math.hypot(goalX - rt.player.x, rt.player.z)
      crowd = 0.24 + 0.2 * smoothstep(38, 12, dist)
      if (rt.shot.button) crowd += 0.12
      if (rt.time - rt.ball.lastKickAt < 1.5) crowd = 0.8
    } else if (phase === 'goal') crowd = 1
    else if (phase === 'replay' || phase === 'transition') crowd = 0.6
    else if (phase === 'intro' || phase === 'walk') crowd = 0.32
    rt.fx.crowd = damp(rt.fx.crowd, crowd, crowd > rt.fx.crowd ? 6 : 0.9, STEP)
    if (phase !== 'goal' && phase !== 'replay' && phase !== 'transition') rt.fx.cheer = damp(rt.fx.cheer, 0, 2.2, STEP)
  })

  return null
}
