import { useEffect, useLayoutEffect, useMemo, useRef, type RefObject } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import {
  Color,
  IcosahedronGeometry,
  MathUtils,
  Matrix4,
  MeshBasicMaterial,
  MeshPhysicalMaterial,
  type Group,
  type InstancedMesh,
  type MeshStandardMaterial,
} from 'three'
import type { VariantId } from '@/config/products'
import { COLORS, PAD } from '@/config/scene'
import { QUALITY } from '@/config/quality'
import { smoothstep } from '@/utils/math'
import { BEAD_RADIUS, getPadAssets, padAnisotropy, type PadAssets } from './padAssets'

/** Параметры анимации прокладки — их каждый кадр пишет ProductStage (мутацией, без ре-рендера) */
export type PadAnim = {
  /** 0 — собрана, 1 — разобрана на слои */
  explode: number
  /** индекс подсвеченного слоя 0..3 или -1 */
  highlight: number
}

const HIGHLIGHT_LIFT = 0.1
const HIGHLIGHT_GLOW = 0.12

type AnimRef = RefObject<PadAnim>
type Props = { variant: VariantId; anim: AnimRef }

/** Невидимый материал для «мишеней» клика: не рисуется, но ловит луч */
const hitMaterial = new MeshBasicMaterial({ visible: false })
/** Настоящие сетки плотные — луч по ним не пускаем, для этого есть грубые копии */
const noRaycast = () => {}

/**
 * Процедурная прокладка из 4 слоёв + крылышки + гелевые гранулы.
 * Вся анимация — мутацией в useFrame по объекту anim.
 * У каждой сетки userData.layer — номер слоя (для клика и подсветки при наведении).
 */
export function Pad({ variant, anim }: Props) {
  const gl = useThree((s) => s.gl)
  const assets = useMemo(() => getPadAssets(variant, padAnisotropy(gl)), [variant, gl])
  const layerGroups = useRef<(Group | null)[]>([])
  const lifts = useRef([0, 0, 0, 0])
  const accents = useRef<MeshStandardMaterial[]>([])

  useEffect(() => {
    accents.current = assets.layers.map((l) => l.accent)
  }, [assets])

  useFrame((_, dt) => {
    const a = anim.current
    const e = a.explode
    const gap = PAD.explodeGap
    // сверху вниз: верхний, распределяющий, ядро, основа; центр «стопки» — около ядра
    const offsets = [e * gap * 1.6, e * gap * 0.65, -e * gap * 0.25, -e * gap * 1.1]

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
          <mesh geometry={layer.geometry} material={layer.material} raycast={noRaycast} />
          <mesh geometry={layer.hitGeometry} material={hitMaterial} userData={{ layer: k }} />
          {k === 0 && assets.wing && (
            <>
              <group position={[0, assets.wing.hingeY, assets.wing.hingeZ]}>
                <mesh geometry={assets.wing.geometry} material={assets.wing.material} userData={{ layer: 0 }} />
              </group>
              <group rotation-y={Math.PI}>
                <group position={[0, assets.wing.hingeY, assets.wing.hingeZ]}>
                  <mesh geometry={assets.wing.geometry} material={assets.wing.material} userData={{ layer: 0 }} />
                </group>
              </group>
            </>
          )}
          {k === 2 && <Beads key={variant} assets={assets} anim={anim} />}
        </group>
      ))}
    </group>
  )
}

/* ---------- Гелевые гранулы ---------- */

const tmpMatrix = new Matrix4()
const tmpColor = new Color()
const beadTint = new Color(COLORS.beadTint)
const white = new Color('#ffffff')

function Beads({ assets, anim }: { assets: PadAssets; anim: AnimRef }) {
  const ref = useRef<InstancedMesh>(null)
  const last = useRef(-1)
  const { geometry, material } = useMemo(
    () => ({
      geometry: new IcosahedronGeometry(BEAD_RADIUS, QUALITY.beadDetail),
      // набухший гель: прозрачное «стекло», синева — от поглощения в толще шарика (attenuation),
      // сквозь гранулы видны преломлённые волокна ядра (transmission — отдельный проход рендера)
      material: new MeshPhysicalMaterial({
        color: '#ffffff',
        metalness: 0,
        roughness: 0.02,
        transmission: 1,
        thickness: BEAD_RADIUS * 2,
        ior: 1.42,
        attenuationColor: new Color(COLORS.beadDeep),
        attenuationDistance: BEAD_RADIUS * 7,
        specularIntensity: 1,
        clearcoat: 0.5,
        clearcoatRoughness: 0.02,
        // яркие блики студии на «стекле» — как на фото
        envMapIntensity: 4,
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

  // instanceColor должен существовать до первого рендера, иначе шейдер соберётся без него.
  // Чуть разный оттенок у гранул — живее, чем одинаковые шарики
  useLayoutEffect(() => {
    const mesh = ref.current
    if (!mesh) return
    for (let i = 0; i < assets.beads.count; i++) {
      const t = ((i * 0.618034) % 1) * 0.8
      mesh.setColorAt(i, tmpColor.copy(white).lerp(beadTint, t))
    }
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
  }, [assets])

  useFrame(() => {
    const mesh = ref.current
    if (!mesh) return
    const e = anim.current.explode
    if (Math.abs(e - last.current) < 1e-4) return
    last.current = e

    // гранулы «вырастают», пока слои расходятся
    const grow = smoothstep(0.15, 0.75, e)
    mesh.visible = grow > 0.001
    if (!mesh.visible) return

    const { positions, scales, count } = assets.beads
    for (let i = 0; i < count; i++) {
      const s = scales[i] * grow
      tmpMatrix.makeScale(s, s, s)
      tmpMatrix.setPosition(positions[i * 3], positions[i * 3 + 1], positions[i * 3 + 2])
      mesh.setMatrixAt(i, tmpMatrix)
    }
    mesh.instanceMatrix.needsUpdate = true
  })

  return (
    <instancedMesh
      ref={ref}
      args={[geometry, material, assets.beads.count]}
      frustumCulled={false}
      raycast={noRaycast}
    />
  )
}
