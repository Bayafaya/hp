import { Suspense, useEffect, useState } from 'react'
import { Canvas } from '@react-three/fiber'
import { PerformanceMonitor, Preload, useProgress } from '@react-three/drei'
import { NeutralToneMapping } from 'three'
import { CAMERA, LIGHTS } from '@/config/scene'
import { QUALITY } from '@/config/quality'
import { useAppStore } from '@/store/useAppStore'
import { isCanvasCovered } from '@/utils/scroll'
import { World } from './World'

const [DPR_MIN, DPR_MAX] = QUALITY.dpr

/**
 * Точка входа WebGL: настройки рендерера, камеры и Suspense для ассетов.
 * Canvas прозрачный и лежит под страницей (fixed): фон даёт CSS, прокладку ведёт скролл.
 * Модуль грузится лениво (см. App.tsx).
 */
export function Experience() {
  const [dpr, setDpr] = useState(DPR_MAX)
  // Когда canvas целиком закрыт непрозрачными секциями — не рендерим (батарея, нагрев телефона)
  const covered = useAppStore((s) => isCanvasCovered(s.chapters, s.scrollY, s.viewportH))

  return (
    <Canvas
      className="canvas"
      dpr={dpr}
      camera={CAMERA}
      frameloop={covered ? 'never' : 'always'}
      gl={{
        antialias: QUALITY.antialias,
        powerPreference: QUALITY.powerPreference,
        alpha: true,
        // Neutral сохраняет белый белым и цвета упаковки — ACES (по умолчанию) делает белое серым
        toneMapping: NeutralToneMapping,
        toneMappingExposure: LIGHTS.exposure,
      }}
      fallback={<NoWebGL />}
    >
      {/* Если FPS проседает — плавно снижаем DPR, при стабильно хорошем — возвращаем */}
      <PerformanceMonitor
        factor={1}
        flipflops={3}
        onChange={({ factor }) => setDpr(roundQuarter(DPR_MIN + (DPR_MAX - DPR_MIN) * factor))}
        onFallback={() => setDpr(DPR_MIN)}
      />
      <ProgressBridge />
      <Suspense fallback={null}>
        <World />
        <Preload all />
        <SceneReady />
      </Suspense>
    </Canvas>
  )
}

function roundQuarter(value: number) {
  return Math.round(value * 4) / 4
}

/** Без WebGL сайт остаётся обычной страницей: снимаем экран загрузки */
function NoWebGL() {
  useEffect(() => {
    useAppStore.getState().setSceneReady()
  }, [])
  return null
}

/** Передаёт прогресс загрузчика three.js в стор, чтобы HTML-экран загрузки не тянул three в основной бандл. */
function ProgressBridge() {
  const progress = useProgress((s) => s.progress)
  useEffect(() => {
    useAppStore.getState().setLoadProgress(progress)
  }, [progress])
  return null
}

/** Монтируется только когда всё внутри Suspense загружено. */
function SceneReady() {
  useEffect(() => {
    useAppStore.getState().setSceneReady()
  }, [])
  return null
}
