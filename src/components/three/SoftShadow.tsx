import { useEffect, useMemo, useRef, type RefObject } from 'react'
import { useFrame } from '@react-three/fiber'
import { CanvasTexture, MeshBasicMaterial, PlaneGeometry, SRGBColorSpace, Vector3, type Mesh } from 'three'
import { COLORS } from '@/config/scene'

export type ShadowAnim = {
  opacity: number
  /** масштаб прокладки (тень растёт вместе с ней) */
  scale: number
  /** центр прокладки в мире */
  anchor: Vector3
}

/** Сдвиг пятна от центра прокладки (в долях её масштаба): вниз по экрану и за неё */
const OFFSET = { down: 1.0, back: 1.2 }
const SIZE = { width: 2.3, height: 0.36 }

const up = new Vector3()
const forward = new Vector3()

/**
 * Мягкое пятно тени под парящей прокладкой (без shadow map — дёшево и всегда мягко).
 * Фон студии — CSS и всегда смотрит на зрителя, поэтому и тень «лежит на фоне»: плоскость
 * повёрнута к камере и при любом её повороте остаётся под прокладкой на экране.
 */
export function SoftShadow({ anim }: { anim: RefObject<ShadowAnim> }) {
  const ref = useRef<Mesh>(null)
  const res = useMemo(() => {
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = 128
    const ctx = canvas.getContext('2d')!
    ctx.fillStyle = '#000'
    ctx.fillRect(0, 0, 128, 128)
    const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64)
    g.addColorStop(0, '#fff')
    g.addColorStop(0.4, '#6a6a6a')
    g.addColorStop(1, '#000')
    ctx.fillStyle = g
    ctx.fillRect(0, 0, 128, 128)
    const map = new CanvasTexture(canvas)
    map.colorSpace = SRGBColorSpace
    return {
      map,
      geometry: new PlaneGeometry(1, 1),
      material: new MeshBasicMaterial({
        color: COLORS.shadow,
        alphaMap: map,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      }),
    }
  }, [])

  useEffect(
    () => () => Object.values(res).forEach((r) => r.dispose()),
    [res],
  )

  useFrame(({ camera }) => {
    const mesh = ref.current
    if (!mesh) return
    const { opacity, scale, anchor } = anim.current
    ;(mesh.material as MeshBasicMaterial).opacity = opacity
    mesh.visible = opacity > 0.005
    if (!mesh.visible) return
    up.set(0, 1, 0).applyQuaternion(camera.quaternion)
    forward.set(0, 0, -1).applyQuaternion(camera.quaternion)
    mesh.quaternion.copy(camera.quaternion)
    mesh.position
      .copy(anchor)
      .addScaledVector(up, -OFFSET.down * scale)
      .addScaledVector(forward, OFFSET.back * scale)
    mesh.scale.set(SIZE.width * scale, SIZE.height * scale, 1)
  })

  return <mesh ref={ref} geometry={res.geometry} material={res.material} />
}
