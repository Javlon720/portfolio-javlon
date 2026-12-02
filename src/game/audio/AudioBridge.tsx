'use client'

import { useEffect } from 'react'
import { rt } from '@/game/state/runtime'
import { useGame } from '@/game/state/store'
import { audio } from './AudioManager'
import { useAudioSettings } from './settings'
import { audioStatesForPhase } from './states'

/* O'yin bosqichlarini ovoz holatlariga bog'laydi va foydalanuvchi sozlamalarini
   AudioManager'ga uzatadi. Hech narsa chizmaydi. */
export function AudioBridge() {
  const phase = useGame((s) => s.phase)
  const enabled = useAudioSettings((s) => s.enabled)
  const master = useAudioSettings((s) => s.master)
  const music = useAudioSettings((s) => s.music)
  const stadium = useAudioSettings((s) => s.stadium)

  // Saqlangan sozlamalarni brauzerdan tiklash
  useEffect(() => {
    void useAudioSettings.persist.rehydrate()
  }, [])

  useEffect(() => {
    audio.setVolumes({ enabled, master, music, stadium })
  }, [enabled, master, music, stadium])

  // Bosqich → holat (o'tishlar ketma-ket bajariladi; takroriy o'tishlar e'tiborsiz qoladi)
  useEffect(() => {
    for (const next of audioStatesForPhase(phase, audio.state)) audio.setState(next)
  }, [phase])

  // Tomoshabinlar hayajoni stadion shovqiniga uzatiladi (har kadrda emas — soniyada 4 marta)
  useEffect(() => {
    const id = setInterval(() => audio.setCrowdIntensity(rt.fx.crowd), 250)
    return () => clearInterval(id)
  }, [])

  // Sahifa yashirilganda (boshqa tab) ovoz o'chadi
  useEffect(() => {
    const sync = () => audio.setVolumes({ ...useAudioSettings.getState(), enabled: useAudioSettings.getState().enabled && !document.hidden })
    document.addEventListener('visibilitychange', sync)
    return () => document.removeEventListener('visibilitychange', sync)
  }, [])

  return null
}
