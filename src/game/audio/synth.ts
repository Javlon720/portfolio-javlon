/* Sintez qilingan zaxira ovozlar. Loyihada litsenziyali audio fayllar berilmaguncha
   (game.config.ts → audio.sources) shular ishlatiladi: hech narsa yuklab olinmaydi,
   hammasi Web Audio API'da hosil qilinadi.
   Sozlanadigan raqamlar: src/config/audio.sources.ts → synthSounds. */

import { synthSounds as S } from '@/config/audio.sources'

/** Oq shovqin buferi; boshi va oxiri bir-biriga silliq ulanadi (uzluksiz aylanish uchun) */
export function makeNoiseBuffer(ctx: BaseAudioContext, seconds: number, color: 'white' | 'pink' = 'pink') {
  const length = Math.floor(ctx.sampleRate * seconds)
  const buffer = ctx.createBuffer(2, length, ctx.sampleRate)
  const blend = Math.floor(ctx.sampleRate * 0.6)
  for (let ch = 0; ch < 2; ch++) {
    const data = buffer.getChannelData(ch)
    let b0 = 0
    let b1 = 0
    let b2 = 0
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1
      if (color === 'white') {
        data[i] = white
      } else {
        // Pushti shovqin (Paul Kellet filtri, soddalashtirilgan)
        b0 = 0.99765 * b0 + white * 0.099046
        b1 = 0.963 * b1 + white * 0.2965164
        b2 = 0.57 * b2 + white * 1.0526913
        data[i] = (b0 + b1 + b2 + white * 0.1848) * 0.22
      }
    }
    // Oxirgi qismni boshiga qo'shib yuboramiz — halqa tikuvi eshitilmaydi
    for (let i = 0; i < blend; i++) {
      const f = i / blend
      data[i] = data[i] * f + data[length - blend + i] * (1 - f)
    }
  }
  return buffer
}

export interface Voice {
  /** Chiqish tuguni */
  output: AudioNode
  /** Hayajon darajasi (0..1) — faqat stadion shovqini uchun */
  setIntensity?: (value: number) => void
  stop: () => void
}

/** Stadion shovqini: filtrlangan pushti shovqin + sekin "to'lqinlanish" */
export function createCrowdAmbience(ctx: AudioContext): Voice {
  const src = ctx.createBufferSource()
  src.buffer = makeNoiseBuffer(ctx, 9)
  src.loop = true
  // Halqa oxiridagi aralashtirilgan qism takrorlanmasligi uchun
  src.loopEnd = 9 - 0.6

  const band = ctx.createBiquadFilter()
  band.type = 'bandpass'
  band.frequency.value = S.crowd.centerHz
  band.Q.value = 0.45
  const high = ctx.createBiquadFilter()
  high.type = 'lowpass'
  high.frequency.value = S.crowd.lowpassHz

  const gain = ctx.createGain()
  gain.gain.value = S.crowd.volume
  // Olomon to'lqini: ikki sekin LFO turli tezlikda
  const lfos = [0.13, 0.31].map((rate, i) => {
    const lfo = ctx.createOscillator()
    const depth = ctx.createGain()
    lfo.frequency.value = rate
    depth.gain.value = i === 0 ? 0.12 : 120
    lfo.connect(depth)
    depth.connect(i === 0 ? gain.gain : band.frequency)
    lfo.start()
    return lfo
  })

  src.connect(band).connect(high).connect(gain)
  src.start()
  return {
    output: gain,
    setIntensity(value) {
      const t = ctx.currentTime
      // Hayajon oshganda shovqin balandroq va yorqinroq bo'ladi
      gain.gain.setTargetAtTime(0.4 + value * 0.75, t, 0.35)
      band.frequency.setTargetAtTime(560 + value * 520, t, 0.35)
      high.frequency.setTargetAtTime(2200 + value * 2600, t, 0.35)
    },
    stop() {
      src.stop()
      lfos.forEach((l) => l.stop())
    },
  }
}

/** Hakam hushtagi: ikki yaqin ton + shovqin, "no'xat" titrashi bilan */
export function playWhistleSynth(ctx: AudioContext, out: AudioNode) {
  const t = ctx.currentTime
  const { duration: d, volume: v } = S.whistle
  const env = ctx.createGain()
  env.gain.setValueAtTime(0.0001, t)
  env.gain.exponentialRampToValueAtTime(v, t + 0.03)
  env.gain.setValueAtTime(v, t + d - 0.18)
  env.gain.exponentialRampToValueAtTime(0.0001, t + d - 0.02)

  const trill = ctx.createOscillator()
  const trillDepth = ctx.createGain()
  trill.frequency.value = S.whistle.trillHz
  trillDepth.gain.value = 0.22
  trill.connect(trillDepth).connect(env.gain)

  const filter = ctx.createBiquadFilter()
  filter.type = 'bandpass'
  filter.frequency.value = 3150
  filter.Q.value = 6
  for (const f of S.whistle.tones) {
    const osc = ctx.createOscillator()
    osc.type = 'sine'
    osc.frequency.value = f
    osc.connect(filter)
    osc.start(t)
    osc.stop(t + d)
  }
  const noise = ctx.createBufferSource()
  noise.buffer = makeNoiseBuffer(ctx, d + 0.2, 'white')
  const noiseGain = ctx.createGain()
  noiseGain.gain.value = 0.35
  noise.connect(noiseGain).connect(filter)
  noise.start(t)
  noise.stop(t + d)

  filter.connect(env).connect(out)
  trill.start(t)
  trill.stop(t + d)
}

/** To'pga zarba: qisqa past "tup" + charm shapillashi */
export function playKickSynth(ctx: AudioContext, out: AudioNode, power: number) {
  const t = ctx.currentTime
  const osc = ctx.createOscillator()
  const gain = ctx.createGain()
  osc.frequency.setValueAtTime(S.kick.startHz, t)
  osc.frequency.exponentialRampToValueAtTime(S.kick.endHz, t + 0.14)
  gain.gain.setValueAtTime(S.kick.baseVolume + S.kick.powerVolume * power, t)
  gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.2)
  osc.connect(gain).connect(out)
  osc.start(t)
  osc.stop(t + 0.22)

  const snap = ctx.createBufferSource()
  snap.buffer = makeNoiseBuffer(ctx, 0.2, 'white')
  const snapFilter = ctx.createBiquadFilter()
  snapFilter.type = 'highpass'
  snapFilter.frequency.value = 1800
  const snapGain = ctx.createGain()
  snapGain.gain.setValueAtTime(0.12 + 0.25 * power, t)
  snapGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.06)
  snap.connect(snapFilter).connect(snapGain).connect(out)
  snap.start(t)
  snap.stop(t + 0.1)
}

/** Olomon reaksiyasi: gol (uzun, yorqin gurillash) yoki seyv ("o-o-oh") */
export function playCrowdSwell(ctx: AudioContext, out: AudioNode, kind: 'goal' | 'save') {
  const seconds = S[kind].duration
  const t = ctx.currentTime
  const src = ctx.createBufferSource()
  src.buffer = makeNoiseBuffer(ctx, seconds + 0.5)
  const band = ctx.createBiquadFilter()
  band.type = 'bandpass'
  band.Q.value = 0.5
  const gain = ctx.createGain()
  gain.gain.setValueAtTime(0.0001, t)
  if (kind === 'goal') {
    band.frequency.setValueAtTime(700, t)
    band.frequency.exponentialRampToValueAtTime(1500, t + 0.5)
    band.frequency.exponentialRampToValueAtTime(950, t + seconds)
    gain.gain.exponentialRampToValueAtTime(S.goal.volume, t + 0.3)
    gain.gain.setValueAtTime(S.goal.volume, t + seconds * 0.45)
  } else {
    band.frequency.setValueAtTime(900, t)
    band.frequency.exponentialRampToValueAtTime(420, t + seconds)
    gain.gain.exponentialRampToValueAtTime(S.save.volume, t + 0.12)
  }
  gain.gain.exponentialRampToValueAtTime(0.0001, t + seconds)
  src.connect(band).connect(gain).connect(out)
  src.start(t)
  src.stop(t + seconds + 0.2)

  if (kind === 'goal' && S.goal.boomVolume > 0) {
    // Past "bum" — gol lahzasi
    const boom = ctx.createOscillator()
    const boomGain = ctx.createGain()
    boom.frequency.setValueAtTime(110, t)
    boom.frequency.exponentialRampToValueAtTime(38, t + 0.6)
    boomGain.gain.setValueAtTime(S.goal.boomVolume, t)
    boomGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.8)
    boom.connect(boomGain).connect(out)
    boom.start(t)
    boom.stop(t + 0.85)
  }
}

/** Portfolio fon musiqasi (zaxira): sekin akkordlar va yumshoq arpedjio.
    Audio soatida oldindan rejalashtiriladi, shuning uchun skroll yoki bo'lim
    almashishi unga ta'sir qilmaydi. */
export function createAmbientMusic(ctx: AudioContext): Voice {
  const out = ctx.createGain()
  out.gain.value = 0.9
  const filter = ctx.createBiquadFilter()
  filter.type = 'lowpass'
  filter.frequency.value = S.music.lowpassHz
  filter.Q.value = 0.4

  // Yumshoq aks-sado
  const delay = ctx.createDelay(1)
  delay.delayTime.value = S.music.echoDelay
  const feedback = ctx.createGain()
  feedback.gain.value = S.music.echoFeedback
  filter.connect(out)
  filter.connect(delay)
  delay.connect(feedback).connect(delay)
  delay.connect(out)

  // Akkordlar va davomiylik — audio.sources.ts → synthSounds.music
  const chords = S.music.chords
  const BAR = S.music.barSeconds
  let next = ctx.currentTime + 0.1
  let index = 0

  const schedule = () => {
    while (next < ctx.currentTime + 2.5) {
      const chord = chords[index % chords.length]
      chord.forEach((freq, i) => {
        const osc = ctx.createOscillator()
        const gain = ctx.createGain()
        osc.type = i === 0 ? 'sine' : 'triangle'
        osc.frequency.value = freq
        osc.detune.value = (i % 2 ? 1 : -1) * 4
        const peak = i === 0 ? S.music.bassVolume : S.music.chordVolume
        gain.gain.setValueAtTime(0.0001, next)
        gain.gain.exponentialRampToValueAtTime(peak, next + 2.4)
        gain.gain.setValueAtTime(peak, next + BAR - 1.5)
        gain.gain.exponentialRampToValueAtTime(0.0001, next + BAR + 1.6)
        osc.connect(gain).connect(filter)
        osc.start(next)
        osc.stop(next + BAR + 1.8)
      })
      // Arpedjio: akkord tonlari bir oktava yuqorida
      for (let step = 0; step < BAR; step++) {
        const at = next + step
        const osc = ctx.createOscillator()
        const gain = ctx.createGain()
        osc.type = 'sine'
        osc.frequency.value = chord[1 + ((step * 2) % 4)] * 2
        gain.gain.setValueAtTime(0.0001, at)
        gain.gain.exponentialRampToValueAtTime(S.music.arpeggioVolume, at + 0.04)
        gain.gain.exponentialRampToValueAtTime(0.0001, at + 1.1)
        osc.connect(gain).connect(filter)
        osc.start(at)
        osc.stop(at + 1.2)
      }
      next += BAR
      index++
    }
  }
  schedule()
  const timer = setInterval(schedule, 800)
  return {
    output: out,
    stop: () => clearInterval(timer),
  }
}
