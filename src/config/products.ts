/**
 * Линейка Levante Premium: данные для HTML-витрины и параметры процедурной 3D-модели.
 * Тексты и цифры — только с упаковки (длина, штук, капли, «до 10 часов защиты», 3D).
 * Модуль не импортирует three — его можно использовать в UI.
 */

export type VariantId = 'daily' | 'day180' | 'day240' | 'daynight' | 'night'

/** Геометрия прокладки в миллиметрах (переводится в единицы сцены в padGeometry.ts) */
export type PadGeometryParams = {
  /** длина, мм */
  length: number
  /** ширина у концов, мм */
  width: number
  /** ширина в самом узком месте, мм */
  waist: number
  /** дополнительное расширение задней части (ночные), мм */
  backFlare: number
  /** «квадратность» концов: 2 — эллипс, больше — прямоугольнее */
  squareness: number
  /** высота «подушки», мм */
  thickness: number
  /** крылышки: вылет от края и длина вдоль прокладки, мм */
  wings: { span: number; length: number } | null
  /** объёмные бортики по краям (3D) */
  barriers: boolean
}

export type Product = {
  id: VariantId
  /** надпись на упаковке */
  line: string
  /** короткое название в переключателе */
  tab: string
  title: string
  description: string
  lengthMm: number
  pieces: number
  /** впитываемость, капель из 7 */
  drops: number
  is3d: boolean
  image: { src: string; width: number; height: number }
  /** основной цвет упаковки */
  color: string
  pad: PadGeometryParams
}

export const MAX_DROPS = 7
export const PROTECTION_HOURS = 10

export const PRODUCTS: Product[] = [
  {
    id: 'daily',
    line: 'Ultra Secure Daily Use',
    tab: 'Daily',
    title: 'Ежедневные',
    description: 'Тонкие ежедневные прокладки для ощущения свежести и чистоты каждый день.',
    lengthMm: 155,
    pieces: 20,
    drops: 1,
    is3d: false,
    image: { src: '/images/pack-daily.webp', width: 900, height: 878 },
    color: '#e3b23c',
    pad: {
      length: 155,
      width: 56,
      waist: 47,
      backFlare: 0,
      squareness: 2.3,
      thickness: 2.2,
      wings: null,
      barriers: false,
    },
  },
  {
    id: 'day180',
    line: 'Ultra Secure Day',
    tab: 'Day 180',
    title: 'Дневные',
    description: 'Дневная защита на лёгкие дни. Анатомическая 3D-форма и крылышки для надёжной фиксации.',
    lengthMm: 180,
    pieces: 16,
    drops: 2,
    is3d: true,
    image: { src: '/images/pack-day-180.webp', width: 900, height: 878 },
    color: '#e8862c',
    pad: {
      length: 180,
      width: 66,
      waist: 53,
      backFlare: 0,
      squareness: 2.4,
      thickness: 3.2,
      wings: { span: 30, length: 58 },
      barriers: true,
    },
  },
  {
    id: 'day240',
    line: 'Ultra Secure Day',
    tab: 'Day 240',
    title: 'Дневные+',
    description: 'Усиленная дневная защита на обильные дни — без протеканий и ощущения влажности.',
    lengthMm: 240,
    pieces: 10,
    drops: 4,
    is3d: true,
    image: { src: '/images/pack-day-240.webp', width: 900, height: 765 },
    color: '#db5a2c',
    pad: {
      length: 240,
      width: 76,
      waist: 60,
      backFlare: 0,
      squareness: 2.4,
      thickness: 3.8,
      wings: { span: 34, length: 66 },
      barriers: true,
    },
  },
  {
    id: 'daynight',
    line: 'Ultra Secure Day & Night',
    tab: 'Day & Night',
    title: 'День и ночь',
    description: 'Универсальная длина для самых обильных дней и спокойной ночи.',
    lengthMm: 290,
    pieces: 8,
    drops: 5,
    is3d: true,
    image: { src: '/images/pack-day-night.webp', width: 900, height: 765 },
    color: '#a71d2a',
    pad: {
      length: 290,
      width: 80,
      waist: 62,
      backFlare: 12,
      squareness: 2.4,
      thickness: 4.2,
      wings: { span: 36, length: 70 },
      barriers: true,
    },
  },
  {
    id: 'night',
    line: 'Ultra Secure Night',
    tab: 'Night',
    title: 'Ночные',
    description: 'Максимальная длина и впитываемость: широкая задняя часть защищает во время сна.',
    lengthMm: 360,
    pieces: 5,
    drops: 7,
    is3d: true,
    image: { src: '/images/pack-night.webp', width: 1000, height: 661 },
    color: '#5e1621',
    pad: {
      length: 360,
      width: 82,
      waist: 62,
      backFlare: 34,
      squareness: 2.5,
      thickness: 4.6,
      wings: { span: 38, length: 74 },
      barriers: true,
    },
  },
]

/** Прокладка, которая играет главную роль в скролл-истории */
export const STORY_VARIANT: VariantId = 'day240'

export function getProduct(id: VariantId): Product {
  return PRODUCTS.find((p) => p.id === id) ?? PRODUCTS[0]
}
