import { useEffect, useMemo, useRef, type RefObject } from 'react'
import { useFrame } from '@react-three/fiber'
import { CanvasTexture, MeshBasicMaterial, PlaneGeometry, SRGBColorSpace, type Mesh } from 'three'
import { COLORS } from '@/config/scene'

/** Мягкое пятно тени под парящей прокладкой (без shadow map — дёшево и всегда мягко) */
export function SoftShadow({ anim }: { anim: RefObject<{ opacity: number }> }) {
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

  useFrame(() => {
    if (!ref.current) return
    const { opacity } = anim.current
    ;(ref.current.material as MeshBasicMaterial).opacity = opacity
    ref.current.visible = opacity > 0.005
  })

  return <mesh ref={ref} geometry={res.geometry} material={res.material} position={[0, -1.0, -1.2]} scale={[2.3, 0.36, 1]} />
}
