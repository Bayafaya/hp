import { Stats } from '@react-three/drei'
import { IS_DEBUG } from '@/config/scene'

/** Отладочные помощники внутри Canvas (FPS, оси). */
export function Debug() {
  if (!IS_DEBUG) return null
  return (
    <>
      <Stats />
      <axesHelper args={[1]} />
    </>
  )
}
