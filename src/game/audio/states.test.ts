import { describe, expect, it } from 'vitest'
import { ReplayRecorder } from '@/game/replay/recorder'
import { audioStatesForPhase, audioTransition, type AudioState } from './states'

/** Bosqichlar ketma-ketligini o'tkazib, bajarilgan amallarni sanaydi */
function play(phases: Parameters<typeof audioStatesForPhase>[0][]) {
  let state: AudioState = 'IDLE'
  const actions: string[] = []
  for (const phase of phases) {
    for (const next of audioStatesForPhase(phase, state)) {
      const result = audioTransition(state, next)
      if (result) {
        actions.push(...result)
        state = next
      }
    }
  }
  return { state, actions }
}
const count = (list: string[], item: string) => list.filter((x) => x === item).length

describe('ovoz holat mashinasi', () => {
  it('to\'liq o\'yin: hushtak bir marta, shovqin yonadi va o\'chadi, musiqa o\'yindan keyin boshlanadi', () => {
    const { state, actions } = play(['loading', 'intro', 'walk', 'play', 'goal', 'replay', 'transition', 'portfolio'])
    expect(state).toBe('PORTFOLIO_EXPLORING')
    expect(count(actions, 'whistle')).toBe(1)
    expect(count(actions, 'ambienceIn')).toBe(1)
    expect(count(actions, 'ambienceOut')).toBe(1)
    expect(count(actions, 'musicIn')).toBe(1)
    expect(actions.indexOf('musicIn')).toBeGreaterThan(actions.indexOf('whistle'))
  })

  it('o\'yin davomida bosqichlar almashsa ham hushtak takrorlanmaydi', () => {
    const { actions } = play(['walk', 'play', 'goal', 'replay', 'play', 'play', 'goal'])
    expect(count(actions, 'whistle')).toBe(1)
  })

  it('portfolio ko\'rilayotganda (skroll, bo\'lim almashishi) musiqa qayta boshlanmaydi', () => {
    const { actions } = play(['walk', 'play', 'transition', 'portfolio', 'portfolio', 'portfolio'])
    expect(count(actions, 'musicIn')).toBe(1)
    expect(audioTransition('PORTFOLIO_EXPLORING', 'PORTFOLIO_EXPLORING')).toBeNull()
  })

  it('Skip: kirishdan to\'g\'ridan-to\'g\'ri portfolioga — hushtaksiz, musiqa boshlanadi', () => {
    const { state, actions } = play(['intro', 'portfolio'])
    expect(state).toBe('PORTFOLIO_EXPLORING')
    expect(count(actions, 'whistle')).toBe(0)
    expect(count(actions, 'musicIn')).toBe(1)
  })

  it('qayta o\'ynash: musiqa so\'nadi, yangi o\'yin uchun yana bitta hushtak', () => {
    const { actions } = play(['walk', 'play', 'transition', 'portfolio', 'play', 'goal', 'transition', 'portfolio'])
    expect(count(actions, 'whistle')).toBe(2)
    expect(count(actions, 'musicOut')).toBe(2)
    expect(count(actions, 'musicIn')).toBe(2)
  })

  it('noto\'g\'ri o\'tishlar rad etiladi', () => {
    expect(audioTransition('IDLE', 'MATCH_RUNNING')).toBeNull()
    expect(audioTransition('MATCH_RUNNING', 'PORTFOLIO_EXPLORING')).toBeNull()
  })
})

describe('replay buferi', () => {
  it('halqasimon: sig\'imdan oshganda eng eski kadrlar o\'chadi', () => {
    const rec = new ReplayRecorder(4, { values: 1, angles: 1, quats: 1 })
    for (let i = 0; i < 6; i++) {
      const f = rec.next()
      f.values[0] = i
      f.angles[0] = 0
      f.quats.set([0, 0, 0, 1])
    }
    expect(rec.length).toBe(4)
    const out = rec.createFrame()
    expect(rec.sample(0, out).values[0]).toBe(2)
    expect(rec.sample(3, out).values[0]).toBe(5)
    expect(rec.sample(1.5, out).values[0]).toBeCloseTo(3.5)
  })

  it('burchaklar eng qisqa yoy bo\'ylab interpolyatsiya qilinadi', () => {
    const rec = new ReplayRecorder(2, { values: 0, angles: 1, quats: 0 })
    rec.next().angles[0] = Math.PI - 0.1
    rec.next().angles[0] = -Math.PI + 0.1
    const mid = rec.sample(0.5, rec.createFrame()).angles[0]
    expect(Math.abs(Math.abs(mid) - Math.PI)).toBeLessThan(1e-5)
  })
})
