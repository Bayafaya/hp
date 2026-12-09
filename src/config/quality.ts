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
  /** сетка внутренних слоёв прокладки: [вдоль, поперёк] */
  padSegments: [number, number]
  /** сетка верхнего слоя; на high — плотная (~0.45 мм), стёжка выдавлена в геометрию */
  topSegments: [number, number]
  /** смещать вершины верхнего слоя по рельефу стёжки (видно на силуэте и под углом) */
  displacement: boolean
  /** ширина процедурных текстур верхнего слоя, px */
  textureSize: number
  /** сторона плитки волокон нетканого полотна, px (на 8 мм) */
  fiberSize: number
  /** сетка пухлого распределяющего слоя (на high рельеф выдавлен в геометрию) */
  fluffSegments: [number, number]
  /** разрешение прохода прозрачности (стеклянные гелевые гранулы) относительно экрана */
  transmissionScale: number
  /** слоёв гелевых гранул в ядре */
  beadLayers: 1 | 2 | 3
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
    topSegments: [150, 44],
    displacement: false,
    textureSize: 1024,
    fiberSize: 512,
    fluffSegments: [80, 24],
    transmissionScale: 0.75,
    beadLayers: 2,
    beadDetail: 1,
  },
  high: {
    tier: 'high',
    dpr: [1, 2],
    antialias: true,
    powerPreference: 'high-performance',
    padSegments: [200, 56],
    topSegments: [540, 150],
    displacement: true,
    textureSize: 2048,
    fiberSize: 1024,
    fluffSegments: [340, 96],
    transmissionScale: 1,
    beadLayers: 3,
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
