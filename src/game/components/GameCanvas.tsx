'use client'

import { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react'
import { Canvas } from '@react-three/fiber'
import { AdaptiveDpr, PerformanceMonitor } from '@react-three/drei'
import { Physics } from '@react-three/rapier'
import * as THREE from 'three'
import { gameConfig } from '@/config/game.config'
import { CameraRig } from '@/game/camera/CameraRig'
import { Stadium } from '@/game/stadium/Stadium'
import { stage } from '@/game/state/stage'
import { useGame } from '@/game/state/store'
import { useSite } from '@/lib/store'
import { GameWorld } from './GameWorld'

// Post-processing faqat kuchli qurilmalarda va alohida chunk bo'lib yuklanadi
const PostFX = lazy(() => import('@/game/effects/PostFX'))

export default function GameCanvas() {
  const { site } = useSite()
  const wrap = useRef<HTMLDivElement>(null)
  const [visible, setVisible] = useState(true)
  const quality = useGame((s) => s.quality)
  const setQuality = useGame((s) => s.setQuality)

  // Boshlang'ich sifat: telefon yoki kam yadroli qurilma — soddalashtirilgan sahna
  useEffect(() => {
    const weak = window.matchMedia('(max-width: 820px), (pointer: coarse)').matches || (navigator.hardwareConcurrency ?? 8) <= 4
    if (weak) setQuality('low')
  }, [setQuality])

  // Hero ekrandan chiqqanda render va fizika to'xtaydi — pastdagi bo'limlar 60 FPS da qoladi
  useEffect(() => {
    if (!wrap.current) return
    const io = new IntersectionObserver(([e]) => setVisible(e.isIntersecting), { rootMargin: '10% 0px' })
    io.observe(wrap.current)
    return () => io.disconnect()
  }, [])

  useEffect(() => {
    const move = (e: PointerEvent) => {
      stage.pointer.x = (e.clientX / window.innerWidth) * 2 - 1
      stage.pointer.y = (e.clientY / window.innerHeight) * 2 - 1
    }
    window.addEventListener('pointermove', move, { passive: true })
    return () => window.removeEventListener('pointermove', move)
  }, [])

  const words = useMemo(
    () => [site.player.jerseyName, site.player.position, ...site.stack.flatMap((s) => s.items).slice(0, 14)],
    [site.player.jerseyName, site.player.position, site.stack],
  )
  const q = gameConfig.quality

  return (
    <div ref={wrap} className="absolute inset-0">
      <Canvas
        shadows
        frameloop={visible ? 'always' : 'never'}
        dpr={[1, q.maxDpr[quality]]}
        camera={{ fov: gameConfig.camera.fov, near: 0.1, far: 700, position: [-150, 64, 135] }}
        gl={{ antialias: quality === 'low', powerPreference: 'high-performance', alpha: false, stencil: false }}
        onCreated={({ gl, scene }) => {
          gl.localClippingEnabled = true
          scene.background = new THREE.Color('#04070d')
          scene.fog = new THREE.FogExp2('#060b14', 0.0072)
        }}
        fallback={<div className="absolute inset-0 bg-[radial-gradient(ellipse_at_50%_30%,#12324a,#04070d_70%)]" />}
      >
        {/* Kadr tezligi pasaysa — sifat avtomatik tushiriladi */}
        <PerformanceMonitor onDecline={() => setQuality('low')} flipflops={2} />
        <AdaptiveDpr pixelated />
        <CameraRig />
        <Stadium site={site} words={words} crowdCount={q.crowd[quality]} />
        {/* Rapier (WASM) yuklanguncha sahna kutadi. Belgilangan qadam + interpolyatsiya. */}
        <Suspense fallback={null}>
          <Physics gravity={[0, -gameConfig.physics.gravity, 0]} timeStep={gameConfig.physics.fixedStep} interpolate paused={!visible}>
            <GameWorld site={site} quality={quality} />
          </Physics>
        </Suspense>
        {quality === 'high' && (
          <Suspense fallback={null}>
            <PostFX />
          </Suspense>
        )}
      </Canvas>
    </div>
  )
}
