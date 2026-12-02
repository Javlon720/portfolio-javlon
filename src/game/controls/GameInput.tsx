'use client'

import { useEffect } from 'react'
import { gameConfig } from '@/config/game.config'
import { audio } from '@/game/audio/AudioManager'
import { rt } from '@/game/state/runtime'
import { useGame } from '@/game/state/store'

/* Klaviatura va sichqoncha kiritishi → rt.input (o'yin mantig'i faqat shuni o'qiydi).

   W A S D / strelkalar — harakat        Shift — sprint
   Space — zarba (ushlab turish = kuch; yuqori kuch = kuchli zarba)
   E — chip (darvozabon ustidan)         Q — lob (baland yoy)
   Sichqoncha bilan sudrash — kamera (gorizontal: aylantirish, vertikal: balandlik) */

const KEYS = {
  up: ['KeyW', 'ArrowUp'],
  down: ['KeyS', 'ArrowDown'],
  left: ['KeyA', 'ArrowLeft'],
  right: ['KeyD', 'ArrowRight'],
  sprint: ['ShiftLeft', 'ShiftRight'],
  shoot: ['Space'],
  chip: ['KeyE'],
  lob: ['KeyQ'],
}
const CAPTURED = new Set(Object.values(KEYS).flat())

const typing = (e: Event) => {
  const el = e.target as HTMLElement | null
  return !!el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable)
}

export function GameInput() {
  useEffect(() => {
    // Diagnostika: manzilga ?debug qo'shilsa, o'yin holati konsoldan ko'rinadi (window.__game)
    if (new URLSearchParams(location.search).has('debug')) {
      ;(window as unknown as Record<string, unknown>).__game = { rt, useGame, audio }
    }
    const keys = new Set<string>()
    const playing = () => {
      const p = useGame.getState().phase
      return p === 'play' || p === 'walk'
    }
    const has = (list: string[]) => list.some((c) => keys.has(c))
    const sync = () => {
      const i = rt.input
      i.moveX = (has(KEYS.right) ? 1 : 0) - (has(KEYS.left) ? 1 : 0)
      i.moveY = (has(KEYS.up) ? 1 : 0) - (has(KEYS.down) ? 1 : 0)
      i.sprint = has(KEYS.sprint)
      i.shoot = has(KEYS.shoot)
      i.chip = has(KEYS.chip)
      i.lob = has(KEYS.lob)
    }
    const down = (e: KeyboardEvent) => {
      if (typing(e) || !playing() || !CAPTURED.has(e.code)) return
      // Sahifa skroll bo'lmasligi va fokusdagi tugma bosilmasligi uchun
      e.preventDefault()
      audio.unlock()
      keys.add(e.code)
      sync()
    }
    const up = (e: KeyboardEvent) => {
      if (keys.delete(e.code)) sync()
    }
    const blur = () => {
      keys.clear()
      sync()
    }

    // Kamera: UI elementlaridan tashqarida sudrash
    let drag: number | null = null
    let lastX = 0
    let lastY = 0
    const pDown = (e: PointerEvent) => {
      if (!playing() || (e.target as HTMLElement).closest('[data-ui]')) return
      drag = e.pointerId
      lastX = e.clientX
      lastY = e.clientY
    }
    const pMove = (e: PointerEvent) => {
      if (drag !== e.pointerId) return
      const k = gameConfig.camera.dragSensitivity
      rt.camera.yaw -= (e.clientX - lastX) * k
      rt.camera.pitch = Math.min(1, Math.max(0, rt.camera.pitch + (e.clientY - lastY) * k * 0.6))
      lastX = e.clientX
      lastY = e.clientY
    }
    const pUp = (e: PointerEvent) => {
      if (drag === e.pointerId) drag = null
    }

    window.addEventListener('keydown', down)
    window.addEventListener('keyup', up)
    window.addEventListener('blur', blur)
    window.addEventListener('pointerdown', pDown)
    window.addEventListener('pointermove', pMove)
    window.addEventListener('pointerup', pUp)
    window.addEventListener('pointercancel', pUp)
    return () => {
      window.removeEventListener('keydown', down)
      window.removeEventListener('keyup', up)
      window.removeEventListener('blur', blur)
      window.removeEventListener('pointerdown', pDown)
      window.removeEventListener('pointermove', pMove)
      window.removeEventListener('pointerup', pUp)
      window.removeEventListener('pointercancel', pUp)
      blur()
    }
  }, [])

  return null
}
