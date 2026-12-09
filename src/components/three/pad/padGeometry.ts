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

export type Ornament = {
  /** овальный канал вокруг розовой вставки: полуоси */
  center: { a: number; b: number }
  /** круги на концах (стёжка внутри идёт кольцами) — только у вариантов с крылышками */
  ends: { cx: number; r: number } | null
  /** прямые объёмные полосы-бортики вдоль прокладки: |z| центра, полуширина, докуда тянутся по x */
  barrier: { z: number; half: number; reach: number } | null
  /** ширина плоской запаянной кромки с точечным тиснением */
  rimWidth: number
  /** ширина скруглённого «плеча» подушки от кромки до плоского верха */
  rampWidth: number
  /** розовая вставка: полудлина и полуширина */
  insert: { hw: number; hh: number }
}

/**
 * Рисунок тиснения верхнего слоя — общий для геометрии и текстур.
 * Пропорции сняты с фото прокладки сверху: по x — доли длины, по z — доли ширины в талии.
 */
export function padOrnament(p: PadGeometryParams, outline: Outline): Ornament {
  const L = p.length * MM
  const waistHalf = outline.edgeZ(0)
  const center = { a: (p.wings ? 0.168 : 0.26) * L, b: Math.max(0.56 * waistHalf, 9 * MM) }
  const r = Math.min(0.08 * L, 0.6 * waistHalf)
  let barrier: Ornament['barrier'] = null
  if (p.barriers) {
    const z = 0.74 * waistHalf
    const half = Math.max(2.2 * MM, 0.08 * waistHalf)
    // полоса прямая, а концы прокладки скруглены — обрезаем, пока не упрётся в кромку
    const clearance = z + half + 5 * MM
    let reach = 0.42 * L
    while (reach > 0.25 * L && Math.min(outline.edgeZ(reach), outline.edgeZ(-reach)) < clearance) reach -= 1 * MM
    barrier = { z, half, reach }
  }
  return {
    center,
    ends: p.wings ? { cx: center.a + 0.8 * r, r } : null,
    barrier,
    rimWidth: 3.9 * MM,
    rampWidth: Math.min(8, p.width * 0.11) * MM,
    insert: { hw: 0.115 * L, hh: 0.32 * waistHalf },
  }
}

/**
 * Пухлый верхний слой: плоская кромка → скруглённое «плечо» → подушка,
 * неглубокие каналы по рисунку и прямые полосы-бортики с плоским верхом.
 */
export function pillowHeight(p: PadGeometryParams, outline: Outline): HeightFn {
  const puff = p.thickness * MM * PAD.puffScale
  const o = padOrnament(p, outline)
  const rimHeight = 0.45 * MM
  const grooveWidth = 2 * MM
  const grooveDepth = 0.2 * puff
  const barrierHeight = 0.16 * puff
  // мягкие склоны: полоса идёт наискосок к рядам сетки, резкий край дал бы «зубцы»;
  // чёткие края полосы рисует normal map
  const soft = 1.3 * MM

  return (x, z, d) => {
    const t = smoothstep(0, 1, (d - o.rimWidth) / o.rampWidth)
    // быстрый подъём от кромки и плоский верх — как у настоящей «подушки»
    const shoulder = 1 - (1 - t) * (1 - t)
    let h = rimHeight + puff * shoulder

    const g = ellipseDistance(x, z, 0, o.center.a, o.center.b)
    let groove = Math.exp(-(g * g) / (grooveWidth * grooveWidth))
    if (o.ends) {
      const dl = Math.hypot(x + o.ends.cx, z) - o.ends.r
      const dr = Math.hypot(x - o.ends.cx, z) - o.ends.r
      // овал «прячется» внутри кругов, как на фото
      groove *= smoothstep(-0.5 * MM, 1 * MM, Math.min(dl, dr))
      groove = Math.max(groove, Math.exp(-(dl * dl) / (grooveWidth * grooveWidth)), Math.exp(-(dr * dr) / (grooveWidth * grooveWidth)))
    }
    h -= grooveDepth * groove * shoulder

    if (o.barrier) {
      const u = Math.abs(Math.abs(z) - o.barrier.z)
      const band = 1 - smoothstep(o.barrier.half - soft, o.barrier.half + soft, u)
      const along = 1 - smoothstep(o.barrier.reach - 4 * MM, o.barrier.reach, Math.abs(x))
      h += barrierHeight * band * along * shoulder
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
    const r = 1 + 0.065 * Math.cos(6 * (phi - Math.PI / 2)) * Math.sqrt(Math.sin(phi))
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

/**
 * Гелевые гранулы — «россыпь», как на фото бренда: шарики разного размера, плотно, но без рядов.
 * Случайное заполнение с проверкой пересечений (сетка-хэш по x/z, расстояние в 3D):
 * нижний слой наполовину утоплен в волокна ядра, следующие лежат выше, в ложбинках.
 */
export function layoutBeads(outline: Outline, surfaceY: number, bend: (x: number) => number, layers: 1 | 2 | 3): BeadLayout {
  const r = PAD.beadRadius
  const rand = seededRandom(240)
  const xs: number[] = []
  const ys: number[] = []
  const zs: number[] = []
  const ss: number[] = []
  const cell = r * 2.4
  const grid = new Map<number, number[]>()
  const key = (cx: number, cz: number) => cx * 4096 + cz

  // площадь ядра — чтобы число попыток не зависело от размера прокладки
  let area = 0
  for (let i = 0; i < 200; i++) area += 2 * outline.edgeZ(-outline.half + (outline.half * 2 * (i + 0.5)) / 200)
  area *= (outline.half * 2) / 200

  for (let layer = 0; layer < layers; layer++) {
    const attempts = Math.round((area / (Math.PI * r * r)) * (layer === 0 ? 14 : 8))
    for (let n = 0; n < attempts; n++) {
      const x = (rand() * 2 - 1) * outline.half * 0.96
      const sc = 0.72 + rand() * 0.45
      const limit = outline.edgeZ(x) - r * sc * 1.05
      if (limit <= 0) continue
      const z = (rand() * 2 - 1) * limit
      // нижний слой утоплен в волокна, верхние — выше и реже
      const y = layer === 0 ? r * sc * (0.3 + rand() * 0.35) : r * (0.9 + layer * 1.25 + rand() * 0.5)
      const cx = Math.floor(x / cell)
      const cz = Math.floor(z / cell)
      let free = true
      for (let i = -1; i <= 1 && free; i++) {
        for (let j = -1; j <= 1 && free; j++) {
          const list = grid.get(key(cx + i, cz + j))
          if (!list) continue
          for (const k of list) {
            const dx = xs[k] - x
            const dy = ys[k] - y
            const dz = zs[k] - z
            const min = (ss[k] + sc) * r * 0.97
            if (dx * dx + dy * dy + dz * dz < min * min) {
              free = false
              break
            }
          }
        }
      }
      if (!free) continue
      const id = ss.length
      xs.push(x)
      ys.push(y)
      zs.push(z)
      ss.push(sc)
      const k = key(cx, cz)
      const list = grid.get(k)
      if (list) list.push(id)
      else grid.set(k, [id])
    }
  }

  const count = ss.length
  const positions = new Float32Array(count * 3)
  for (let i = 0; i < count; i++) {
    positions[i * 3] = xs[i]
    positions[i * 3 + 1] = surfaceY + ys[i] + bend(xs[i])
    positions[i * 3 + 2] = zs[i]
  }
  return { count, positions, scales: new Float32Array(ss) }
}
