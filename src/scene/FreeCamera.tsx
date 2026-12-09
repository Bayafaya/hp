import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { MathUtils, Spherical, Vector3 } from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { CAMERA, ORBIT, PREFERS_REDUCED_MOTION } from '@/config/scene'
import { useAppStore } from '@/store/useAppStore'

/** Исходный ракурс: камера смотрит в центр сцены из CAMERA.position */
const HOME = new Spherical().setFromVector3(new Vector3(...CAMERA.position))
/** Скорость возврата в исходный ракурс при раскрытии/сборке (≈ как у раскрытия слоёв) */
const RETURN_SPEED = 4

const offset = new Vector3()
const current = new Spherical()

/**
 * Свободная камера вокруг прокладки:
 * - вращение — мышь (левая кнопка) / один палец;
 * - приближение — колесо / щипок, к точке под курсором;
 * - сдвиг — правая кнопка или Shift + мышь / два пальца.
 * Клик и касание без сдвига по-прежнему раскрывают слои (ProductStage отсекает «клики»-перетаскивания).
 * При раскрытии/сборке камера плавно возвращается в исходный ракурс — композиция стопки рассчитана на него
 * (сверху или с торца слои закрывают друг друга). Схватить камеру во время возврата — возврат отменяется.
 */
export function FreeCamera() {
  const camera = useThree((s) => s.camera)
  // gl берём через get() в эффекте: это внешний объект three, а не React-состояние
  const get = useThree((s) => s.get)
  const returning = useRef(false)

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
      returning.current = false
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

  useEffect(
    () =>
      useAppStore.subscribe((s, prev) => {
        if (s.layersOpen !== prev.layersOpen) returning.current = true
      }),
    [],
  )

  // приоритет < 0 — раньше остальных useFrame: тень и сцена в этом кадре видят уже сдвинутую камеру
  useFrame((_, dt) => {
    if (returning.current) {
      // по сфере вокруг цели, а не по прямой — иначе камера сзади прошла бы сквозь прокладку
      const k = PREFERS_REDUCED_MOTION ? 1 : 1 - Math.exp(-RETURN_SPEED * dt)
      offset.copy(camera.position).sub(controls.target)
      current.setFromVector3(offset)
      const dTheta = MathUtils.euclideanModulo(HOME.theta - current.theta + Math.PI, Math.PI * 2) - Math.PI
      current.theta += dTheta * k
      current.phi += (HOME.phi - current.phi) * k
      current.radius += (HOME.radius - current.radius) * k
      controls.target.multiplyScalar(1 - k)
      camera.position.setFromSpherical(current).add(controls.target)
      if (Math.abs(dTheta) + Math.abs(HOME.phi - current.phi) < 1e-3 && Math.abs(HOME.radius - current.radius) < 1e-3) {
        returning.current = false
      }
    }
    controls.update()
  }, -1)

  return null
}
