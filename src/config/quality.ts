/**
 * Уровень качества графики, определяется один раз при старте по устройству.
 * Для проверки на десктопе можно форсировать: ?quality=low или ?quality=high
 *
 * Модуль не импортирует three в рантайме — его можно использовать и в HTML-UI.
 */

export type QualityTier = 'low' | 'high'

type QualitySettings = {
  tier: QualityTier
  /** [min, max] — PerformanceMonitor плавно двигает DPR внутри этого диапазона */
  dpr: [number, number]
  antialias: boolean
  powerPreference: WebGLPowerPreference
  /** сетка верхнего слоя прокладки: [вдоль, поперёк] */
  padSegments: [number, number]
  /** ширина canvas-текстур верхнего слоя, px */
  textureSize: number
  /** слоёв гелевых гранул в ядре (1 или 2) */
  beadLayers: 1 | 2
  /** детализация сферы гранулы (IcosahedronGeometry detail) */
  beadDetail: number
}

const PRESETS: Record<QualityTier, QualitySettings> = {
  low: {
    tier: 'low',
    dpr: [0.75, 1.5],
    antialias: false,
    powerPreference: 'default',
    padSegments: [130, 38],
    textureSize: 1024,
    beadLayers: 1,
    beadDetail: 1,
  },
  high: {
    tier: 'high',
    dpr: [1, 2],
    antialias: true,
    powerPreference: 'high-performance',
    padSegments: [200, 56],
    textureSize: 2048,
    beadLayers: 2,
    beadDetail: 2,
  },
}

const hasWindow = typeof window !== 'undefined'

/** Телефон/планшет: сенсорный ввод или узкий экран */
export const IS_MOBILE =
  hasWindow &&
  (window.matchMedia('(pointer: coarse)').matches || window.matchMedia('(max-width: 768px)').matches)

function detectTier(): QualityTier {
  if (!hasWindow) return 'high'

  const forced = new URLSearchParams(window.location.search).get('quality')
  if (forced === 'low' || forced === 'high') return forced

  const nav = navigator as Navigator & { deviceMemory?: number }
  const weakCpu = (nav.hardwareConcurrency ?? 8) <= 4
  const lowMemory = (nav.deviceMemory ?? 8) <= 4

  return IS_MOBILE || weakCpu || lowMemory ? 'low' : 'high'
}

export const QUALITY = PRESETS[detectTier()]
