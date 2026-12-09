import { lazy } from 'react'
import { IS_DEBUG } from '@/config/scene'
import { Lights } from './Lights'
import { Debug } from './Debug'
import { ProductStage } from './ProductStage'
import { FreeCamera } from './FreeCamera'

const LightsDebug = IS_DEBUG
  ? lazy(() => import('./debug/LightsDebug').then((m) => ({ default: m.LightsDebug })))
  : null

/** Содержимое сцены: свободная камера, свет, прокладка крупным планом. */
export function World() {
  return (
    <>
      <Debug />
      <FreeCamera />
      {LightsDebug ? <LightsDebug /> : <Lights />}
      <ProductStage />
    </>
  )
}
