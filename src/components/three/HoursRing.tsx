import { useEffect, useMemo, useRef, type RefObject } from 'react'
import { useFrame } from '@react-three/fiber'
import {
  Curve,
  MeshBasicMaterial,
  MeshStandardMaterial,
  SphereGeometry,
  TorusGeometry,
  TubeGeometry,
  Vector3,
  type Group,
  type Mesh,
} from 'three'
import { COLORS } from '@/config/scene'
import { PROTECTION_HOURS } from '@/config/products'

const RADIUS = 1.38
const TUBE = 0.012
const SEGMENTS = 200
const RADIAL = 8

/** Окружность в плоскости экрана, старт на «12 часах», по часовой стрелке */
class Dial extends Curve<Vector3> {
  // в @types/three конструктор Curve protected — открываем его
  constructor() {
    super()
  }

  getPoint(t: number, target = new Vector3()) {
    const a = t * Math.PI * 2
    return target.set(Math.sin(a) * RADIUS, Math.cos(a) * RADIUS, 0)
  }
}

export type RingAnim = { progress: number; show: number }

/** Золотое кольцо «до 10 часов защиты»: дуга растёт со скроллом, деления загораются */
export function HoursRing({ anim }: { anim: RefObject<RingAnim> }) {
  const root = useRef<Group>(null)
  const arc = useRef<Mesh>(null)
  const track = useRef<Mesh>(null)
  const ticks = useRef<(Mesh | null)[]>([])

  const res = useMemo(() => {
    const arcGeometry = new TubeGeometry(new Dial(), SEGMENTS, TUBE, RADIAL, false)
    return {
      arcGeometry,
      arcMaterial: new MeshStandardMaterial({ color: COLORS.gold, metalness: 1, roughness: 0.26, transparent: true }),
      trackGeometry: new TorusGeometry(RADIUS, 0.0035, 4, 160),
      trackMaterial: new MeshBasicMaterial({ color: COLORS.gold, transparent: true, opacity: 0, depthWrite: false }),
      tickGeometry: new SphereGeometry(0.026, 16, 12),
      tickDim: new MeshStandardMaterial({ color: '#e9d3b0', metalness: 0.3, roughness: 0.5, transparent: true }),
      tickLit: new MeshStandardMaterial({
        color: COLORS.gold,
        metalness: 1,
        roughness: 0.2,
        emissive: COLORS.gold,
        emissiveIntensity: 0.35,
        transparent: true,
      }),
    }
  }, [])

  useEffect(
    () => () => Object.values(res).forEach((r) => r.dispose()),
    [res],
  )

  const tickPositions = useMemo(
    () =>
      Array.from({ length: PROTECTION_HOURS }, (_, i) => {
        const a = ((i + 1) / PROTECTION_HOURS) * Math.PI * 2
        return [Math.sin(a) * RADIUS, Math.cos(a) * RADIUS, 0] as const
      }),
    [],
  )

  useFrame(() => {
    if (!root.current || !arc.current || !track.current) return
    const { show, progress } = anim.current
    root.current.visible = show > 0.01
    if (!root.current.visible) return
    arc.current.geometry.setDrawRange(0, Math.floor(progress * SEGMENTS) * RADIAL * 6)
    ;(arc.current.material as MeshStandardMaterial).opacity = show
    ;(track.current.material as MeshBasicMaterial).opacity = 0.3 * show
    ticks.current.forEach((tick, i) => {
      if (!tick) return
      const lit = progress >= (i + 1) / PROTECTION_HOURS - 0.002
      tick.material = lit ? res.tickLit : res.tickDim
      ;(tick.material as MeshStandardMaterial).opacity = show
      tick.scale.setScalar(lit ? 1.25 : 1)
    })
  })

  return (
    <group ref={root} visible={false}>
      <mesh ref={track} geometry={res.trackGeometry} material={res.trackMaterial} />
      <mesh ref={arc} geometry={res.arcGeometry} material={res.arcMaterial} />
      {tickPositions.map((p, i) => (
        <mesh
          key={i}
          ref={(m) => {
            ticks.current[i] = m
          }}
          position={p}
          geometry={res.tickGeometry}
          material={res.tickDim}
        />
      ))}
    </group>
  )
}
