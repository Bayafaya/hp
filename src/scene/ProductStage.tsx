import { useEffect, useRef } from 'react'
import { useFrame, useThree, type ThreeEvent } from '@react-three/fiber'
import { MathUtils, Vector3, type Group } from 'three'
import { PRODUCT_VARIANT } from '@/config/products'
import { CAMERA, ORBIT, PAD_LENGTH, PREFERS_REDUCED_MOTION } from '@/config/scene'
import { useAppStore } from '@/store/useAppStore'
import { lerp, smoothstep } from '@/utils/math'
import { Pad, type PadAnim } from '@/components/three/pad/Pad'
import { SoftShadow, type ShadowAnim } from '@/components/three/SoftShadow'

type Pose = {
  /** центр, доля ширины/высоты кадра (0 — центр) */
  x: number
  y: number
  /** длина прокладки в кадре, доля min(ширина, 1.6·высота) */
  size: number
  /** крен в плоскости экрана / наклон к камере / поворот вокруг нормали прокладки, рад */
  rz: number
  rx: number
  ry: number
}

/** Собранная: ракурс 3/4, как на студийных рендерах бренда */
const CLOSED: Pose = { x: 0, y: -0.03, size: 0.72, rz: 0.36, rx: 0.92, ry: 0.5 }
/** Раскрытая: ниже наклон, слои видны сбоку стопкой */
const OPEN: Pose = { x: 0, y: 0, size: 0.52, rz: 0.06, rx: 0.5, ry: -0.5 }
/** Портретный экран (телефон): крупнее и круче по диагонали */
const PORTRAIT: { closed: Partial<Pose>; open: Partial<Pose> } = {
  closed: { size: 1.45, rz: 1.05, y: 0.03 },
  open: { size: 0.8, rz: 1.2, y: 0.04 },
}

/** Скорость раскрытия/сборки: больше — резче */
const EXPLODE_SPEED = 3.2

/**
 * Высота кадра на исходном расстоянии камеры. Композиция считается от неё, а не от текущего
 * viewport: камера свободная, и иначе после приближения поворот экрана менял бы размер прокладки.
 */
const FRAME_HEIGHT = 2 * Math.tan(MathUtils.degToRad(CAMERA.fov / 2)) * Math.hypot(...CAMERA.position)

/**
 * Прокладка на весь экран. Клик (касание) по ней раскрывает/собирает слои,
 * наведение мышью на раскрытый слой его приподнимает. Камеру крутит FreeCamera.
 * Иерархия: root (позиция, масштаб) → roll → tilt → spin → Pad. Тень — отдельно, в мире.
 */
export function ProductStage() {
  const root = useRef<Group>(null)
  const roll = useRef<Group>(null)
  const tilt = useRef<Group>(null)
  const spin = useRef<Group>(null)

  const anim = useRef<PadAnim>({ explode: 0, highlight: -1 })
  const shadow = useRef<ShadowAnim>({ opacity: 0, scale: 1, anchor: new Vector3() })
  const hovered = useRef(-1)
  const pop = useRef(0)
  // gl берём через get() в обработчике: это внешний объект three, а не React-состояние
  const get = useThree((s) => s.get)

  // «толчок» поворота при каждом переключении
  useEffect(
    () =>
      useAppStore.subscribe((s, prev) => {
        if (s.layersOpen !== prev.layersOpen) pop.current = 1
      }),
    [],
  )

  const setCursor = (value: string) => {
    get().gl.domElement.style.cursor = value
  }
  const onClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation()
    // указатель сдвинулся между нажатием и отпусканием — это было вращение камеры, а не клик
    if (e.delta > ORBIT.clickSlop) return
    useAppStore.getState().toggleLayers()
  }
  const onPointerMove = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation()
    // касание и перетаскивание (кнопка зажата — крутят камеру) слои не подсвечивают
    if (e.pointerType !== 'mouse' || e.buttons) return
    hovered.current = e.object.userData.layer ?? -1
    setCursor('pointer')
  }
  const onPointerOut = (e: ThreeEvent<PointerEvent>) => {
    hovered.current = -1
    if (!e.buttons) setCursor('')
  }

  useFrame((state, dt) => {
    const open = useAppStore.getState().layersOpen
    const a = anim.current
    a.explode = MathUtils.damp(a.explode, open ? 1 : 0, EXPLODE_SPEED, dt)
    if (Math.abs(a.explode - (open ? 1 : 0)) < 1e-4) a.explode = open ? 1 : 0
    a.highlight = a.explode > 0.85 ? hovered.current : -1

    const aspect = state.size.width / state.size.height
    const vh = FRAME_HEIGHT
    const vw = vh * aspect
    const portrait = aspect < 0.85
    const t = smoothstep(0, 1, a.explode)
    const from = portrait ? { ...CLOSED, ...PORTRAIT.closed } : CLOSED
    const to = portrait ? { ...OPEN, ...PORTRAIT.open } : OPEN

    pop.current = MathUtils.damp(pop.current, 0, 3, dt)
    const time = state.clock.elapsedTime
    const float = PREFERS_REDUCED_MOTION ? 0 : Math.sin(time * 0.9) * 0.025
    const sway = PREFERS_REDUCED_MOTION ? 0 : Math.sin(time * 0.35) * 0.06

    const unit = Math.min(vw, vh * 1.6)
    const scale = (lerp(from.size, to.size, t) * unit) / PAD_LENGTH

    if (root.current && roll.current && tilt.current && spin.current) {
      root.current.position.set(lerp(from.x, to.x, t) * vw, lerp(from.y, to.y, t) * vh + float, 0)
      root.current.scale.setScalar(scale)
      roll.current.rotation.z = lerp(from.rz, to.rz, t)
      tilt.current.rotation.x = lerp(from.rx, to.rx, t)
      spin.current.rotation.y = lerp(from.ry, to.ry, t) + sway + pop.current * 0.35
      shadow.current.anchor.copy(root.current.position)
    }
    shadow.current.scale = scale
    shadow.current.opacity = 0.5 * (1 - 0.6 * a.explode)
  })

  return (
    <>
      <group ref={root}>
        <group ref={roll}>
          <group ref={tilt}>
            <group ref={spin} onClick={onClick} onPointerMove={onPointerMove} onPointerOut={onPointerOut}>
              <Pad variant={PRODUCT_VARIANT} anim={anim} />
            </group>
          </group>
        </group>
      </group>
      <SoftShadow anim={shadow} />
    </>
  )
}
