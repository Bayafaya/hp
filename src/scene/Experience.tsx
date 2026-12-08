import { Suspense } from 'react'
import { Canvas } from '@react-three/fiber'
import { AdaptiveDpr, Preload } from '@react-three/drei'
import { CAMERA, COLORS, DPR } from '@/config/scene'
import { World } from './World'

/**
 * Точка входа WebGL: настройки рендерера, камеры и Suspense для ассетов.
 * Контент сцены — в <World />.
 */
export function Experience() {
  return (
    <Canvas
      className="canvas"
      shadows
      dpr={DPR}
      camera={CAMERA}
      gl={{ antialias: true, powerPreference: 'high-performance' }}
      fallback={<p className="no-webgl">Ваш браузер не поддерживает WebGL</p>}
    >
      <color attach="background" args={[COLORS.background]} />
      <Suspense fallback={null}>
        <World />
        <Preload all />
      </Suspense>
      <AdaptiveDpr pixelated />
    </Canvas>
  )
}
