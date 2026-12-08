import { useEffect, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { MathUtils, type Group } from 'three'
import { STORY_VARIANT, getProduct } from '@/config/products'
import { PREFERS_REDUCED_MOTION, STORY_PAD_LENGTH } from '@/config/scene'
import { INITIAL_POSE, activeLayer } from '@/config/timeline'
import { useAppStore } from '@/store/useAppStore'
import { chapterProgress, isPastStory } from '@/utils/scroll'
import { Pad, type PadAnim } from '@/components/three/pad/Pad'
import { HoursRing, type RingAnim } from '@/components/three/HoursRing'
import { SoftShadow } from '@/components/three/SoftShadow'
import { POSE_KEYS, samplePose } from './choreography'

/** Скорость «догоняния» позы за скроллом: больше — резче, меньше — плавнее */
const FOLLOW = 4.5
const POINTER_TILT = { x: 0.1, y: 0.07 }

/**
 * Главный герой страницы: прокладка, которую ведёт скролл (см. config/timeline.ts).
 * Иерархия: root (позиция, масштаб) → roll (крен в плоскости экрана) → tilt (наклон к камере)
 * → spin (поворот вокруг нормали) → Pad. Кольцо и тень висят на root — они не наклоняются.
 */
export function PadStory() {
  const root = useRef<Group>(null)
  const roll = useRef<Group>(null)
  const tilt = useRef<Group>(null)
  const spin = useRef<Group>(null)

  const pose = useRef({ current: { ...INITIAL_POSE }, target: { ...INITIAL_POSE } })
  const anim = useRef<PadAnim>({ explode: 0, focus: 0, drop: 0, wings: 0, highlight: -1 })
  const ring = useRef<RingAnim>({ progress: 0, show: 0 })
  const shadow = useRef({ opacity: 0 })
  const pointer = useRef({ x: 0, y: 0 })
  const pop = useRef(0)

  // В витрине показываем выбранный вариант, в истории — дневную 240 мм
  const variant = useAppStore((s) => (isPastStory(s.chapters, s.scrollY) ? s.variant : STORY_VARIANT))
  const lengthRatio = getProduct(variant).pad.length / 240

  useEffect(() => {
    pop.current = 1
  }, [variant])

  useFrame((state, dt) => {
    const s = useAppStore.getState()
    const { current, target } = pose.current
    samplePose(target, s.scrollY, s.viewportH, s.chapters)

    // после паузы рендера (canvas был закрыт секциями) — сразу в нужную позу
    const snap = dt > 0.25
    for (const k of POSE_KEYS) current[k] = snap ? target[k] : MathUtils.damp(current[k], target[k], FOLLOW, dt)

    const { width: vw, height: vh, aspect } = state.viewport
    const portrait = aspect < 0.85
    const unit = Math.min(vw, vh * 1.6)
    const size = portrait ? current.msize : current.size
    const scale = (size * unit) / STORY_PAD_LENGTH

    if (!PREFERS_REDUCED_MOTION) {
      pointer.current.x = MathUtils.damp(pointer.current.x, s.pointer.x, 3, dt)
      pointer.current.y = MathUtils.damp(pointer.current.y, s.pointer.y, 3, dt)
    }
    pop.current = MathUtils.damp(pop.current, 0, 3.5, dt)
    const float = PREFERS_REDUCED_MOTION ? 0 : Math.sin(state.clock.elapsedTime * 0.9) * 0.025 * (1 - current.focus)

    if (root.current && roll.current && tilt.current && spin.current) {
      root.current.position.set((portrait ? current.mx : current.x) * vw, (portrait ? current.my : current.y) * vh + float, 0)
      root.current.scale.setScalar(scale)
      roll.current.rotation.z = current.rz
      tilt.current.rotation.x = current.rx + pointer.current.y * POINTER_TILT.y
      spin.current.rotation.y = current.ry + pointer.current.x * POINTER_TILT.x + pop.current * 0.7
      // длинные варианты чуть уменьшаем, чтобы помещались, но разница длин оставалась заметной
      spin.current.scale.setScalar((1 - 0.1 * pop.current) / Math.sqrt(lengthRatio))
    }

    const a = anim.current
    a.explode = current.explode
    a.focus = current.focus
    a.drop = current.drop
    a.wings = current.wings
    const layersProgress = chapterProgress(s.chapters.layers, s.scrollY, s.viewportH)
    a.highlight = layersProgress > 0 && layersProgress < 1 && current.explode > 0.85 ? activeLayer(layersProgress) : -1

    ring.current.progress = current.ring
    ring.current.show = current.ringShow
    shadow.current.opacity = 0.5 * current.shadow * (1 - 0.6 * current.explode)
  })

  return (
    <group ref={root}>
      <group ref={roll}>
        <group ref={tilt}>
          <group ref={spin}>
            <Pad variant={variant} anim={anim} />
          </group>
        </group>
      </group>
      <HoursRing anim={ring} />
      <SoftShadow anim={shadow} />
    </group>
  )
}
