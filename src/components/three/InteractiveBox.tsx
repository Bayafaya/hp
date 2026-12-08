import { useRef, useState } from 'react'
import { useFrame, type ThreeElements } from '@react-three/fiber'
import type { Mesh } from 'three'
import { useAppStore } from '@/store/useAppStore'
import { useCursor } from '@react-three/drei'
import { COLORS } from '@/config/scene'

/** Пример интерактивного объекта: анимация в useFrame + клик пишет в глобальный стор. */
export function InteractiveBox(props: ThreeElements['mesh']) {
  const ref = useRef<Mesh>(null)
  const [hovered, setHovered] = useState(false)
  const increment = useAppStore((s) => s.increment)

  useCursor(hovered)

  useFrame((_, delta) => {
    if (!ref.current) return
    ref.current.rotation.y += delta * 0.6
  })

  return (
    <mesh
      {...props}
      ref={ref}
      castShadow
      scale={hovered ? 1.1 : 1}
      onPointerOver={(e) => {
        e.stopPropagation()
        setHovered(true)
      }}
      onPointerOut={() => setHovered(false)}
      onClick={(e) => {
        e.stopPropagation()
        increment()
      }}
    >
      <boxGeometry />
      <meshStandardMaterial color={hovered ? '#ffffff' : COLORS.accent} roughness={0.4} />
    </mesh>
  )
}
