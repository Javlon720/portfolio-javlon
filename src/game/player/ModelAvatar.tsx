'use client'

import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { useGLTF } from '@react-three/drei'
import * as THREE from 'three'
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js'
import type { Anim } from '@/game/animations/pose'
import type { SiteConfig } from '@/types/portfolio'

/* Ixtiyoriy: o'zingizning tayyor 3D avataringiz (.glb).
   portfolio.config.ts → avatar.modelUrl berilganda protsedura o'yinchi o'rniga shu yuklanadi.
   Model avtomatik ravishda 1.83 m bo'yga keltiriladi va yerga qo'yiladi.

   Agar faylda animatsiya kliplari bo'lsa va avatar.modelClips da nomlari ko'rsatilgan bo'lsa,
   THREE.AnimationMixer ishlatiladi: tezlikka qarab idle ↔ run, zarba va nishonlash kliplari
   orasida silliq o'tish (crossfade) bo'ladi. Klip bo'lmasa model harakatsiz turadi. */

type ClipName = 'idle' | 'run' | 'kick' | 'celebrate'

interface Props {
  url: string
  clips?: SiteConfig['avatar']['modelClips']
  anim: Anim
}

export default function ModelAvatar({ url, clips, anim }: Props) {
  const { scene, animations } = useGLTF(url)
  // Skeletli modellarni to'g'ri nusxalash uchun SkeletonUtils kerak
  const model = useMemo(() => cloneSkinned(scene), [scene])
  const current = useRef<ClipName | null>(null)

  const { scale, offset } = useMemo(() => {
    const box = new THREE.Box3().setFromObject(model)
    const size = box.getSize(new THREE.Vector3())
    const s = 1.83 / (size.y || 1)
    const center = box.getCenter(new THREE.Vector3())
    return { scale: s, offset: new THREE.Vector3(-center.x * s, -box.min.y * s, -center.z * s) }
  }, [model])

  const { mixer, actions } = useMemo(() => {
    const mixer = new THREE.AnimationMixer(model)
    const actions: Partial<Record<ClipName, THREE.AnimationAction>> = {}
    for (const key of ['idle', 'run', 'kick', 'celebrate'] as ClipName[]) {
      const name = clips?.[key]
      const clip = name ? THREE.AnimationClip.findByName(animations, name) : null
      if (clip) actions[key] = mixer.clipAction(clip)
    }
    return { mixer, actions }
  }, [model, animations, clips])

  useEffect(() => {
    model.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) o.castShadow = true
    })
    return () => {
      mixer.stopAllAction()
      useGLTF.clear(url)
    }
  }, [model, mixer, url])

  useFrame((_, dt) => {
    const want: ClipName =
      anim.celebrate > 0.5 && actions.celebrate ? 'celebrate' : anim.kick > 0 && actions.kick ? 'kick' : anim.speed > 0.6 && actions.run ? 'run' : 'idle'
    if (want !== current.current && actions[want]) {
      const next = actions[want]!
      const prev = current.current ? actions[current.current] : undefined
      next.reset().fadeIn(0.18).play()
      prev?.fadeOut(0.18)
      current.current = want
    }
    // Yugurish klipi tezlikka moslanadi
    if (actions.run) actions.run.timeScale = THREE.MathUtils.clamp(anim.speed / 6, 0.5, 1.6)
    mixer.update(dt)
  })

  return <primitive object={model} scale={scale} position={offset} />
}
