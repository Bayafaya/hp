import { BufferGeometry, ExtrudeGeometry, Float32BufferAttribute, Shape } from 'three'
import type { PadGeometryParams } from '@/config/products'
import { MM, PAD } from '@/config/scene'
import { seededRandom, smoothstep } from '@/utils/math'

/**
 * Процедурная геометрия прокладки.
 *
 * Система координат слоя: X — вдоль прокладки, Z — поперёк, Y — вверх (нормаль верхней стороны).
 * Контур — суперэллипс с «талией»: |x/a|^n + |z/b(x)|^n = 1, где b(x) сужается к центру.
 * Поверхность строится структурированной сеткой (столбцы вдоль X, строки поперёк),
 * поэтому край совпадает с контуром точно, без alpha-вырезов.
 */

export type Outline = {
  /** половина длины, единицы сцены */
  half: number
  /** максимальная полуширина контура */
  maxHalfWidth: number
  /** полуширина контура в точке x (0 на кончиках) */
  edgeZ: (x: number) => number
}

export type OutlineParams = {
  length: number
  width: number
  waist: number
  backFlare: number
  squareness: number
}

/** Контур в миллиметрах → в единицах сцены */
export function makeOutline({ length, width, waist, backFlare, squareness }: OutlineParams): Outline {
  const half = (length * MM) / 2
  const w = width * MM
  const wa = waist * MM
  const flare = backFlare * MM
  const n = squareness

  const bodyHalfWidth = (x: number) => {
    const u = x / half
    const waistBump = Math.exp(-(u * u) / (2 * 0.3 * 0.3))
    return w / 2 - ((w - wa) / 2) * waistBump + (flare / 2) * smoothstep(0.05, 0.75, u)
  }

  const edgeZ = (x: number) => {
    const ax = Math.min(1, Math.abs(x) / half)
    return bodyHalfWidth(x) * Math.pow(1 - Math.pow(ax, n), 1 / n)
  }

  let maxHalfWidth = 0
  for (let i = 0; i <= 200; i++) maxHalfWidth = Math.max(maxHalfWidth, edgeZ(-half + (2 * half * i) / 200))

  return { half, maxHalfWidth, edgeZ }
}

/** Распределение столбцов: гуще к кончикам, где кривизна контура больше */
export function columnX(half: number, i: number, cols: number) {
  const u = -1 + (2 * i) / cols
  return half * (0.5 * u + 0.5 * Math.sin((u * Math.PI) / 2))
}

/** Высота поверхности в точке (x, z); d — расстояние до края контура (≥ 0) */
export type HeightFn = (x: number, z: number, d: number) => number

/** Изгиб «лодочкой»: кончики приподняты, как у настоящей прокладки на рендерах */
export const makeBend = (padHalf: number) => {
  const amount = PAD.bend * (padHalf / 1.2)
  return (x: number) => amount * (x / padHalf) * (x / padHalf)
}

function segmentDistance(px: number, pz: number, ax: number, az: number, bx: number, bz: number) {
  const dx = bx - ax
  const dz = bz - az
  const len2 = dx * dx + dz * dz
  let t = len2 > 0 ? ((px - ax) * dx + (pz - az) * dz) / len2 : 0
  t = t < 0 ? 0 : t > 1 ? 1 : t
  const ex = ax + dx * t - px
  const ez = az + dz * t - pz
  return Math.sqrt(ex * ex + ez * ez)
}

type SlabOptions = {
  outline: Outline
  cols: number
  rows: number
  top: HeightFn
  bottom: HeightFn
  bend: (x: number) => number
  /** полуширина области UV (совпадает с canvas-текстурой слоя) */
  uvHalfWidth: number
}

/**
 * Замкнутый «пласт»: верхняя поверхность (группа 0), нижняя (1) и боковая стенка (2).
 * Отдельные вершины на каждой стороне — край получается чётким, как прессованный шов.
 */
export function buildSlab({ outline, cols: N, rows: M, top, bottom, bend, uvHalfWidth }: SlabOptions) {
  const { half } = outline
  const xs = new Float64Array(N + 1)
  const es = new Float64Array(N + 1)
  for (let i = 0; i <= N; i++) {
    xs[i] = columnX(half, i, N)
    es[i] = i === 0 || i === N ? 0 : outline.edgeZ(xs[i])
  }
  const vs = new Float64Array(M + 1)
  for (let j = 0; j <= M; j++) {
    const w = -1 + (2 * j) / M
    vs[j] = 0.45 * w + 0.55 * Math.sin((w * Math.PI) / 2)
  }

  /** расстояние до контура: ищем от своего столбца в обе стороны, пока |dx| < найденного */
  const distanceToEdge = (i: number, x: number, az: number) => {
    let best = Infinity
    for (let k = i; k < N; k++) {
      if (xs[k] - x > best) break
      const d = segmentDistance(x, az, xs[k], es[k], xs[k + 1], es[k + 1])
      if (d < best) best = d
    }
    for (let k = i - 1; k >= 0; k--) {
      if (x - xs[k + 1] > best) break
      const d = segmentDistance(x, az, xs[k], es[k], xs[k + 1], es[k + 1])
      if (d < best) best = d
    }
    return best
  }

  const stride = M + 1
  const gridCount = (N + 1) * stride
  const loopLength = 2 * N
  const vertexCount = gridCount * 2 + loopLength * 2
  const positions = new Float32Array(vertexCount * 3)
  const uvs = new Float32Array(vertexCount * 2)
  const topY = new Float64Array(gridCount)
  const bottomY = new Float64Array(gridCount)

  const setVertex = (index: number, x: number, y: number, z: number, u: number, v: number) => {
    positions[index * 3] = x
    positions[index * 3 + 1] = y
    positions[index * 3 + 2] = z
    uvs[index * 2] = u
    uvs[index * 2 + 1] = v
  }

  for (let i = 0; i <= N; i++) {
    const x = xs[i]
    const b = bend(x)
    const u = (x + half) / (2 * half)
    for (let j = 0; j <= M; j++) {
      const z = es[i] * vs[j]
      const d = distanceToEdge(i, x, Math.abs(z))
      const g = i * stride + j
      topY[g] = top(x, z, d) + b
      bottomY[g] = bottom(x, z, d) + b
      const v = (z + uvHalfWidth) / (2 * uvHalfWidth)
      setVertex(g, x, topY[g], z, u, v)
      setVertex(gridCount + g, x, bottomY[g], z, u, v)
    }
  }

  // обход края: верхняя кромка (+Z) слева направо, нижняя (−Z) справа налево
  const loopGrid = (k: number) => (k <= N ? k * stride + M : (2 * N - k) * stride)
  const sideTop = gridCount * 2
  const sideBottom = sideTop + loopLength
  for (let k = 0; k < loopLength; k++) {
    const g = loopGrid(k)
    const x = positions[g * 3]
    const z = positions[g * 3 + 2]
    setVertex(sideTop + k, x, topY[g], z, k / loopLength, 1)
    setVertex(sideBottom + k, x, bottomY[g], z, k / loopLength, 0)
  }

  const index: number[] = []
  for (let i = 0; i < N; i++) {
    for (let j = 0; j < M; j++) {
      const a = i * stride + j
      const b = a + stride
      const c = a + 1
      const d = b + 1
      index.push(a, c, b, b, c, d)
    }
  }
  const topCount = index.length
  for (let i = 0; i < N; i++) {
    for (let j = 0; j < M; j++) {
      const a = gridCount + i * stride + j
      const b = a + stride
      const c = a + 1
      const d = b + 1
      index.push(a, b, c, b, d, c)
    }
  }
  const bottomCount = index.length - topCount
  for (let k = 0; k < loopLength; k++) {
    const k2 = (k + 1) % loopLength
    const a = sideTop + k
    const b = sideTop + k2
    const c = sideBottom + k
    const d = sideBottom + k2
    index.push(a, c, b, b, c, d)
  }
  const sideCount = index.length - topCount - bottomCount

  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3))
  geometry.setAttribute('uv', new Float32BufferAttribute(uvs, 2))
  geometry.setIndex(index)
  geometry.addGroup(0, topCount, 0)
  geometry.addGroup(topCount, bottomCount, 1)
  geometry.addGroup(topCount + bottomCount, sideCount, 2)
  geometry.computeVertexNormals()
  geometry.computeBoundingSphere()
  return geometry
}

/** Расстояние до эллипса (приближение f/|∇f|, точное около кривой) */
function ellipseDistance(x: number, z: number, cx: number, a: number, b: number) {
  const dx = x - cx
  const f = (dx / a) * (dx / a) + (z / b) * (z / b) - 1
  const gx = dx / (a * a)
  const gz = z / (b * b)
  return f / Math.max(2 * Math.sqrt(gx * gx + gz * gz), 1e-6)
}

/** Рисунок тиснения верхнего слоя — общий для геометрии и текстур */
export function padOrnament(p: PadGeometryParams, outline: Outline) {
  const L = p.length * MM
  const waistHalf = outline.edgeZ(0)
  const center = { a: Math.min(0.27 * L, 72 * MM), b: Math.max(waistHalf - 10 * MM, 12 * MM) }
  const ends = p.wings
    ? { cx: Math.min(0.37 * L, 0.5 * L - 26 * MM), a: Math.min(0.1 * L, 26 * MM), b: (p.width * MM) / 2 - 12 * MM }
    : null
  /** линия объёмного бортика: отступ от края */
  const barrierInset = 8.5 * MM
  const barrierReach = 0.4 * L
  return { center, ends, barrierInset, barrierReach, waistHalf }
}

/** Пухлый верхний слой с оттиснутыми каналами и бортиками */
export function pillowHeight(p: PadGeometryParams, outline: Outline): HeightFn {
  const puff = p.thickness * MM * PAD.puffScale
  const rimWidth = 2.4 * MM
  const rampWidth = Math.min(12, p.width * 0.17) * MM
  const rimHeight = 0.35 * MM
  const grooveWidth = 1.7 * MM
  const grooveDepth = 0.36 * puff
  const o = padOrnament(p, outline)
  const L = p.length * MM

  return (x, z, d) => {
    const ramp = smoothstep(rimWidth, rimWidth + rampWidth, d)
    let h = rimHeight + puff * Math.pow(ramp, 0.75)

    const g1 = ellipseDistance(x, z, 0, o.center.a, o.center.b)
    let groove = Math.exp(-(g1 * g1) / (grooveWidth * grooveWidth))
    if (o.ends) {
      const cx = x > 0 ? o.ends.cx : -o.ends.cx
      const g2 = ellipseDistance(x, z, cx, o.ends.a, o.ends.b)
      groove = Math.max(groove, Math.exp(-(g2 * g2) / (grooveWidth * grooveWidth)))
    }
    h -= grooveDepth * groove * ramp

    if (p.barriers) {
      const line = outline.edgeZ(x) - o.barrierInset
      const t = (Math.abs(z) - line) / (2.6 * MM)
      const along = 1 - smoothstep(o.barrierReach - 0.08 * L, o.barrierReach, Math.abs(x))
      h += 0.22 * puff * Math.exp(-t * t) * along * ramp
    }
    return h
  }
}

/** Ровный тонкий слой со скруглённой кромкой */
export function sheetHeight(thickness: number, edge: number): HeightFn {
  return (_x, _z, d) => thickness * (0.55 + 0.45 * smoothstep(0, edge, d))
}

export const flat: HeightFn = () => 0

/* ---------- Крылышки ---------- */

export type WingOutline = { points: [number, number][]; minX: number; maxX: number; minS: number; maxS: number }

/**
 * Контур крылышка в координатах (x — вдоль прокладки, s — наружу от линии сгиба).
 * Корень (s < 0) прячется под основной частью. Внешний край — три «лепестка», как на фото.
 */
export function wingOutline(spanMm: number, lengthMm: number): WingOutline {
  const span = spanMm * MM
  const R = (lengthMm * MM) / 2
  const bw = lengthMm * MM * 0.4
  const cS = span * 0.52
  const bh = span * 0.48
  const root = -6 * MM
  const points: [number, number][] = []

  points.push([-R * 1.02, root])
  // левая «шейка»: вогнутая кривая от корня к лепестку
  const flank: [number, number][] = []
  for (let k = 0; k <= 16; k++) {
    const t = k / 16
    const p0 = [-R, 0]
    const c = [-bw * 0.96, cS * 0.18]
    const p1 = [-bw, cS]
    const it = 1 - t
    flank.push([it * it * p0[0] + 2 * it * t * c[0] + t * t * p1[0], it * it * p0[1] + 2 * it * t * c[1] + t * t * p1[1]])
  }
  points.push(...flank)
  for (let k = 1; k < 64; k++) {
    const phi = Math.PI - (Math.PI * k) / 64
    const r = 1 + 0.045 * Math.cos(6 * (phi - Math.PI / 2)) * Math.sqrt(Math.sin(phi))
    points.push([bw * Math.cos(phi) * r, cS + bh * Math.sin(phi) * r])
  }
  for (let k = flank.length - 1; k >= 0; k--) points.push([-flank[k][0], flank[k][1]])
  points.push([R * 1.02, root])

  let minX = Infinity
  let maxX = -Infinity
  let minS = Infinity
  let maxS = -Infinity
  for (const [x, s] of points) {
    minX = Math.min(minX, x)
    maxX = Math.max(maxX, x)
    minS = Math.min(minS, s)
    maxS = Math.max(maxS, s)
  }
  return { points, minX, maxX, minS, maxS }
}

/** Плоская экструзия крылышка: после поворота лежит в плоскости XZ, верх при y = 0 */
export function buildWing(outline: WingOutline, bend: (x: number) => number) {
  const shape = new Shape()
  outline.points.forEach(([x, s], i) => (i === 0 ? shape.moveTo(x, s) : shape.lineTo(x, s)))
  shape.closePath()
  const depth = 0.45 * MM
  const geometry = new ExtrudeGeometry(shape, {
    depth,
    steps: 1,
    bevelEnabled: true,
    bevelThickness: 0.15 * MM,
    bevelSize: 0.25 * MM,
    bevelSegments: 2,
  })
  // (x, s, d) → (x, -d, s): крылышко ложится в XZ и уходит вниз от y = 0
  geometry.rotateX(Math.PI / 2)
  geometry.translate(0, depth / 2, 0)
  const pos = geometry.attributes.position
  for (let i = 0; i < pos.count; i++) pos.setY(i, pos.getY(i) + bend(pos.getX(i)))
  geometry.computeVertexNormals()
  return geometry
}

/* ---------- Гелевые гранулы ---------- */

export type BeadLayout = {
  count: number
  /** x, y, z центра */
  positions: Float32Array
  /** базовый масштаб (разброс размеров) */
  scales: Float32Array
}

/** Гексагональная укладка гранул поверх ядра; второй слой — в «ямках» первого */
export function layoutBeads(outline: Outline, surfaceY: number, bend: (x: number) => number, layers: 1 | 2): BeadLayout {
  const r = PAD.beadRadius
  const step = r * 2.05
  const rowStep = step * Math.sqrt(3) / 2
  const rand = seededRandom(240)
  const pos: number[] = []
  const scl: number[] = []

  for (let layer = 0; layer < layers; layer++) {
    const offsetX = layer === 0 ? 0 : step / 2
    const offsetZ = layer === 0 ? 0 : rowStep / 3
    const y = surfaceY + r * (layer === 0 ? 0.85 : 2.35)
    const rows = Math.floor((outline.maxHalfWidth * 2) / rowStep)
    for (let row = -Math.ceil(rows / 2); row <= Math.ceil(rows / 2); row++) {
      const z = row * rowStep + offsetZ
      const shift = (row & 1) * (step / 2) + offsetX
      for (let x = -outline.half + shift; x <= outline.half; x += step) {
        const limit = outline.edgeZ(x) - r * (layer === 0 ? 0.9 : 1.6)
        if (Math.abs(z) > limit) continue
        if (layer === 1 && rand() < 0.35) continue
        const jitter = r * 0.12
        pos.push(x + (rand() - 0.5) * jitter, y + bend(x) + (rand() - 0.5) * jitter * 0.5, z + (rand() - 0.5) * jitter)
        scl.push(0.82 + rand() * 0.3)
      }
    }
  }
  return { count: scl.length, positions: new Float32Array(pos), scales: new Float32Array(scl) }
}
