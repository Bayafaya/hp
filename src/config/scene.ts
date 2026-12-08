import type { Vector3Tuple } from 'three'

/** Включается добавлением #debug к URL: http://localhost:5173/#debug */
export const IS_DEBUG = typeof window !== 'undefined' && window.location.hash === '#debug'

export const PREFERS_REDUCED_MOTION =
  typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches

/** Узкий «продуктовый» объектив: меньше перспективных искажений, как на студийных рендерах */
export const CAMERA = {
  fov: 30,
  near: 0.5,
  far: 60,
  position: [0, 0, 8] as Vector3Tuple,
}

export const LIGHTS = {
  ambient: 0.5,
  keyLight: 2.8,
  rim: 1.6,
  environment: 0.5,
  exposure: 1.0,
}

export const COLORS = {
  padWhite: '#ffffff',
  padSide: '#f6f2f1',
  pink: '#f2a7bd',
  pinkDeep: '#e5869f',
  flower: '#8d7a86',
  barrier: 'rgba(244, 150, 180, 0.32)',
  distribution: '#f3f6fb',
  core: '#f8fafd',
  beadLight: '#8cc0f5',
  beadDeep: '#2f6fd0',
  drop: '#d9ecff',
  gold: '#d6a23e',
  shadow: '#b9858b',
  highlight: '#ff8fae',
  hemiSky: '#ffffff',
  hemiGround: '#f3d5d6',
  rimLight: '#ffd0dc',
}

/** 1 мм в единицах сцены: прокладка 240 мм = 2.4 единицы */
export const MM = 0.01

/** Длина прокладки из истории в единицах сцены — от неё считается масштаб на экране */
export const STORY_PAD_LENGTH = 240 * MM

export const PAD = {
  /** визуальное преувеличение толщины, чтобы «подушка» читалась на экране */
  puffScale: 2,
  /** подъём кончиков (изгиб, как на рендерах), единицы сцены на 240 мм */
  bend: 0.16,
  /** расстояние между слоями в разобранном виде */
  explodeGap: 0.46,
  /** радиус гелевой гранулы */
  beadRadius: 0.024,
}
