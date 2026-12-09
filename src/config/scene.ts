import type { Vector3Tuple } from 'three'

/** Включается добавлением #debug к URL: http://localhost:5173/#debug */
export const IS_DEBUG = typeof window !== 'undefined' && window.location.hash === '#debug'

export const PREFERS_REDUCED_MOTION =
  typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches

/** Узкий «продуктовый» объектив: меньше перспективных искажений, как на студийных рендерах */
export const CAMERA = {
  fov: 30,
  /** ближняя плоскость мала: камеру можно поднести вплотную к волокнам */
  near: 0.1,
  far: 60,
  position: [0, 0, 8] as Vector3Tuple,
}

/** Свободная камера (OrbitControls): пределы и «инерция» */
export const ORBIT = {
  /** ближе — уже рассматривание отдельных волокон, дальше — прокладка теряется в кадре */
  minDistance: 1.2,
  maxDistance: 16,
  /** насколько далеко от центра сцены можно увести точку вращения (сдвиг, приближение к курсору) */
  maxTargetRadius: 2.2,
  /** затухание инерции после отпускания (меньше — дольше «катится») */
  damping: 0.08,
  /** сдвиг указателя (px) между нажатием и отпусканием, после которого это вращение, а не клик */
  clickSlop: 8,
}

export const LIGHTS = {
  ambient: 0.5,
  keyLight: 2.8,
  rim: 1.6,
  environment: 0.5,
  exposure: 1.08,
}

export const COLORS = {
  padWhite: '#ffffff',
  padSide: '#f6f2f1',
  pink: '#f2a7bd',
  flower: '#8d7a86',
  distribution: '#fcfcfd',
  core: '#f8fafd',
  /** оттенок гранулы (множится на прошедший сквозь неё свет) */
  beadTint: '#d8eaff',
  /** цвет поглощения в толще гранулы */
  beadDeep: '#5aa6ff',
  shadow: '#b9858b',
  highlight: '#ff8fae',
  hemiSky: '#ffffff',
  hemiGround: '#f3d5d6',
  rimLight: '#ffd0dc',
}

/** 1 мм в единицах сцены: прокладка 240 мм = 2.4 единицы */
export const MM = 0.01

/** Длина показываемой прокладки (Day 240) в единицах сцены — от неё считается масштаб на экране */
export const PAD_LENGTH = 240 * MM

export const PAD = {
  /** визуальное преувеличение толщины, чтобы «подушка» читалась на экране */
  puffScale: 2,
  /** во сколько раз преувеличить рельеф стёжки при смещении вершин (верх QUALITY.high) */
  reliefScale: 1.6,
  /** подъём кончиков (изгиб, как на рендерах), единицы сцены на 240 мм */
  bend: 0.26,
  /** расстояние между слоями в разобранном виде */
  explodeGap: 0.46,
  /** радиус гелевой гранулы */
  beadRadius: 0.024,
}
