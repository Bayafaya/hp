import { useAppStore } from '@/store/useAppStore'

/**
 * Подсказка и доступная альтернатива клику по 3D-прокладке (клавиатура, скринридеры).
 * Пока сцена не готова — скрыта.
 */
export function LayersToggle() {
  const open = useAppStore((s) => s.layersOpen)
  const ready = useAppStore((s) => s.sceneReady)
  const toggle = useAppStore((s) => s.toggleLayers)
  const noWebGL = useAppStore((s) => s.noWebGL)
  if (noWebGL) return null

  return (
    <button type="button" className="toggle" aria-pressed={open} onClick={toggle} hidden={!ready}>
      <span className="toggle__dot" aria-hidden="true" />
      {open ? 'Собрать прокладку' : 'Раскрыть слои'}
    </button>
  )
}
