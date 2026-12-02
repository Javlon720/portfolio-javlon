'use client'

import { useEffect, useRef } from 'react'
import { gameConfig } from '@/config/game.config'
import { useGame } from '@/game/state/store'
import { audio } from './AudioManager'
import { youtubeId } from './youtube'

/* Portfolio fon musiqasi — YouTube pleeri (IFrame API) orqali, fonda.

   Sahifada hech qanday pleer ko'rinmaydi: iframe ko'rinmas holda turadi va faqat ovoz beradi.
   Qo'shiqlar ro'yxati: src/config/audio.sources.ts → playlist. Qo'shiq tugasa, keyingisiga o'tadi.
   Qachon yangrashi va balandligi — AudioManager qoidalari bo'yicha: o'yin tugagach boshlanadi,
   skrollda qayta boshlanmaydi, yangi o'yinda to'xtaydi, ovoz sozlamalari (Sound / Master / Music)
   unga ham ta'sir qiladi.

   Pleer yuklanmasa (internet yo'q, video o'chirilgan, joylashtirish taqiqlangan) —
   AudioManager sintez qilingan zaxira musiqaga qaytadi. */

interface YTPlayer {
  playVideo(): void
  pauseVideo(): void
  seekTo(seconds: number, allowSeekAhead: boolean): void
  setVolume(volume: number): void
  loadVideoById(videoId: string): void
  cueVideoById(videoId: string): void
  destroy(): void
}
interface YTNamespace {
  Player: new (
    element: HTMLElement,
    options: {
      host?: string
      videoId: string
      width?: string
      height?: string
      playerVars?: Record<string, string | number>
      events?: { onReady?: () => void; onError?: (e: { data: number }) => void; onStateChange?: (e: { data: number }) => void }
    },
  ) => YTPlayer
}
declare global {
  interface Window {
    YT?: YTNamespace
    onYouTubeIframeAPIReady?: () => void
  }
}

/** Configdagi pleylist: linki noto'g'ri yozilgan qatorlar tashlab yuboriladi */
const TRACKS = gameConfig.audio.sources.playlist.flatMap((track) => {
  const id = youtubeId(track.youtube)
  return id ? [{ ...track, id }] : []
})
const FADE_MS = 2600
/** YouTube pleer holatlari */
const YT_ENDED = 0
const YT_PLAYING = 1

/** IFrame API skriptini bir marta yuklaydi */
function loadApi(): Promise<YTNamespace> {
  return new Promise((resolve, reject) => {
    if (window.YT?.Player) return resolve(window.YT)
    const previous = window.onYouTubeIframeAPIReady
    window.onYouTubeIframeAPIReady = () => {
      previous?.()
      if (window.YT) resolve(window.YT)
    }
    if (!document.querySelector('script[data-youtube-api]')) {
      const script = document.createElement('script')
      script.src = 'https://www.youtube.com/iframe_api'
      script.async = true
      script.dataset.youtubeApi = 'true'
      script.onerror = () => reject(new Error('YouTube API failed to load'))
      document.head.appendChild(script)
    }
  })
}

export function YoutubeMusic() {
  const mount = useRef<HTMLDivElement>(null)
  // Skript faqat "Enter" bosilgandan keyin yuklanadi (yuklanish ekranini sekinlashtirmaydi)
  const entered = useGame((s) => s.phase !== 'loading')

  useEffect(() => {
    if (!TRACKS.length || !entered || !mount.current) return
    let player: YTPlayer | null = null
    let disposed = false
    let fade: ReturnType<typeof setInterval> | undefined
    let target = 0
    let current = 0
    // AudioManager musiqani yoqqanmi (portfolio) yoki o'chirganmi (o'yin)
    let playing = false
    let active = 0
    // Ketma-ket ochilmagan videolar soni — hammasi ochilmasa, zaxira musiqaga o'tiladi
    let failures = 0

    // Balandlik silliq o'zgaradi (fade-in / fade-out)
    const ramp = (to: number, onDone?: () => void) => {
      clearInterval(fade)
      const from = current
      const start = performance.now()
      fade = setInterval(() => {
        const k = Math.min(1, (performance.now() - start) / FADE_MS)
        current = from + (to - from) * k
        player?.setVolume(Math.round(current * 100))
        if (k === 1) {
          clearInterval(fade)
          onDone?.()
        }
      }, 60)
    }

    const fail = () => {
      if (disposed) return
      // Pleer ishlamadi — sintez qilingan zaxira musiqa
      audio.setExternalMusic(null)
    }

    /** Trekni almashtiradi; autoplay bo'lsa darhol chaladi, aks holda faqat tayyorlab qo'yadi */
    const select = (next: number, autoplay: boolean) => {
      if (!player) return
      active = ((next % TRACKS.length) + TRACKS.length) % TRACKS.length
      if (autoplay) {
        clearInterval(fade)
        current = target
        player.setVolume(Math.round(target * 100))
        player.loadVideoById(TRACKS[active].id)
      } else {
        player.cueVideoById(TRACKS[active].id)
      }
    }

    // Element React daraxtidan tashqarida yaratiladi: API uni <iframe> bilan almashtiradi
    const host = document.createElement('div')
    mount.current.appendChild(host)

    loadApi()
      .then((YT) => {
        if (disposed) return
        player = new YT.Player(host, {
          host: 'https://www.youtube-nocookie.com',
          videoId: TRACKS[0].id,
          width: '100%',
          height: '100%',
          playerVars: { autoplay: 0, controls: 0, disablekb: 1, playsinline: 1, rel: 0 },
          events: {
            onReady: () => {
              if (disposed) return
              audio.setExternalMusic({
                play: () => {
                  playing = true
                  current = 0
                  player?.setVolume(0)
                  player?.seekTo(0, true)
                  player?.playVideo()
                  ramp(target)
                },
                stop: () => {
                  playing = false
                  ramp(0, () => player?.pauseVideo())
                },
                setVolume: (value) => {
                  target = value
                  if (playing) ramp(value)
                },
              })
            },
            onStateChange: ({ data }) => {
              if (disposed) return
              if (data === YT_PLAYING) failures = 0
              // Qo'shiq tugadi — keyingisi (bitta bo'lsa, o'zi qaytadan)
              if (data === YT_ENDED) select(active + 1, playing)
            },
            onError: () => {
              // Bu video ochilmadi (o'chirilgan yoki boshqa saytda ijro taqiqlangan) — keyingisiga o'tamiz
              if (++failures >= TRACKS.length) return fail()
              select(active + 1, playing)
            },
          },
        })
      })
      .catch(fail)

    return () => {
      disposed = true
      clearInterval(fade)
      audio.setExternalMusic(null)
      player?.destroy()
      host.remove()
    }
  }, [entered])

  if (!TRACKS.length) return null

  // Ko'rinmas pleer: ekranda joy egallamaydi, bosilmaydi, fokus olmaydi — faqat ovoz
  return (
    <div
      ref={mount}
      aria-hidden
      inert
      className="pointer-events-none fixed bottom-0 right-0 -z-10 h-[113px] w-[200px] overflow-hidden opacity-0 [&>iframe]:h-full [&>iframe]:w-full"
    />
  )
}
