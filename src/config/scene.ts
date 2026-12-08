import type { Vector3Tuple } from 'three'

/** Включается добавлением #debug к URL: http://localhost:5173/#debug */
export const IS_DEBUG = typeof window !== 'undefined' && window.location.hash === '#debug'

export const CAMERA = {
  fov: 45,
  near: 0.1,
  far: 200,
  position: [4, 3, 6] as Vector3Tuple,
}

/** [min, max] — R3F подстраивает pixel ratio под устройство */
export const DPR: [number, number] = [1, 2]

export const COLORS = {
  background: '#0e0f13',
  floor: '#1a1c22',
  accent: '#ff6b3d',
}
