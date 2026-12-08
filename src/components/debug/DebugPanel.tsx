import { Leva } from 'leva'

/**
 * Панель leva. Компонент грузится лениво и только в режиме #debug (см. App.tsx),
 * поэтому leva не попадает в основной бандл.
 * useControls используйте только в debug-модулях, которые тоже грузятся лениво (пример: scene/debug/LightsDebug.tsx).
 */
export function DebugPanel() {
  return <Leva collapsed={false} />
}
