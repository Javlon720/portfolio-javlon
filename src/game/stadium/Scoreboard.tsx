'use client'

import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { rt } from '@/game/state/runtime'
import { lightsLevel } from '@/game/state/stage'
import { useGame } from '@/game/state/store'
import { displayFont } from '@/game/textures'
import type { SiteConfig } from '@/types/portfolio'

/* Stadion LED tablosi (ikki chetda). Canvas'ga chiziladi va faqat holat o'zgarganda
   (hisob, zarba, bosqich) qayta chiziladi — har kadrda emas. */

const W = 1024
const H = 352

function draw(g: CanvasRenderingContext2D, site: SiteConfig, s: { phase: string; goals: number; attempts: number; lastShot: string | null }) {
  const font = displayFont()
  g.fillStyle = '#03070c'
  g.fillRect(0, 0, W, H)
  g.textBaseline = 'middle'
  g.textAlign = 'center'

  const celebrating = s.phase === 'goal' || s.phase === 'replay' || s.phase === 'transition'
  if (celebrating) {
    g.fillStyle = '#19c3e6'
    g.font = `italic 800 250px ${font}`
    g.fillText(s.phase === 'replay' ? 'REPLAY' : 'GOAL!', W / 2, H / 2 - 18)
    g.fillStyle = '#f3f6fa'
    g.font = `700 46px ${font}`
    g.fillText(`#${site.player.number} ${site.player.jerseyName}`, W / 2, H - 46)
  } else if (s.phase === 'portfolio') {
    g.fillStyle = '#f3f6fa'
    g.font = `italic 800 150px ${font}`
    g.fillText(site.player.jerseyName, W / 2, 128)
    g.fillStyle = '#19c3e6'
    g.font = `700 58px ${font}`
    g.fillText(site.player.position, W / 2, 252)
  } else {
    g.fillStyle = '#8b98aa'
    g.font = `600 34px ${font}`
    g.fillText('MATCHDAY · TASHKENT', W / 2, 44)
    g.fillStyle = '#f3f6fa'
    g.font = `italic 800 190px ${font}`
    g.fillText(`${s.goals}  :  0`, W / 2, 170)
    g.font = `700 44px ${font}`
    g.textAlign = 'left'
    g.fillStyle = '#19c3e6'
    g.fillText(site.player.jerseyName, 60, 170)
    g.textAlign = 'right'
    g.fillStyle = '#f2c230'
    g.fillText('KEEPER', W - 60, 170)
    g.textAlign = 'center'
    g.fillStyle = '#8b98aa'
    g.font = `600 36px ${font}`
    g.fillText(`SHOTS ${s.attempts}${s.lastShot ? `   ·   LAST: ${s.lastShot.toUpperCase()}` : ''}`, W / 2, H - 46)
  }

  // LED piksellar
  g.fillStyle = 'rgba(0,0,0,0.3)'
  for (let x = 0; x < W; x += 4) g.fillRect(x, 0, 1, H)
  for (let y = 0; y < H; y += 4) g.fillRect(0, y, W, 1)
}

export function Scoreboard({ site }: { site: SiteConfig }) {
  const material = useRef<THREE.MeshBasicMaterial>(null)
  const { canvas, texture } = useMemo(() => {
    const canvas = document.createElement('canvas')
    canvas.width = W
    canvas.height = H
    const texture = new THREE.CanvasTexture(canvas)
    texture.colorSpace = THREE.SRGBColorSpace
    texture.anisotropy = 4
    return { canvas, texture }
  }, [])
  const phase = useGame((s) => s.phase)
  const goals = useGame((s) => s.goals)
  const attempts = useGame((s) => s.attempts)
  const lastShot = useGame((s) => s.lastShot)

  useEffect(() => {
    let alive = true
    const paint = () => {
      if (!alive) return
      draw(canvas.getContext('2d')!, site, { phase, goals, attempts, lastShot })
      texture.needsUpdate = true
    }
    paint()
    // Shrift kech yuklansa qayta chizamiz
    document.fonts?.ready.then(paint)
    return () => {
      alive = false
    }
  }, [canvas, texture, site, phase, goals, attempts, lastShot])

  useEffect(() => () => texture.dispose(), [texture])

  useFrame(({ clock }) => {
    // Golda tablo pirpiraydi
    const flash = rt.fx.cheer > 0.6 ? 0.75 + 0.25 * Math.sin(clock.elapsedTime * 14) : 1
    material.current?.color.setScalar((0.1 + lightsLevel() * 1.25) * flash)
  })

  return (
    <>
      {[1, -1].map((side) => (
        <group key={side} position={[side * 87, 16.5, 0]} rotation-y={-side * (Math.PI / 2)}>
          <mesh position-z={-0.3}>
            <boxGeometry args={[28, 10.4, 0.5]} />
            <meshBasicMaterial color="#05080c" />
          </mesh>
          <mesh>
            <planeGeometry args={[26.4, 9.1]} />
            <meshBasicMaterial ref={side === 1 ? material : undefined} map={texture} toneMapped={false} />
          </mesh>
        </group>
      ))}
    </>
  )
}
