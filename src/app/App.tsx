import { lazy, Suspense } from 'react'
import { Page } from '@/components/ui/Page'
import { Overlay } from '@/components/ui/Overlay'
import { LoadingScreen } from '@/components/ui/LoadingScreen'
import { IS_DEBUG } from '@/config/scene'

/**
 * 3D (three.js + R3F + drei) — отдельный чанк, грузится лениво.
 * Лёгкий HTML-слой (страница, экран загрузки) показывается сразу, не дожидаясь ~1 МБ JS.
 */
const Experience = lazy(() => import('@/scene/Experience').then((m) => ({ default: m.Experience })))

/** leva попадает в сборку только как отдельный чанк и грузится только в #debug */
const DebugPanel = IS_DEBUG
  ? lazy(() => import('@/components/debug/DebugPanel').then((m) => ({ default: m.DebugPanel })))
  : null

/**
 * Корневой компонент: fixed-canvas с 3D-прокладкой под скроллящейся страницей + HUD.
 * Всё, что относится к WebGL, живёт в src/scene, UI — в src/components/ui.
 */
export function App() {
  return (
    <>
      <Suspense fallback={null}>
        <Experience />
      </Suspense>
      <Page />
      <Overlay />
      <LoadingScreen />
      {DebugPanel && (
        <Suspense fallback={null}>
          <DebugPanel />
        </Suspense>
      )}
    </>
  )
}
