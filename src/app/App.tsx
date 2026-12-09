import { lazy, Suspense } from 'react'
import { LoadingScreen } from '@/components/ui/LoadingScreen'
import { LayersToggle } from '@/components/ui/LayersToggle'
import { IS_DEBUG } from '@/config/scene'

/**
 * 3D (three.js + R3F + drei) — отдельный чанк, грузится лениво.
 * Лёгкий HTML-слой (экран загрузки, кнопка) показывается сразу, не дожидаясь ~1 МБ JS.
 */
const Experience = lazy(() => import('@/scene/Experience').then((m) => ({ default: m.Experience })))

/** leva попадает в сборку только как отдельный чанк и грузится только в #debug */
const DebugPanel = IS_DEBUG
  ? lazy(() => import('@/components/debug/DebugPanel').then((m) => ({ default: m.DebugPanel })))
  : null

/**
 * Одна сцена: прокладка крупно на весь экран. Клик по ней (или кнопка) раскрывает слои.
 * Всё, что относится к WebGL, живёт в src/scene, UI — в src/components/ui.
 */
export function App() {
  return (
    <>
      <main className="stage">
        <h1 className="visually-hidden">Levante Premium — прокладка в 3D</h1>
        <Suspense fallback={null}>
          <Experience />
        </Suspense>
        <LayersToggle />
      </main>
      <LoadingScreen />
      {DebugPanel && (
        <Suspense fallback={null}>
          <DebugPanel />
        </Suspense>
      )}
    </>
  )
}
