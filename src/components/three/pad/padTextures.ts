import type { PadGeometryParams } from '@/config/products'
import { COLORS, MM } from '@/config/scene'
import { seededRandom, smoothstep } from '@/utils/math'
import { columnX, padOrnament, type Ornament, type Outline, type WingOutline } from './padGeometry'
import {
  addGrain,
  blur,
  cavity,
  dataTexture,
  hexRgb,
  lumpNoise,
  normalTexture,
  quiltField,
  readMask,
  readRelief,
  ringQuilt,
  type Displacement,
} from './padRelief'

/**
 * Процедурные текстуры прокладки — файлов-картинок нет, всё строится при загрузке.
 * Рисуются прямо в координатах слоя (единицы сцены): UV слоя = нормированные (x, z),
 * поэтому тиснение совпадает с геометрией.
 *
 * Конвейер: линии тиснения (точечные швы, каналы, края бортиков) рисуются на канве →
 * поле высот в мм + аналитическая стёжка → normal map (+ сглаженная стёжка в альфе для смещения
 * вершин). Затенение впадин (AO по полю высот), розовая вставка и цветочки → цветовая карта.
 * Рисунок снят с фото прокладки сверху. Мелкие волокна — отдельная плитка (padMaterial).
 */

type Surface = {
  w: number
  h: number
  /** пикселей на единицу сцены */
  k: number
  /** полуширина UV-области слоя — передаётся в buildSlab */
  uvHalfWidth: number
}

/** Серый 50% на канве тиснения = нулевая высота */
const MID = '#808080'
const DARK = (a: number) => `rgba(0,0,0,${a})`
/** Чёрный/белый на канве тиснения = ∓RELIEF мм */
const RELIEF = 0.45
/** Стёжка: круглые «подушечки» ≈ 5 мм в шахматном порядке, высота подушечки над швом, мм */
const CELL = 5.0
const CELL_ROWS = 4.3
const QUILT_DEPTH = 0.75
/** Диапазон смещения вершин стёжкой, мм (альфа normal map) */
const DISP_MIN = -0.6
const DISP_RANGE = 1.4
/** Точечное тиснение кромки: ряды от края, мм */
const DOT_ROWS = [0.9, 1.8, 2.7]

function createSurface(outline: Outline, width: number): Surface {
  const k = width / (outline.half * 2)
  const h = Math.ceil(outline.maxHalfWidth * 2 * k) + 4
  return { w: width, h, k, uvHalfWidth: h / (2 * k) }
}

/** Канва размера слоя с переносом координат: рисуем в единицах сцены */
function layer(s: Surface, fill: string | null) {
  const canvas = document.createElement('canvas')
  canvas.width = s.w
  canvas.height = s.h
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!
  if (fill) {
    ctx.fillStyle = fill
    ctx.fillRect(0, 0, s.w, s.h)
  }
  ctx.setTransform(s.k, 0, 0, s.k, s.w / 2, s.h / 2)
  return ctx
}

/** Центры пикселей растра в мм */
function pixelCoords(s: Surface) {
  const xs = new Float64Array(s.w)
  const zs = new Float64Array(s.h)
  for (let i = 0; i < s.w; i++) xs[i] = (i + 0.5 - s.w / 2) / s.k / MM
  for (let j = 0; j < s.h; j++) zs[j] = (j + 0.5 - s.h / 2) / s.k / MM
  return { xs, zs }
}

const pixelMm = (k: number) => 1 / (k * MM)

/** Точки контура по кругу (верхняя кромка слева направо, нижняя обратно), со сдвигом внутрь */
function outlinePoints(outline: Outline, inset = 0, samples = 220): [number, number][] {
  const top: [number, number][] = []
  for (let i = 0; i <= samples; i++) {
    const x = columnX(outline.half, i, samples)
    top.push([x, i === 0 || i === samples ? 0 : outline.edgeZ(x)])
  }
  const loop: [number, number][] = [...top]
  for (let i = samples - 1; i >= 1; i--) loop.push([top[i][0], -top[i][1]])
  if (inset === 0) return loop
  return offsetLoop(loop, inset)
}

function offsetLoop(loop: [number, number][], inset: number, center: [number, number] = [0, 0]) {
  const n = loop.length
  return loop.map(([x, z], i) => {
    const [ax, az] = loop[(i - 1 + n) % n]
    const [bx, bz] = loop[(i + 1) % n]
    let nx = -(bz - az)
    let nz = bx - ax
    const len = Math.hypot(nx, nz) || 1
    nx /= len
    nz /= len
    if (nx * (x - center[0]) + nz * (z - center[1]) > 0) {
      nx = -nx
      nz = -nz
    }
    return [x + nx * inset, z + nz * inset] as [number, number]
  })
}

function tracePath(ctx: CanvasRenderingContext2D, points: [number, number][]) {
  ctx.beginPath()
  points.forEach(([x, z], i) => (i === 0 ? ctx.moveTo(x, z) : ctx.lineTo(x, z)))
  ctx.closePath()
}

function line(ctx: CanvasRenderingContext2D, x0: number, z0: number, x1: number, z1: number) {
  ctx.beginPath()
  ctx.moveTo(x0, z0)
  ctx.lineTo(x1, z1)
  ctx.stroke()
}

/** Ряд вдавленных точек вдоль замкнутого контура */
function dotRow(ctx: CanvasRenderingContext2D, loop: [number, number][], spacing: number, size: number, alpha: number) {
  ctx.save()
  ctx.strokeStyle = DARK(alpha)
  ctx.lineWidth = size
  ctx.lineCap = 'round'
  ctx.setLineDash([0.02 * MM, spacing])
  tracePath(ctx, loop)
  ctx.stroke()
  ctx.restore()
}

/** Точечная кромка: три ряда точек и граница запаянной полосы */
function drawRim(ctx: CanvasRenderingContext2D, loop: [number, number][], center?: [number, number]) {
  for (const inset of DOT_ROWS) dotRow(ctx, offsetLoop(loop, inset * MM, center), 0.95 * MM, 0.5 * MM, 0.8)
  ctx.strokeStyle = DARK(0.3)
  ctx.lineWidth = 0.5 * MM
  tracePath(ctx, offsetLoop(loop, 3.7 * MM, center))
  ctx.stroke()
}

/** Каналы: овал вокруг вставки (внутри кругов не виден) + круги на концах */
function channelPaths(ctx: CanvasRenderingContext2D, o: Ornament, stroke: () => void) {
  ctx.save()
  if (o.ends) {
    ctx.beginPath()
    ctx.rect(-10, -10, 20, 20)
    for (const cx of [o.ends.cx, -o.ends.cx]) {
      ctx.moveTo(cx + o.ends.r, 0)
      ctx.arc(cx, 0, o.ends.r, 0, Math.PI * 2)
    }
    ctx.clip('evenodd')
  }
  ctx.beginPath()
  ctx.ellipse(0, 0, o.center.a, o.center.b, 0, 0, Math.PI * 2)
  stroke()
  ctx.restore()
  if (o.ends) {
    for (const cx of [o.ends.cx, -o.ends.cx]) {
      ctx.beginPath()
      ctx.arc(cx, 0, o.ends.r, 0, Math.PI * 2)
      stroke()
    }
  }
}

function roundRectPath(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.arcTo(x + w, y, x + w, y + h, r)
  ctx.arcTo(x + w, y + h, x, y + h, r)
  ctx.arcTo(x, y + h, x, y, r)
  ctx.arcTo(x, y, x + w, y, r)
  ctx.closePath()
}

/** Тиснёная звёздочка на бортике */
function drawAsterisk(ctx: CanvasRenderingContext2D, x: number, z: number, r: number) {
  ctx.beginPath()
  for (let k = 0; k < 3; k++) {
    const a = (k / 3) * Math.PI + Math.PI / 2
    ctx.moveTo(x - Math.cos(a) * r, z - Math.sin(a) * r)
    ctx.lineTo(x + Math.cos(a) * r, z + Math.sin(a) * r)
  }
  ctx.stroke()
}

/** Ромашка: 6 круглых лепестков и светлая серединка */
function drawFlower(ctx: CanvasRenderingContext2D, x: number, z: number, r: number) {
  ctx.beginPath()
  for (let p = 0; p < 6; p++) {
    const a = (p / 6) * Math.PI * 2 + 0.3
    ctx.moveTo(x, z)
    ctx.ellipse(x + Math.cos(a) * r * 0.52, z + Math.sin(a) * r * 0.52, r * 0.48, r * 0.26, a, 0, Math.PI * 2)
  }
  ctx.fill()
  ctx.save()
  ctx.globalCompositeOperation = 'destination-out'
  ctx.beginPath()
  ctx.arc(x, z, r * 0.2, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()
}

/**
 * Верхний слой: цвет (с затенением впадин) + normal map.
 * displace — записать сглаженную стёжку в альфу normal map для смещения вершин (плотная сетка).
 */
export function makeTopTextures(p: PadGeometryParams, outline: Outline, width: number, displace: boolean) {
  const o = padOrnament(p, outline)
  const s = createSurface(outline, width)
  const { w, h } = s
  const pxMm = pixelMm(s.k)
  const loop = outlinePoints(outline)

  // --- 1. линии тиснения (без клипа по контуру: вне него текстуру не видно, а клип дорогой) ---
  const r = layer(s, MID)
  r.save()
  drawRim(r, loop)

  // каналы: мягкая ложбинка + прострочка точками
  r.strokeStyle = DARK(0.3)
  r.lineWidth = 1.6 * MM
  channelPaths(r, o, () => r.stroke())
  r.save()
  r.strokeStyle = DARK(0.85)
  r.lineWidth = 0.55 * MM
  r.lineCap = 'round'
  r.setLineDash([0.02 * MM, 1 * MM])
  channelPaths(r, o, () => r.stroke())
  r.restore()

  // бортики: чёткие края полосы, по центру — звёздочки через чёрточку
  if (o.barrier) {
    const { z, half, reach } = o.barrier
    r.lineCap = 'round'
    for (const sign of [1, -1]) {
      r.strokeStyle = DARK(0.55)
      r.lineWidth = 0.4 * MM
      for (const e of [-1, 1]) line(r, -reach + 2 * MM, sign * (z + e * half), reach - 2 * MM, sign * (z + e * half))
      r.strokeStyle = DARK(0.6)
      r.lineWidth = 0.32 * MM
      for (let x = -reach + 5 * MM, k = 0; x < reach - 4 * MM; x += 3.2 * MM, k++) {
        if (k % 2 === 0) drawAsterisk(r, x, sign * z, 1.2 * MM)
        else line(r, x - 0.7 * MM, sign * z, x + 0.7 * MM, sign * z)
      }
    }
  }
  r.restore()
  const relief = readRelief(r, w, h, RELIEF)
  const height = Float32Array.from(relief)

  // --- 2. где есть стёжка: не на кромке, склоне «плеча», каналах и бортиках ---
  // (UV — проекция сверху: на крутом склоне ячейки растянулись бы в «зубья»)
  const m = layer(s, '#000')
  m.fillStyle = '#fff'
  tracePath(m, offsetLoop(loop, o.rimWidth + 0.5 * o.rampWidth))
  m.fill()
  m.strokeStyle = '#000'
  m.lineWidth = 1.4 * MM
  channelPaths(m, o, () => m.stroke())
  if (o.barrier) {
    const { z, half, reach } = o.barrier
    m.fillStyle = '#000'
    for (const sign of [1, -1]) {
      roundRectPath(m, -reach, sign * z - half - 0.5 * MM, 2 * reach, 2 * half + 1 * MM, half)
      m.fill()
    }
  }
  const mask = blur(readMask(m, w, h), w, h, 0.8 / pxMm, 1)

  // --- 3. стёжка: шахматная, в кругах на концах — кольцами ---
  const { xs, zs } = pixelCoords(s)
  const quilt = quiltField(xs, zs, CELL, CELL_ROWS, QUILT_DEPTH)
  if (o.ends) ringQuilt(quilt, xs, zs, o.ends.cx / MM, o.ends.r / MM, CELL, QUILT_DEPTH, true)
  const quilted = new Float32Array(height.length)
  for (let i = 0; i < height.length; i++) {
    quilted[i] = mask[i] * quilt.height[i]
    height[i] += quilted[i]
  }
  addGrain(height, w, h, 0.02, 3)

  // смещение вершин: только крупная форма подушечек (сетка ~0.4 мм не передаст тонкие швы — их рисует normal map)
  let disp: Displacement | undefined
  if (displace) disp = { field: blur(quilted, w, h, 0.35 / pxMm), min: DISP_MIN, range: DISP_RANGE }
  const normalMap = normalTexture(height, w, h, pxMm, disp)

  // затенение впадин: мелкое (швы, точки тиснения) + крупное (проколы, каналы)
  const aoNear = cavity(height, w, h, pxMm, 0.9)
  const aoFar = cavity(height, w, h, pxMm, 1.8)

  // --- 4. цвет: вставка, цветочки, затенение впадин ---
  const hw = o.insert.hw / MM
  const hh = o.insert.hh / MM
  const corner = 1.5
  // пиксельная рамка вставки (+1 мм): розовый и цветочки считаем только в ней
  const bx0 = Math.max(0, Math.floor(w / 2 - (hw + 1) * MM * s.k))
  const bx1 = Math.min(w, Math.ceil(w / 2 + (hw + 1) * MM * s.k))
  const by0 = Math.max(0, Math.floor(h / 2 - (hh + 1) * MM * s.k))
  const by1 = Math.min(h, Math.ceil(h / 2 + (hh + 1) * MM * s.k))
  const bw = bx1 - bx0
  const f = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!
  f.canvas.width = bw
  f.canvas.height = by1 - by0
  f.setTransform(s.k, 0, 0, s.k, w / 2 - bx0, h / 2 - by0)
  f.fillStyle = '#000'
  for (let row = 0; row < 2; row++) {
    const z = (row === 0 ? -0.48 : 0.48) * hh
    for (let x = -hw + (row === 0 ? 5 : 11.5); x < hw - 3; x += 13) drawFlower(f, x * MM, z * MM, 2.1 * MM)
  }
  const flowers = f.getImageData(0, 0, bw, by1 - by0).data

  const white = hexRgb(COLORS.padWhite)
  const pink = hexRgb(COLORS.pink)
  const petal = hexRgb(COLORS.flower)
  const out = new Uint8Array(w * h * 4)
  const px32 = new Uint32Array(out.buffer)
  for (let py = 0; py < h; py++) {
    const z = zs[py]
    const inRow = py >= by0 && py < by1
    for (let px = 0; px < w; px++) {
      const i = py * w + px
      let tint = 0
      let fl = 0
      if (inRow && px >= bx0 && px < bx1) {
        // скруглённый прямоугольник (SDF), края чуть мягкие — вставка под верхним полотном
        const qx = Math.abs(xs[px]) - (hw - corner)
        const qz = Math.abs(z) - (hh - corner)
        const sd = Math.hypot(Math.max(qx, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qz), 0) - corner
        // вставка видна сквозь белое полотно: на верхушках подушечек розовый ярче, швы светлее
        tint = (1 - smoothstep(-0.45, 0.45, sd)) * (0.3 + 0.62 * quilt.top[i] * quilt.top[i])
        fl = (flowers[((py - by0) * bw + px - bx0) * 4 + 3] / 255) * 0.7
      }
      // затенение впадин (мм «ямы» → доля темноты)
      // мягкое насыщение: глубокий узкий шов не превращается в чёрный контур
      const shade = 0.66 + 0.34 * Math.exp(-(aoNear[i] * 1.1 + aoFar[i] * 0.8))
      let r = white[0]
      let g = white[1]
      let b = white[2]
      if (tint > 0 || fl > 0) {
        r += (pink[0] - r) * tint
        g += (pink[1] - g) * tint
        b += (pink[2] - b) * tint
        r += (petal[0] - r) * fl
        g += (petal[1] - g) * fl
        b += (petal[2] - b) * fl
      }
      px32[i] = 0xff000000 | (((b * shade) | 0) << 16) | (((g * shade) | 0) << 8) | ((r * shade) | 0)
    }
  }

  return {
    map: dataTexture(out, w, h, true),
    normalMap,
    uvHalfWidth: s.uvHalfWidth,
    /** смещение вершин в мм: alpha 0..1 → min..min+range (null — без смещения) */
    displacement: disp ? { min: DISP_MIN, range: DISP_RANGE } : null,
  }
}

/** Основа: кружевное тиснение и точечная кромка — normal map */
export function makeLaceNormal(outline: Outline, width: number) {
  const s = createSurface(outline, width)
  const g = layer(s, MID)
  const loop = outlinePoints(outline, 0, 120)
  g.save()
  g.strokeStyle = DARK(0.85)
  g.lineWidth = 0.6 * MM
  const spacing = 3.6 * MM
  const rowStep = (spacing * Math.sqrt(3)) / 2
  g.beginPath()
  for (let z = -outline.maxHalfWidth, row = 0; z <= outline.maxHalfWidth; z += rowStep, row++) {
    for (let x = -outline.half + (row % 2) * (spacing / 2); x <= outline.half; x += spacing) {
      g.moveTo(x + 1.25 * MM, z)
      g.arc(x, z, 1.25 * MM, 0, Math.PI * 2)
    }
  }
  g.stroke()
  for (const inset of [1, 2]) dotRow(g, offsetLoop(loop, inset * MM), 0.95 * MM, 0.5 * MM, 0.75)
  g.restore()
  const height = readRelief(g, s.w, s.h, 0.5)
  addGrain(height, s.w, s.h, 0.025, 5)
  return { normalMap: normalTexture(height, s.w, s.h, pixelMm(s.k)), uvHalfWidth: s.uvHalfWidth }
}

type FluffOptions = {
  /**
   * pebbles — округлые «петельки» рядами (махровое полотно, как на фото);
   * pulp — комки, разделённые извилистыми складками (распушённая целлюлоза)
   */
  pattern: 'pebbles' | 'pulp'
  /** шаг/размер мелкого рельефа, мм: [вдоль, поперёк] */
  loops: [number, number]
  /** размер крупных волн, мм */
  waves: number
  /** высота рельефа, мм */
  amplitude: number
  /** доля крупных волн в рельефе 0..1 */
  waviness: number
  /** насколько темнеют складки (запечённое затенение) 0..1 */
  shadow: number
  seed: number
  /** записать рельеф в альфу normal map для смещения вершин */
  displace: boolean
}

/**
 * Округлые бугорки рядами со сдвигом и случайным разбросом — «петельки» махрового полотна.
 * Диаграмма Вороного по сдвинутой сетке: каждая петелька — купол до соседей, между ними складка.
 * Результат 0 (складка) .. ~1.2 (верх петельки).
 */
function pebbles(w: number, h: number, k: number, [sx, sz]: [number, number], seed: number) {
  const rand = seededRandom(seed)
  const pxX = sx * MM * k
  const pxZ = sz * MM * k
  const cols = Math.ceil(w / pxX) + 3
  const rows = Math.ceil(h / pxZ) + 3
  const cx = new Float32Array(cols * rows)
  const cz = new Float32Array(cols * rows)
  const amp = new Float32Array(cols * rows)
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const i = r * cols + c
      cx[i] = (c - 1 + (r & 1) * 0.5 + (rand() - 0.5) * 0.8) * pxX
      cz[i] = (r - 1 + (rand() - 0.5) * 0.7) * pxZ
      amp[i] = 0.55 + rand() * 0.7
    }
  }
  const out = new Float32Array(w * h)
  const span = 0.45 * Math.min(pxX, pxZ)
  for (let y = 0; y < h; y++) {
    const r0 = Math.min(rows - 2, Math.max(1, Math.round(y / pxZ) + 1))
    for (let x = 0; x < w; x++) {
      const c0 = Math.min(cols - 2, Math.max(1, Math.round(x / pxX) + 1))
      let f1 = Infinity
      let f2 = Infinity
      let a1 = 1
      for (let r = r0 - 1; r <= r0 + 1; r++) {
        for (let c = c0 - 1; c <= c0 + 1; c++) {
          const i = r * cols + c
          const dx = x - cx[i]
          const dz = y - cz[i]
          const d2 = dx * dx + dz * dz
          if (d2 < f1) {
            f2 = f1
            f1 = d2
            a1 = amp[i]
          } else if (d2 < f2) f2 = d2
        }
      }
      let e = (Math.sqrt(f2) - Math.sqrt(f1)) / span
      if (e > 1) e = 1
      const u = 1 - e
      out[y * w + x] = a1 * (1 - u * u)
    }
  }
  return out
}

/**
 * Пухлое нетканое полотно (распределяющий слой, волокнистое ядро) — как махровая ткань на фото:
 * мелкие округлые «петельки» (|шум| — купола, разделённые складками) поверх крупных волн.
 * Цвет — серая карта затенения складок (множится на цвет материала). У края рельеф стихает,
 * чтобы смещённая поверхность сходилась с боковой стенкой без щелей.
 */
export function makeFluffTextures(outline: Outline, width: number, o: FluffOptions) {
  const s = createSurface(outline, width)
  const { w, h } = s
  const pxMm = pixelMm(s.k)
  const loops = o.pattern === 'pebbles' ? pebbles(w, h, s.k, o.loops, o.seed) : lumpNoise(w, h, pxMm, o.loops[0], o.seed, o.loops[1])
  const waves = lumpNoise(w, h, pxMm, o.waves, o.seed + 1)

  const m = layer(s, '#000')
  m.fillStyle = '#fff'
  tracePath(m, outlinePoints(outline, 2.5 * MM, 160))
  m.fill()
  const edge = blur(readMask(m, w, h), w, h, 1.5 / pxMm, 1)

  const height = new Float32Array(w * h)
  for (let i = 0; i < height.length; i++) {
    const loop = o.pattern === 'pebbles' ? loops[i] : Math.min(Math.abs(loops[i]), 2.2)
    height[i] = o.amplitude * ((1 - o.waviness) * loop + o.waviness * waves[i]) * (0.4 + 0.6 * edge[i])
  }
  addGrain(height, w, h, 0.03, o.seed + 2)

  let disp: Displacement | undefined
  if (o.displace) {
    const field = blur(height, w, h, 0.3 / pxMm, 1)
    let lo = Infinity
    let hi = -Infinity
    for (let i = 0; i < field.length; i++) {
      field[i] *= edge[i]
      if (field[i] < lo) lo = field[i]
      if (field[i] > hi) hi = field[i]
    }
    disp = { field, min: lo, range: hi - lo || 1 }
  }
  const normalMap = normalTexture(height, w, h, pxMm, disp)

  const aoNear = cavity(height, w, h, pxMm, 0.6)
  const aoFar = cavity(height, w, h, pxMm, 2.2)
  const out = new Uint8Array(w * h * 4)
  const px32 = new Uint32Array(out.buffer)
  for (let i = 0; i < height.length; i++) {
    const v = (255 * (1 - o.shadow + o.shadow * Math.exp(-(aoNear[i] * 1.6 + aoFar[i] * 1.0)))) | 0
    px32[i] = 0xff000000 | (v << 16) | (v << 8) | v
  }
  return {
    map: dataTexture(out, w, h, true),
    normalMap,
    uvHalfWidth: s.uvHalfWidth,
    displacement: disp ? { min: disp.min, range: disp.range } : null,
  }
}

/** Крылышко: мелкие морщинки поперёк прокладки + точечная кромка — normal map; k — пикселей на единицу сцены */
export function makeWingNormal(wing: WingOutline, k: number) {
  const ww = wing.maxX - wing.minX
  const wh = wing.maxS - wing.minS
  const width = Math.ceil(ww * k)
  const h = Math.ceil(wh * k)
  const g = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!
  g.canvas.width = width
  g.canvas.height = h
  g.fillStyle = MID
  g.fillRect(0, 0, width, h)
  g.setTransform(k, 0, 0, k, -wing.minX * k, -wing.minS * k)
  drawRim(g, wing.points, [0, wing.maxS / 2])
  const height = readRelief(g, width, h, RELIEF)

  // морщинки нетканого полотна: тонкие рубчики вдоль s, слегка волнистые.
  // sin(a + b) = sin a·cos b + cos a·sin b — синусы считаем по столбцам и строкам, а не на пиксель
  const TAU = Math.PI * 2
  const colSin = new Float32Array(width)
  const colCos = new Float32Array(width)
  const colSin2 = new Float32Array(width)
  const colCos2 = new Float32Array(width)
  for (let px = 0; px < width; px++) {
    const xMm = (px + 0.5) / k / MM + wing.minX / MM
    colSin[px] = Math.sin((TAU * xMm) / 0.95)
    colCos[px] = Math.cos((TAU * xMm) / 0.95)
    colSin2[px] = Math.sin((TAU * xMm) / 2.7)
    colCos2[px] = Math.cos((TAU * xMm) / 2.7)
  }
  for (let py = 0; py < h; py++) {
    const sMm = (py + 0.5) / k / MM + wing.minS / MM
    const wave = (TAU * (0.3 * Math.sin(sMm * 0.8) + 0.15 * Math.sin(sMm * 2.3 + 1))) / 0.95
    const cw = 0.07 * Math.cos(wave)
    const sw = 0.07 * Math.sin(wave)
    const c2 = 0.04 * Math.cos(sMm * 0.2)
    const s2 = 0.04 * Math.sin(sMm * 0.2)
    const row = py * width
    for (let px = 0; px < width; px++) {
      height[row + px] += colSin[px] * cw + colCos[px] * sw + colSin2[px] * c2 + colCos2[px] * s2
    }
  }
  addGrain(height, width, h, 0.02, 9)
  const texture = normalTexture(height, width, h, pixelMm(k))
  // UV крышек ExtrudeGeometry = координаты контура → нормируем в [0, 1]
  texture.repeat.set(1 / ww, 1 / wh)
  texture.offset.set(-wing.minX / ww, -wing.minS / wh)
  return texture
}
