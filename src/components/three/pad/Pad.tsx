import { useEffect, useLayoutEffect, useMemo, useRef, type RefObject } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import {
  Color,
  DoubleSide,
  IcosahedronGeometry,
  LatheGeometry,
  MathUtils,
  Matrix4,
  MeshBasicMaterial,
  MeshPhysicalMaterial,
  RingGeometry,
  Vector2,
  type Group,
  type InstancedMesh,
  type Mesh,
  type MeshStandardMaterial,
} from 'three'
import type { VariantId } from '@/config/products'
import { COLORS, PAD } from '@/config/scene'
import { QUALITY } from '@/config/quality'
import { remap, smoothstep } from '@/utils/math'
import { BEAD_RADIUS, getPadAssets, type PadAssets } from './padAssets'

/** Параметры анимации прокладки — их каждый кадр пишет PadStory (мутацией, без ре-рендера) */
export type PadAnim = {
  /** 0 — собрана, 1 — разобрана на слои */
  explode: number
  /** 0→1 — наезд на ядро: верхние слои уходят вверх, основа вниз */
  focus: number
  /** 0→1 — падение капли и волна впитывания */
  drop: number
  /** 0→1 — крылышки загибаются */
  wings: number
  /** индекс подсвеченного слоя 0..3 или -1 */
  highlight: number
}

/** Момент касания капли (доля параметра drop) */
const IMPACT = 0.4
/** крылышки загибаются вниз, как вокруг края белья */
const WING_FOLD = 2.0
const HIGHLIGHT_LIFT = 0.1
const HIGHLIGHT_GLOW = 0.16

type AnimRef = RefObject<PadAnim>
type Props = { variant: VariantId; anim: AnimRef }

/**
 * Процедурная прокладка из 4 слоёв + крылышки + гелевые гранулы + капля.
 * Вся анимация — мутацией в useFrame по объекту anim.
 */
export function Pad({ variant, anim }: Props) {
  const gl = useThree((s) => s.gl)
  const assets = useMemo(
    () => getPadAssets(variant, Math.min(8, gl.capabilities.getMaxAnisotropy())),
    [variant, gl],
  )
  const layerGroups = useRef<(Group | null)[]>([])
  const lifts = useRef([0, 0, 0, 0])
  const rightWing = useRef<Group>(null)
  const leftWing = useRef<Group>(null)
  const accents = useRef<MeshStandardMaterial[]>([])

  useEffect(() => {
    accents.current = assets.layers.map((l) => l.accent)
  }, [assets])

  useFrame((_, dt) => {
    const a = anim.current
    const e = a.explode
    const f = smoothstep(0, 1, a.focus)
    const gap = PAD.explodeGap
    // сверху вниз: верхний, распределяющий, ядро, основа; центр «стопки» — около ядра
    const offsets = [e * gap * 1.6 + f * 2.8, e * gap * 0.65 + f * 2.3, -e * gap * 0.25, -e * gap * 1.1 - f * 3.2]

    for (let k = 0; k < 4; k++) {
      const group = layerGroups.current[k]
      if (!group) continue
      const active = a.highlight === k
      lifts.current[k] = MathUtils.damp(lifts.current[k], active ? HIGHLIGHT_LIFT : 0, 6, dt)
      group.position.y = assets.layers[k].restY + offsets[k] + lifts.current[k] * e
      // внутренние слои в собранной прокладке не видны — не рисуем их
      if (k > 0) group.visible = e > 0.01
      const mat = accents.current[k]
      if (mat) mat.emissiveIntensity = MathUtils.damp(mat.emissiveIntensity, active ? HIGHLIGHT_GLOW : 0, 6, dt)
    }

    const fold = smoothstep(0, 1, a.wings) * WING_FOLD
    if (rightWing.current) rightWing.current.rotation.x = fold
    if (leftWing.current) leftWing.current.rotation.x = fold
  })

  return (
    <group>
      {assets.layers.map((layer, k) => (
        <group
          key={k}
          ref={(g) => {
            layerGroups.current[k] = g
          }}
        >
          <mesh geometry={layer.geometry} material={layer.material} />
          {k === 0 && assets.wing && (
            <>
              <group position={[0, assets.wing.hingeY, assets.wing.hingeZ]}>
                <group ref={rightWing}>
                  <mesh geometry={assets.wing.geometry} material={assets.wing.material} />
                </group>
              </group>
              <group rotation-y={Math.PI}>
                <group position={[0, assets.wing.hingeY, assets.wing.hingeZ]}>
                  <group ref={leftWing}>
                    <mesh geometry={assets.wing.geometry} material={assets.wing.material} />
                  </group>
                </group>
              </group>
            </>
          )}
          {k === 2 && (
            <>
              <Beads key={variant} assets={assets} anim={anim} />
              <Absorption assets={assets} anim={anim} />
            </>
          )}
        </group>
      ))}
    </group>
  )
}

/* ---------- Гелевые гранулы ---------- */

const tmpMatrix = new Matrix4()
const tmpColor = new Color()
const beadLight = new Color(COLORS.beadLight)
const beadDeep = new Color(COLORS.beadDeep)

/** Точка, куда падает капля (в системе слоя ядра) */
function impactPoint(assets: PadAssets) {
  return { x: -0.14 * assets.lengthRatio, z: 0.03 }
}

function Beads({ assets, anim }: { assets: PadAssets; anim: AnimRef }) {
  const ref = useRef<InstancedMesh>(null)
  const last = useRef({ explode: -1, drop: -1 })
  const { geometry, material } = useMemo(
    () => ({
      geometry: new IcosahedronGeometry(BEAD_RADIUS, QUALITY.beadDetail),
      material: new MeshPhysicalMaterial({
        color: '#ffffff',
        roughness: 0.06,
        metalness: 0,
        clearcoat: 1,
        clearcoatRoughness: 0.05,
        ior: 1.45,
        envMapIntensity: 1.5,
        emissive: new Color('#2a62c4'),
        emissiveIntensity: 0.14,
      }),
    }),
    [],
  )

  useEffect(
    () => () => {
      geometry.dispose()
      material.dispose()
    },
    [geometry, material],
  )

  // instanceColor должен существовать до первого рендера, иначе шейдер соберётся без него
  useLayoutEffect(() => {
    const mesh = ref.current
    if (!mesh) return
    for (let i = 0; i < assets.beads.count; i++) mesh.setColorAt(i, beadLight)
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
  }, [assets])

  useFrame(() => {
    const mesh = ref.current
    if (!mesh) return
    const e = anim.current.explode
    const d = anim.current.drop
    if (Math.abs(e - last.current.explode) < 1e-4 && Math.abs(d - last.current.drop) < 1e-4) return
    last.current.explode = e
    last.current.drop = d

    const grow = smoothstep(0.15, 0.75, e)
    mesh.visible = grow > 0.001
    if (!mesh.visible) return

    const { positions, scales, count } = assets.beads
    const hit = impactPoint(assets)
    const wave = remap(d, IMPACT, 1)
    const radius = wave * 1.5 * assets.lengthRatio
    const fade = 1 - remap(d, 0.88, 1)

    for (let i = 0; i < count; i++) {
      const x = positions[i * 3]
      const y = positions[i * 3 + 1]
      const z = positions[i * 3 + 2]
      let absorbed = 0
      let pulse = 0
      if (wave > 0) {
        const dist = Math.hypot(x - hit.x, z - hit.z)
        absorbed = 1 - smoothstep(radius - 0.14, radius, dist)
        const t = (dist - radius) / 0.06
        pulse = Math.exp(-t * t) * 0.35 * fade
      }
      const s = scales[i] * grow * (1 + 0.3 * absorbed + pulse)
      tmpMatrix.makeScale(s, s, s)
      tmpMatrix.setPosition(x, y + BEAD_RADIUS * (s - scales[i] * grow) * 0.8, z)
      mesh.setMatrixAt(i, tmpMatrix)
      mesh.setColorAt(i, tmpColor.copy(beadLight).lerp(beadDeep, absorbed * 0.75))
    }
    mesh.instanceMatrix.needsUpdate = true
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
  })

  return <instancedMesh ref={ref} args={[geometry, material, assets.beads.count]} frustumCulled={false} />
}

/* ---------- Капля и круги на ядре ---------- */

function makeDropGeometry() {
  // капля: острый верх, круглый низ
  const points: Vector2[] = []
  for (let i = 0; i <= 32; i++) {
    const t = (i / 32) * Math.PI
    const r = Math.sin(t) * Math.pow((1 - Math.cos(t)) / 2, 0.65)
    points.push(new Vector2(Math.max(r, 1e-4), Math.cos(t)))
  }
  return new LatheGeometry(points, 48)
}

function Absorption({ assets, anim }: { assets: PadAssets; anim: AnimRef }) {
  const drop = useRef<Mesh>(null)
  const ripple = useRef<Mesh>(null)
  const { dropGeometry, dropMaterial, rippleGeometry, rippleMaterial } = useMemo(
    () => ({
      dropGeometry: makeDropGeometry(),
      dropMaterial: new MeshPhysicalMaterial({
        color: COLORS.drop,
        roughness: 0.02,
        metalness: 0,
        clearcoat: 1,
        ior: 1.33,
        envMapIntensity: 2.4,
        transparent: true,
        opacity: 0.82,
      }),
      rippleGeometry: new RingGeometry(0.86, 1, 96),
      rippleMaterial: new MeshBasicMaterial({
        color: '#e6f2ff',
        transparent: true,
        opacity: 0,
        depthWrite: false,
        side: DoubleSide,
      }),
    }),
    [],
  )

  useEffect(
    () => () => {
      dropGeometry.dispose()
      dropMaterial.dispose()
      rippleGeometry.dispose()
      rippleMaterial.dispose()
    },
    [dropGeometry, dropMaterial, rippleGeometry, rippleMaterial],
  )

  useFrame(() => {
    const d = drop.current
    const r = ripple.current
    if (!d || !r) return
    const hit = impactPoint(assets)
    const surface = assets.coreSurfaceY + BEAD_RADIUS * 2.2
    const { focus, drop: progress } = anim.current
    const active = focus > 0.6

    const fall = remap(progress, 0, IMPACT)
    d.visible = active && progress > 0.001 && progress < IMPACT
    const size = 0.07 * assets.lengthRatio
    d.position.set(hit.x, surface + size + (1 - fall * fall) * 0.55, hit.z)
    d.scale.set(size * 0.85, size * (1.05 + 0.25 * fall), size * 0.85)

    const t = remap(progress, IMPACT, IMPACT + 0.32)
    r.visible = active && t > 0 && t < 1
    r.position.set(hit.x, surface - BEAD_RADIUS * 0.4, hit.z)
    r.scale.setScalar(0.04 + 0.5 * t * assets.lengthRatio)
    ;(r.material as MeshBasicMaterial).opacity = 0.75 * (1 - t)
  })

  return (
    <>
      <mesh ref={drop} geometry={dropGeometry} material={dropMaterial} visible={false} />
      <mesh ref={ripple} geometry={rippleGeometry} material={rippleMaterial} rotation-x={-Math.PI / 2} visible={false} />
    </>
  )
}
