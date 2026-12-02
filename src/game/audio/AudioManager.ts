import { gameConfig } from '@/config/game.config'
import { audioTransition, type AudioAction, type AudioState } from './states'
import { createAmbientMusic, createCrowdAmbience, playCrowdSwell, playKickSynth, playWhistleSynth, type Voice } from './synth'

/* Markazlashgan ovoz boshqaruvchisi.

   Tuzilma:   manbalar → [music | stadium] shinalari → master → chiqish
   Holatlar:  IDLE → MATCH_STARTING → MATCH_RUNNING → MATCH_FINISHED → PORTFOLIO_EXPLORING
              (qoidalar states.ts da; bu sinf faqat ularni bajaradi)

   Manbalar game.config.ts → audio.sources da ko'rsatiladi. Fayl berilmagan yoki yuklanmagan
   bo'lsa, sintez qilingan zaxira ovoz ishlatiladi. Brauzerning avtoijro cheklovi tufayli
   AudioContext faqat foydalanuvchi harakatidan keyin (unlock) yaratiladi. */

interface Track {
  gain: GainNode
  voice: Voice | null
  /** Faylli manba uchun krossfeyd taymeri */
  timer?: ReturnType<typeof setTimeout>
  sources: AudioBufferSourceNode[]
}

const FADE = { ambienceIn: 2.2, ambienceOut: 1.6, musicIn: 2.8, musicOut: 1.2 }

/** Tashqi musiqa pleeri (YouTube). AudioManager unga faqat buyruq beradi: holat va balandlik
    qoidalari bir joyda qoladi, ijro esa rasmiy pleerda. */
export interface ExternalMusic {
  play: () => void
  stop: () => void
  /** 0..1 — ovoz o'chirilgan bo'lsa 0 */
  setVolume: (value: number) => void
}

class AudioManager {
  state: AudioState = 'IDLE'
  /** Test va diagnostika uchun hisoblagichlar */
  readonly stats = { whistles: 0, kicks: 0, cheers: 0, saves: 0, ambienceStarts: 0, musicStarts: 0 }

  private ctx: AudioContext | null = null
  private master: GainNode | null = null
  private musicBus: GainNode | null = null
  private stadiumBus: GainNode | null = null
  private ambience: Track | null = null
  private music: Track | null = null
  private buffers = new Map<string, Promise<AudioBuffer | null>>()
  private volumes = { enabled: true, ...gameConfig.audio.volumes }
  private external: ExternalMusic | null = null
  private externalPlaying = false

  /** Foydalanuvchi harakati ichida chaqiriladi (tugma bosish). Takror chaqirish xavfsiz. */
  unlock() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') void this.ctx.resume()
      return
    }
    try {
      const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
      const ctx = new Ctor()
      this.ctx = ctx
      this.master = ctx.createGain()
      this.musicBus = ctx.createGain()
      this.stadiumBus = ctx.createGain()
      this.musicBus.connect(this.master)
      this.stadiumBus.connect(this.master)
      this.master.connect(ctx.destination)
      this.applyVolumes(0)
      if (ctx.state === 'suspended') void ctx.resume()
      this.preload()
      // Kontekst yaratilishidan oldin kirilgan holatga mos ovozlarni yoqamiz
      if (this.state === 'MATCH_STARTING' || this.state === 'MATCH_RUNNING') this.run('ambienceIn')
      if (this.state === 'MATCH_FINISHED' || this.state === 'PORTFOLIO_EXPLORING') this.run('musicIn')
    } catch {
      this.ctx = null
    }
  }

  get unlocked() {
    return !!this.ctx
  }

  /** Holatni o'zgartiradi. Ruxsat etilmagan yoki takroriy o'tish e'tiborsiz qoldiriladi. */
  setState(next: AudioState): boolean {
    const actions = audioTransition(this.state, next)
    if (!actions) return false
    this.state = next
    actions.forEach((a) => this.run(a))
    return true
  }

  setVolumes(v: { enabled: boolean; master: number; music: number; stadium: number }) {
    this.volumes = { ...v }
    // Tashqi pleer AudioContext bo'lmasa ham balandlikni olishi kerak
    this.external?.setVolume(v.enabled ? v.master * v.music : 0)
    this.applyVolumes(0.08)
  }

  /** Tomoshabinlar hayajoni (0..1): stadion shovqini balandligi va tembri */
  setCrowdIntensity(value: number) {
    this.ambience?.voice?.setIntensity?.(value)
    if (this.ambience && !this.ambience.voice && this.ctx) {
      // Faylli shovqin: faqat balandlik
      this.ambience.gain.gain.setTargetAtTime(this.ambienceTarget * (0.6 + 0.6 * value), this.ctx.currentTime, 0.4)
    }
  }

  kick(power: number) {
    if (!this.ctx || !this.stadiumBus) return
    this.stats.kicks++
    playKickSynth(this.ctx, this.stadiumBus, power)
  }

  goal() {
    if (!this.ctx || !this.stadiumBus) return
    this.stats.cheers++
    const src = gameConfig.audio.sources.goal
    if (src) void this.playOneShot(src, this.stadiumBus, () => playCrowdSwell(this.ctx!, this.stadiumBus!, 'goal'))
    else playCrowdSwell(this.ctx, this.stadiumBus, 'goal')
  }

  save() {
    if (!this.ctx || !this.stadiumBus) return
    this.stats.saves++
    playCrowdSwell(this.ctx, this.stadiumBus, 'save')
  }

  /** Tashqi pleerni (YouTube) ulaydi. Musiqa allaqachon yangrashi kerak bo'lgan holatda bo'lsak —
      sintez zaxirasi o'chirilib, pleer ishga tushadi. null — pleer ishlamadi: zaxiraga qaytamiz. */
  setExternalMusic(player: ExternalMusic | null) {
    const wanted = this.state === 'MATCH_FINISHED' || this.state === 'PORTFOLIO_EXPLORING'
    if (this.externalPlaying) this.external?.stop()
    this.externalPlaying = false
    this.external = player
    if (!wanted) return
    if (player) {
      this.fadeOut('music', 0.6)
      this.startMusic()
    } else if (this.ctx) {
      this.startMusic()
    }
  }

  /** Diagnostika: hozir nima ijro etilyapti */
  snapshot() {
    return {
      state: this.state,
      context: this.ctx?.state ?? 'none',
      ambiencePlaying: !!this.ambience,
      musicPlaying: !!this.music || this.externalPlaying,
      musicSource: this.externalPlaying ? 'youtube' : this.music ? (this.music.voice ? 'synth' : 'file') : 'none',
      masterGain: this.master?.gain.value ?? 0,
      stats: { ...this.stats },
    }
  }

  /* ------------------------------------------------------------------ ichki */

  private ambienceTarget = 1

  private applyVolumes(smooth: number) {
    if (!this.ctx || !this.master || !this.musicBus || !this.stadiumBus) return
    const t = this.ctx.currentTime
    const set = (param: AudioParam, value: number) => (smooth ? param.setTargetAtTime(value, t, smooth) : param.setValueAtTime(value, t))
    set(this.master.gain, this.volumes.enabled ? this.volumes.master : 0)
    set(this.musicBus.gain, this.volumes.music)
    set(this.stadiumBus.gain, this.volumes.stadium)
  }

  private run(action: AudioAction) {
    if (action === 'whistle') this.whistle()
    // Tashqi pleer AudioContext'ga bog'liq emas
    if (this.external && action === 'musicIn') return this.startMusic()
    if (this.externalPlaying && action === 'musicOut') {
      this.external?.stop()
      this.externalPlaying = false
      return
    }
    if (!this.ctx) return
    switch (action) {
      case 'ambienceIn':
        this.startAmbience()
        break
      case 'ambienceOut':
        this.fadeOut('ambience', FADE.ambienceOut)
        break
      case 'musicIn':
        this.startMusic()
        break
      case 'musicOut':
        this.fadeOut('music', FADE.musicOut)
        break
    }
  }

  private whistle() {
    // Hisoblagich kontekst bo'lmasa ham oshadi — "bir o'yinda bir marta" qoidasini tekshirish uchun
    this.stats.whistles++
    if (!this.ctx || !this.stadiumBus) return
    const src = gameConfig.audio.sources.whistle
    if (src) void this.playOneShot(src, this.stadiumBus, () => playWhistleSynth(this.ctx!, this.stadiumBus!))
    else playWhistleSynth(this.ctx, this.stadiumBus)
  }

  private preload() {
    const s = gameConfig.audio.sources
    for (const url of [s.music, s.whistle, s.goal, ...s.ambience]) if (url) void this.load(url)
  }

  private load(url: string) {
    let pending = this.buffers.get(url)
    if (!pending) {
      pending = fetch(url)
        .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(String(r.status)))))
        .then((data) => this.ctx!.decodeAudioData(data))
        .catch(() => null)
      this.buffers.set(url, pending)
    }
    return pending
  }

  private async playOneShot(url: string, out: AudioNode, fallback: () => void) {
    const buffer = await this.load(url)
    if (!this.ctx) return
    if (!buffer) return fallback()
    const src = this.ctx.createBufferSource()
    src.buffer = buffer
    src.connect(out)
    src.start()
  }

  private makeTrack(bus: GainNode): Track {
    const gain = this.ctx!.createGain()
    gain.gain.value = 0.0001
    gain.connect(bus)
    return { gain, voice: null, sources: [] }
  }

  private fadeIn(track: Track, seconds: number, target = 1) {
    const t = this.ctx!.currentTime
    track.gain.gain.cancelScheduledValues(t)
    track.gain.gain.setValueAtTime(Math.max(0.0001, track.gain.gain.value), t)
    track.gain.gain.exponentialRampToValueAtTime(target, t + seconds)
  }

  private fadeOut(which: 'ambience' | 'music', seconds: number) {
    const track = this[which]
    if (!track || !this.ctx) return
    this[which] = null
    const t = this.ctx.currentTime
    track.gain.gain.cancelScheduledValues(t)
    track.gain.gain.setValueAtTime(Math.max(0.0001, track.gain.gain.value), t)
    track.gain.gain.exponentialRampToValueAtTime(0.0001, t + seconds)
    clearTimeout(track.timer)
    setTimeout(
      () => {
        track.voice?.stop()
        track.sources.forEach((s) => {
          try {
            s.stop()
          } catch {
            /* allaqachon to'xtagan */
          }
        })
        track.gain.disconnect()
      },
      seconds * 1000 + 150,
    )
  }

  /** Stadion shovqini: bitta nusxa. Fayllar berilgan bo'lsa — segmentlar krossfeyd bilan aylanadi. */
  private startAmbience() {
    if (this.ambience || !this.ctx || !this.stadiumBus) return
    const track = this.makeTrack(this.stadiumBus)
    this.ambience = track
    this.stats.ambienceStarts++
    this.fadeIn(track, FADE.ambienceIn, this.ambienceTarget)

    const urls = gameConfig.audio.sources.ambience.filter((u): u is string => !!u)
    const useSynth = () => {
      if (this.ambience !== track || !this.ctx) return
      track.voice = createCrowdAmbience(this.ctx)
      track.voice.output.connect(track.gain)
    }
    if (!urls.length) return useSynth()

    void Promise.all(urls.map((u) => this.load(u))).then((loaded) => {
      const buffers = loaded.filter((b): b is AudioBuffer => !!b)
      if (!buffers.length) return useSynth()
      this.loopSegments(track, buffers, gameConfig.audio.ambienceOffsets, () => this.ambience === track)
    })
  }

  /** Portfolio musiqasi: bitta nusxa; holat EXPLORING ga o'tganda qayta boshlanmaydi */
  private startMusic() {
    if (this.external) {
      if (this.externalPlaying) return
      this.externalPlaying = true
      this.stats.musicStarts++
      this.external.setVolume(this.volumes.enabled ? this.volumes.master * this.volumes.music : 0)
      this.external.play()
      return
    }
    if (this.music || !this.ctx || !this.musicBus) return
    const track = this.makeTrack(this.musicBus)
    this.music = track
    this.stats.musicStarts++
    this.fadeIn(track, FADE.musicIn)

    const url = gameConfig.audio.sources.music
    const useSynth = () => {
      if (this.music !== track || !this.ctx) return
      track.voice = createAmbientMusic(this.ctx)
      track.voice.output.connect(track.gain)
    }
    if (!url) return useSynth()
    void this.load(url).then((buffer) => {
      if (!buffer) return useSynth()
      this.loopSegments(track, [buffer], [0], () => this.music === track)
    })
  }

  /** Bir yoki bir nechta bufferni uzluksiz aylantiradi: har bir segment tugashidan oldin
      keyingisi krossfeyd bilan boshlanadi (halqa tikuvida tanaffus eshitilmaydi). */
  private loopSegments(track: Track, buffers: AudioBuffer[], offsets: number[], alive: () => boolean) {
    const ctx = this.ctx!
    const cross = gameConfig.audio.crossfadeSeconds
    let index = 0
    const playNext = (first: boolean) => {
      if (!alive()) return
      const buffer = buffers[index % buffers.length]
      const offset = Math.min(offsets[index % buffers.length] ?? 0, Math.max(0, buffer.duration - cross * 2))
      index++
      const src = ctx.createBufferSource()
      const fade = ctx.createGain()
      src.buffer = buffer
      src.connect(fade).connect(track.gain)
      const t = ctx.currentTime
      const length = buffer.duration - offset
      fade.gain.setValueAtTime(first ? 1 : 0.0001, t)
      if (!first) fade.gain.exponentialRampToValueAtTime(1, t + cross)
      fade.gain.setValueAtTime(1, t + Math.max(cross, length - cross))
      fade.gain.exponentialRampToValueAtTime(0.0001, t + length)
      src.start(t, offset)
      track.sources.push(src)
      src.onended = () => {
        track.sources = track.sources.filter((s) => s !== src)
        fade.disconnect()
      }
      track.timer = setTimeout(() => playNext(false), Math.max(0.5, length - cross) * 1000)
    }
    playNext(true)
  }
}

/** Yagona nusxa — butun ilova shu obyekt orqali ovoz chiqaradi */
export const audio = new AudioManager()
