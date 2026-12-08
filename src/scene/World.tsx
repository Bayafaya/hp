import { lazy } from 'react'
import { IS_DEBUG } from '@/config/scene'
import { Lights } from './Lights'
import { Debug } from './Debug'
import { PadStory } from './PadStory'

const LightsDebug = IS_DEBUG
  ? lazy(() => import('./debug/LightsDebug').then((m) => ({ default: m.LightsDebug })))
  : null

/** Содержимое сцены: свет + прокладка, которую ведёт скролл страницы. */
export function World() {
  return (
    <>
      <Debug />
      {LightsDebug ? <LightsDebug /> : <Lights />}
      <PadStory />
    </>
  )
}
