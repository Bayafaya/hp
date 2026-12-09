import { useEffect, useMemo } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { ORBIT, PREFERS_REDUCED_MOTION } from '@/config/scene'

/**
 * Свободная камера вокруг прокладки:
 * - вращение — мышь (левая кнопка) / один палец;
 * - приближение — колесо / щипок, к точке под курсором;
 * - сдвиг — правая кнопка или Shift + мышь / два пальца.
 * Клик и касание без сдвига по-прежнему раскрывают слои (ProductStage отсекает «клики»-перетаскивания).
 */
export function FreeCamera() {
  const camera = useThree((s) => s.camera)
  // gl берём через get() в эффекте: это внешний объект three, а не React-состояние
  const get = useThree((s) => s.get)

  const controls = useMemo(() => {
    const c = new OrbitControls(camera)
    c.enableDamping = !PREFERS_REDUCED_MOTION
    c.dampingFactor = ORBIT.damping
    c.zoomToCursor = true
    c.minDistance = ORBIT.minDistance
    c.maxDistance = ORBIT.maxDistance
    c.maxTargetRadius = ORBIT.maxTargetRadius
    return c
  }, [camera])

  useEffect(() => {
    const el = get().gl.domElement
    const grab = () => {
      el.style.cursor = 'grabbing'
    }
    const release = () => {
      el.style.cursor = ''
    }
    controls.connect(el)
    controls.addEventListener('start', grab)
    controls.addEventListener('end', release)
    return () => {
      controls.removeEventListener('start', grab)
      controls.removeEventListener('end', release)
      controls.dispose()
    }
  }, [controls, get])

  // приоритет < 0 — раньше остальных useFrame: тень и сцена в этом кадре видят уже сдвинутую камеру
  useFrame(() => controls.update(), -1)

  return null
}
