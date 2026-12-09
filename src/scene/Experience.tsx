import { Suspense, useEffect, useState } from 'react'
import { Canvas, useThree } from '@react-three/fiber'
import { PerformanceMonitor, useProgress } from '@react-three/drei'
import { NeutralToneMapping, type Object3D } from 'three'
import { CAMERA, LIGHTS } from '@/config/scene'
import { QUALITY } from '@/config/quality'
import { useAppStore } from '@/store/useAppStore'
import { World } from './World'

const [DPR_MIN, DPR_MAX] = QUALITY.dpr

/**
 * Точка входа WebGL: настройки рендерера, камеры и Suspense для ассетов.
 * Canvas прозрачный и занимает весь экран: фон-студию даёт CSS.
 * Модуль грузится лениво (см. App.tsx).
 */
export function Experience() {
  return HAS_WEBGL ? <Scene /> : <NoWebGL />
}

/** Пробный контекст: fallback-содержимое <canvas> браузер показывает только без canvas вообще, не без WebGL */
const HAS_WEBGL = (() => {
  try {
    const gl = document.createElement('canvas').getContext('webgl2')
    gl?.getExtension('WEBGL_lose_context')?.loseContext()
    return !!gl
  } catch {
    return false
  }
})()

function Scene() {
  const [dpr, setDpr] = useState(DPR_MAX)
  // пока шейдеры компилируются (экран загрузки ещё виден), кадры не рисуем — иначе первый кадр ждал бы компиляцию
  const ready = useAppStore((s) => s.sceneReady)

  return (
    <Canvas
      className="canvas"
      dpr={dpr}
      camera={CAMERA}
      frameloop={ready ? 'always' : 'never'}
      // проход прозрачности (гелевые гранулы): на телефоне — в половину разрешения
      onCreated={({ gl }) => {
        gl.transmissionResolutionScale = QUALITY.transmissionScale
      }}
      gl={{
        antialias: QUALITY.antialias,
        powerPreference: QUALITY.powerPreference,
        alpha: true,
        // Neutral сохраняет белый белым и цвета упаковки — ACES (по умолчанию) делает белое серым
        toneMapping: NeutralToneMapping,
        toneMappingExposure: LIGHTS.exposure,
      }}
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
        <SceneReady />
      </Suspense>
    </Canvas>
  )
}

function roundQuarter(value: number) {
  return Math.round(value * 4) / 4
}

/** Без WebGL: снимаем экран загрузки и объясняем, почему нет прокладки */
function NoWebGL() {
  useEffect(() => {
    useAppStore.getState().setNoWebGL()
  }, [])
  return <p className="no-webgl">Браузер не поддерживает 3D-графику (WebGL) — откройте страницу в Chrome, Safari или Firefox.</p>
}

/** Передаёт прогресс загрузчика three.js в стор, чтобы HTML-экран загрузки не тянул three в основной бандл. */
function ProgressBridge() {
  const progress = useProgress((s) => s.progress)
  useEffect(() => {
    useAppStore.getState().setLoadProgress(progress)
  }, [progress])
  return null
}

/**
 * Монтируется, когда всё внутри Suspense загружено. Перед тем как убрать экран загрузки,
 * компилирует шейдеры всех материалов — и скрытых внутренних слоёв тоже, — параллельно
 * (KHR_parallel_shader_compile), не блокируя страницу. Затем рисует один кадр со всеми слоями
 * (его не видно под экраном загрузки): так собираются варианты шейдеров для прохода прозрачности
 * стеклянных гранул. Иначе первый клик «Раскрыть» подвисал бы на ~0,3 с.
 */
function SceneReady() {
  const get = useThree((s) => s.get)
  useEffect(() => {
    let alive = true
    const { gl, scene, camera } = get()
    gl.compileAsync(scene, camera)
      .catch(() => {})
      .finally(() => {
        if (!alive) return
        const hidden: Object3D[] = []
        scene.traverse((o) => {
          if (o.visible) return
          hidden.push(o)
          o.visible = true
        })
        gl.render(scene, camera)
        for (const o of hidden) o.visible = false
        useAppStore.getState().setSceneReady()
      })
    return () => {
      alive = false
    }
  }, [get])
  return null
}
