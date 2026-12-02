'use client'

import { Bloom, EffectComposer, ToneMapping, Vignette } from '@react-three/postprocessing'
import { ToneMappingMode } from 'postprocessing'

/* Post-processing (faqat 'high' sifatda): projektorlar va LED'lar atrofida yorug'lik halosi
   (bloom), kadr chetlarini qoraytirish (vignette) va kinematik ton xaritasi. */
export default function PostFX() {
  return (
    <EffectComposer multisampling={4}>
      <Bloom mipmapBlur intensity={0.85} luminanceThreshold={0.82} luminanceSmoothing={0.25} radius={0.72} />
      <Vignette offset={0.28} darkness={0.62} />
      <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
    </EffectComposer>
  )
}
