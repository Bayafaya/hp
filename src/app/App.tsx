import { Experience } from '@/scene/Experience'
import { Overlay } from '@/components/ui/Overlay'
import { LoadingScreen } from '@/components/ui/LoadingScreen'
import { DebugPanel } from '@/components/debug/DebugPanel'

/**
 * Корневой компонент: 3D-слой (Canvas) + HTML-слои поверх него.
 * Всё, что относится к WebGL, живёт в src/scene, UI — в src/components/ui.
 */
export function App() {
  return (
    <>
      <Experience />
      <Overlay />
      <LoadingScreen />
      <DebugPanel />
    </>
  )
}
