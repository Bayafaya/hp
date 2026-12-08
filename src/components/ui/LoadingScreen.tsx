import { useAppStore } from '@/store/useAppStore'
import { Logo } from './parts/Logo'

/**
 * Экран загрузки: виден, пока грузится 3D-чанк и собирается прокладка.
 * Прогресс приходит из стора (его пишет сцена), поэтому здесь нет импорта three/drei.
 */
export function LoadingScreen() {
  const progress = useAppStore((s) => s.loadProgress)
  const ready = useAppStore((s) => s.sceneReady)

  // Пока JS сцены ещё грузится, прогресс 0 — показываем небольшую полоску, чтобы было видно, что идёт загрузка
  const scale = Math.max(progress, 8) / 100

  return (
    <div className={`loading ${ready ? 'loading--done' : ''}`} aria-hidden={ready} role="status">
      <Logo className="loading__logo" />
      <div className="loading__track">
        <div className="loading__bar" style={{ transform: `scaleX(${scale})` }} />
      </div>
    </div>
  )
}
