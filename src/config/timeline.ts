/**
 * Режиссура скролла: какие позы принимает 3D-прокладка в каждой главе страницы.
 *
 * Глава = <section data-chapter="…"> в HTML. Прогресс главы 0→1 идёт от момента,
 * когда её верх касается верха экрана, до момента, когда её низ касается низа экрана
 * (для sticky-глав это ровно время «залипания»). Между главами позы интерполируются,
 * пока следующая глава въезжает на экран.
 *
 * Модуль без three — его читают и сцена, и HTML-UI.
 */

export const CHAPTERS = [
  'hero',
  'intro',
  'layers',
  'absorb',
  'thin',
  'grip',
  'hours',
  'trust',
  'gallery',
  'lineup',
  'finale',
] as const

export type ChapterId = (typeof CHAPTERS)[number]

export type Pose = {
  /** позиция центра, доля ширины/высоты экрана (0 — центр). m* — для портретных экранов */
  x: number
  y: number
  mx: number
  my: number
  /** длина прокладки на экране, доля min(ширина, 1.6·высота). msize — для портрета */
  size: number
  msize: number
  /** крен в плоскости экрана / наклон к камере / поворот вокруг нормали прокладки, рад */
  rz: number
  rx: number
  ry: number
  /** 0 — собрана, 1 — разобрана на слои */
  explode: number
  /** 0→1 — «наезд» на впитывающее ядро, верхние слои уходят из кадра */
  focus: number
  /** 0→1 — падение капли и волна впитывания */
  drop: number
  /** 0→1 — крылышки загибаются */
  wings: number
  /** 0→1 — заполнение золотого кольца «10 часов» */
  ring: number
  ringShow: number
  /** мягкая тень под прокладкой */
  shadow: number
}

export type Keyframe = { chapter: ChapterId; at: number; pose: Pose }

const HERO: Pose = {
  x: 0.2,
  y: -0.02,
  mx: 0,
  my: -0.08,
  size: 0.5,
  msize: 0.8,
  rz: 0.42,
  rx: 0.95,
  ry: 0.55,
  explode: 0,
  focus: 0,
  drop: 0,
  wings: 0,
  ring: 0,
  ringShow: 0,
  shadow: 1,
}

function build() {
  const out: Keyframe[] = []
  let prev = HERO
  const key = (chapter: ChapterId, at: number, patch: Partial<Pose> = {}) => {
    prev = { ...prev, ...patch }
    out.push({ chapter, at, pose: prev })
  }

  key('hero', 0)

  key('intro', 0, { x: 0.31, y: 0.02, my: 0.25, size: 0.34, msize: 0.72, rz: 0.18, rx: 1.22, ry: 0.12 })
  key('intro', 1, { rz: 0.05, rx: 1.3, ry: -0.12 })

  // Разбор на слои — как на инфографике
  key('layers', 0, { x: -0.19, y: -0.02, mx: 0, my: 0.15, size: 0.48, msize: 0.84, rz: 0.06, rx: 0.5, ry: -0.5 })
  key('layers', 0.18, { explode: 1 })
  key('layers', 1, { ry: -0.28 })

  // Наезд на ядро, капля, волна впитывания
  key('absorb', 0)
  key('absorb', 0.2, {
    focus: 1,
    x: 0.3,
    y: -0.08,
    mx: 0,
    my: 0.17,
    size: 0.78,
    msize: 1.5,
    rz: 0.1,
    rx: 0.7,
    ry: -0.55,
    shadow: 0,
  })
  key('absorb', 0.28, { drop: 0 })
  key('absorb', 0.85, { drop: 1 })
  key('absorb', 1)

  // Собирается обратно и встаёт ребром — видно, какая она тонкая
  key('thin', 0, { explode: 0, focus: 0, drop: 0, x: 0.17, y: -0.03, my: 0.16, size: 0.56, msize: 0.92, rz: 0, rx: 0.1, ry: 0, shadow: 1 })
  key('thin', 1, { rx: 0.2, ry: 0.32 })

  // Крылышки загибаются
  key('grip', 0, { x: -0.2, y: 0.04, my: 0.2, size: 0.56, msize: 1.1, rz: 0, rx: 0.5, ry: 1.05 })
  key('grip', 0.45, { wings: 1, rx: 0.36, ry: 1.25 })
  key('grip', 1, { ry: 1.4 })

  // 10 часов: золотое кольцо заполняется
  key('hours', 0, { wings: 0, x: 0.2, y: -0.01, my: 0.14, size: 0.42, msize: 0.72, rz: 0.4, rx: 0.95, ry: 0.5, ring: 0, ringShow: 1 })
  key('hours', 0.85, { ring: 1, ry: 0.5 + Math.PI })
  key('hours', 1)

  // Непрозрачные секции наезжают «шторкой» — поза держится, пока экран не закрыт
  key('trust', 0)

  // Витрина: прокладка выбранного варианта слева
  key('lineup', 0, { x: -0.21, y: -0.03, mx: 0, my: 0.235, size: 0.36, msize: 0.6, rz: 0.42, rx: 0.98, ry: 0.55, ring: 0, ringShow: 0 })
  key('lineup', 1, { ry: 0.85 })
  key('finale', 0)

  return out
}

export const TIMELINE: Keyframe[] = build()
export const INITIAL_POSE: Pose = { ...HERO, ry: HERO.ry - 1.4, rx: HERO.rx + 0.4, size: HERO.size * 0.75, msize: HERO.msize * 0.75 }

/** Количество слоёв и их подсветка по прогрессу главы «layers» */
export const LAYER_COUNT = 4
const LAYER_FROM = 0.22

/** Индекс подсвеченного слоя 0..3 или -1, пока прокладка ещё разбирается */
export function activeLayer(progress: number) {
  if (progress < LAYER_FROM) return -1
  return Math.min(LAYER_COUNT - 1, Math.floor(((progress - LAYER_FROM) / (1 - LAYER_FROM)) * LAYER_COUNT))
}
