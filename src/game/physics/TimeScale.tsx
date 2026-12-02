'use client'

import { useEffect } from 'react'
import { useRapier } from '@react-three/rapier'
import { rt } from '@/game/state/runtime'

/* Sekin kadr (slow motion). @react-three/rapier belgilangan qadamda (1/60) ishlaydi va har
   qadamdan oldin world.timestep ni qayta o'rnatadi. Biz integratsiya parametri `dt` ning
   o'rnatuvchisini ushlab, unga rt.fx.timeScale ni ko'paytiramiz: qadamlar soni (va render
   interpolyatsiyasi) o'zgarmaydi, lekin har bir qadam kamroq vaqtni simulyatsiya qiladi —
   natijada silliq sekin kadr. O'yin mantig'i ham xuddi shu dt (qadam × timeScale) bilan ishlaydi. */
export function TimeScale() {
  const { world } = useRapier()

  useEffect(() => {
    const params = world.integrationParameters as unknown as { raw: { dt: number }; dt: number }
    Object.defineProperty(params, 'dt', {
      configurable: true,
      get() {
        return this.raw.dt
      },
      set(value: number) {
        this.raw.dt = value * rt.fx.timeScale
      },
    })
    return () => {
      delete (params as { dt?: number }).dt
    }
  }, [world])

  return null
}
