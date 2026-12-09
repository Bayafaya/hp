import { DataTexture, LinearMipmapLinearFilter, RepeatWrapping, SRGBColorSpace } from 'three'
import { seededRandom } from '@/utils/math'

/**
 * Рельеф поверхности как поле высот в миллиметрах (Float32Array построчно, w × h).
 * Из поля строится normal map; затенение впадин запекается в цвет (padTextures).
 *
 * Почему не bumpMap: three считает его наклон по 8-битной текстуре производными в экранном
 * пространстве — рельеф получается плоским и «ступенчатым». Normal map из float-поля
 * даёт настоящие наклоны в миллиметрах и чистые швы при любом увеличении.
 */

export type Field = Float32Array

/** Серый канал канвы → высоты в мм: 128 — ноль, 255 — +amplitude, 0 — −amplitude */
export function readRelief(ctx: CanvasRenderingContext2D, w: number, h: number, amplitude: number): Field {
  const data = ctx.getImageData(0, 0, w, h).data
  const out = new Float32Array(w * h)
  const k = amplitude / 127
  for (let i = 0; i < out.length; i++) out[i] = (data[i * 4] - 128) * k
  return out
}

/** Канал канвы → маска [0, 1] (0 — красный, 3 — альфа) */
export function readMask(ctx: CanvasRenderingContext2D, w: number, h: number, channel: 0 | 3 = 0): Field {
  const data = ctx.getImageData(0, 0, w, h).data
  const out = new Float32Array(w * h)
  for (let i = 0; i < out.length; i++) out[i] = data[i * 4 + channel] / 255
  return out
}

/** Скользящее среднее по строкам/столбцам; два прохода ≈ гауссово размытие. radiusY — по столбцам, если отличается */
export function blur(src: Field, w: number, h: number, radius: number, passes = 2, radiusY = radius): Field {
  const r = Math.max(1, Math.round(radius))
  const ry = Math.max(1, Math.round(radiusY))
  const a = Float32Array.from(src)
  const b = new Float32Array(src.length)
  const inv = 1 / (2 * r + 1)
  const invY = 1 / (2 * ry + 1)
  for (let p = 0; p < passes; p++) {
    // по строкам
    for (let y = 0; y < h; y++) {
      const row = y * w
      let acc = a[row] * (r + 1)
      for (let i = 1; i <= r; i++) acc += a[row + Math.min(i, w - 1)]
      for (let x = 0; x < w; x++) {
        b[row + x] = acc * inv
        acc += a[row + Math.min(x + r + 1, w - 1)] - a[row + Math.max(x - r, 0)]
      }
    }
    // по столбцам — но обходом по строкам, с накопителем на каждый столбец (дружелюбно к кэшу)
    const acc = new Float32Array(w)
    for (let x = 0; x < w; x++) acc[x] = b[x] * (ry + 1)
    for (let i = 1; i <= ry; i++) {
      const row = Math.min(i, h - 1) * w
      for (let x = 0; x < w; x++) acc[x] += b[row + x]
    }
    for (let y = 0; y < h; y++) {
      const row = y * w
      const add = Math.min(y + ry + 1, h - 1) * w
      const sub = Math.max(y - ry, 0) * w
      for (let x = 0; x < w; x++) {
        a[row + x] = acc[x] * invY
        acc[x] += b[add + x] - b[sub + x]
      }
    }
  }
  return a
}

/**
 * Затенение впадин (дешёвый ambient occlusion по полю высот): насколько точка ниже
 * среднего по окрестности радиуса radiusMm. Возвращает глубину «ямы» в мм (≥ 0).
 */
export function cavity(field: Field, w: number, h: number, pixelMm: number, radiusMm: number): Field {
  const mean = blur(field, w, h, radiusMm / pixelMm)
  for (let i = 0; i < mean.length; i++) {
    const d = mean[i] - field[i]
    mean[i] = d > 0 ? d : 0
  }
  return mean
}

/**
 * «Комковатый» шум: размытый белый шум с комками ~sizeMm (вдоль x) × sizeZ (поперёк),
 * нормированный к среднеквадратичному 1 (чтобы масштабы складывались предсказуемо).
 */
export function lumpNoise(w: number, h: number, pixelMm: number, sizeMm: number, seed: number, sizeZ = sizeMm): Field {
  const rand = seededRandom(seed)
  const white = new Float32Array(w * h)
  for (let i = 0; i < white.length; i++) white[i] = rand() * 2 - 1
  const out = blur(white, w, h, sizeMm / pixelMm / 2, 2, sizeZ / pixelMm / 2)
  let sum = 0
  for (let i = 0; i < out.length; i++) sum += out[i] * out[i]
  const k = 1 / Math.sqrt(sum / out.length || 1)
  for (let i = 0; i < out.length; i++) out[i] *= k
  return out
}

const GRAIN = 256
let grainTile: Field | null = null

/** Мелкое «зерно» нетканого полотна: плитка шума 256² (одна на все слои), seed сдвигает её */
export function addGrain(field: Field, w: number, h: number, amplitude: number, seed: number) {
  if (!grainTile) {
    const rand = seededRandom(97)
    const noise = new Float32Array(GRAIN * GRAIN)
    for (let i = 0; i < noise.length; i++) noise[i] = rand() * 2 - 1
    grainTile = blur(noise, GRAIN, GRAIN, 1, 1)
  }
  const tile = grainTile
  const ox = (seed * 37) & (GRAIN - 1)
  const oy = (seed * 91) & (GRAIN - 1)
  // после размытия разброс падает примерно втрое — компенсируем
  const k = amplitude * 2.5
  for (let y = 0; y < h; y++) {
    const row = ((y + oy) & (GRAIN - 1)) * GRAIN
    const base = y * w
    for (let x = 0; x < w; x++) field[base + x] += tile[row + ((x + ox) & (GRAIN - 1))] * k
  }
}

/** Смещение поверхности (мм), записанное в альфу normal map: alpha 0..255 = min..min+range */
export type Displacement = { field: Field; min: number; range: number }

/**
 * Normal map в касательном пространстве: x — вдоль U (ось X слоя), y — вдоль V (ось Z).
 * pixelMm — размер пикселя в мм, чтобы наклоны были физическими (высоты тоже в мм).
 * disp — сглаженный рельеф для смещения вершин (читается шейдером из альфы, см. padMaterial).
 */
export function normalTexture(field: Field, w: number, h: number, pixelMm: number, disp?: Displacement) {
  const out = new Uint8Array(w * h * 4)
  // пиксель RGBA пишем одним 32-битным словом (little-endian: R в младшем байте)
  const px = new Uint32Array(out.buffer)
  const s = 1 / (2 * pixelMm)
  for (let y = 0; y < h; y++) {
    const up = (y > 0 ? y - 1 : 0) * w
    const down = (y < h - 1 ? y + 1 : h - 1) * w
    const row = y * w
    for (let x = 0; x < w; x++) {
      const gx = (field[row + (x < w - 1 ? x + 1 : x)] - field[row + (x > 0 ? x - 1 : 0)]) * s
      const gz = (field[down + x] - field[up + x]) * s
      const inv = 127.5 / Math.sqrt(gx * gx + gz * gz + 1)
      const r = (127.5 - gx * inv) | 0
      const g = (127.5 - gz * inv) | 0
      const b = (127.5 + inv) | 0
      px[row + x] = 0xff000000 | (b << 16) | (g << 8) | r
    }
  }
  if (disp) {
    const k = 255 / disp.range
    for (let i = 0; i < w * h; i++) {
      const a = (disp.field[i] - disp.min) * k
      out[i * 4 + 3] = a < 0 ? 0 : a > 255 ? 255 : a
    }
  }
  return dataTexture(out, w, h, false)
}

/**
 * RGBA-байты → текстура с мипмапами. Без промежуточной канвы: putImageData и
 * загрузка канвы в WebGL на телефоне заметно дороже. Строка 0 = v 0 (как flipY = false).
 */
export function dataTexture(data: Uint8Array, w: number, h: number, color: boolean) {
  const texture = new DataTexture(data, w, h)
  texture.generateMipmaps = true
  texture.minFilter = LinearMipmapLinearFilter
  if (color) texture.colorSpace = SRGBColorSpace
  texture.needsUpdate = true
  return texture
}

export type Quilt = {
  /** высота стёжки, мм */
  height: Field
  /** 0 — шов между подушечками, 1 — верх подушечки (для окраски) */
  top: Field
}

/** Плитка стёжки повторяется через PERIOD_C ячеек вдоль и PERIOD_R рядов поперёк (чётное) */
const PERIOD_C = 5
const PERIOD_R = 6

/**
 * Стёжка из пухлых «подушечек» в шахматном порядке, как на фото бренда.
 * Считается по диаграмме Вороного решётки: F2 − F1 = 0 на шве, растёт к центру ячейки;
 * в узлах, где сходятся три ячейки, — точка-прокол. Центры ячеек слегка сдвинуты
 * случайно — настоящая стёжка на мягком полотне не бывает идеальной.
 *
 * Решётка периодична (PERIOD_C·spacing по x, PERIOD_R·rows по z), поэтому считается одна
 * плитка с шагом ~0.05 мм, а растр заполняется билинейной выборкой из неё — в разы быстрее.
 *
 * xs/zs — координаты столбцов/строк растра в мм; spacing — шаг вдоль прокладки, rows — шаг рядов.
 */
export function quiltField(xs: Float64Array, zs: Float64Array, spacing: number, rows: number, depth: number): Quilt {
  const w = xs.length
  const h = zs.length
  const height = new Float32Array(w * h)
  const top = new Float32Array(w * h)
  const tile = quiltTile(spacing, rows)
  const { nx, nz } = tile
  const px = (PERIOD_C * spacing) / nx
  const pz = (PERIOD_R * rows) / nz

  // для каждого столбца — левый узел плитки и доля до правого
  const ix = new Int32Array(w)
  const fx = new Float32Array(w)
  for (let x = 0; x < w; x++) {
    const t = xs[x] / px
    const i = Math.floor(t)
    fx[x] = t - i
    ix[x] = ((i % nx) + nx) % nx
  }
  for (let y = 0; y < h; y++) {
    const t = zs[y] / pz
    const j = Math.floor(t)
    const fz = t - j
    const r0 = (((j % nz) + nz) % nz) * nx
    const r1 = (((j + 1) % nz + nz) % nz) * nx
    const base = y * w
    for (let x = 0; x < w; x++) {
      const i0 = ix[x]
      const i1 = i0 + 1 === nx ? 0 : i0 + 1
      const a = fx[x]
      const k00 = (1 - a) * (1 - fz)
      const k10 = a * (1 - fz)
      const k01 = (1 - a) * fz
      const k11 = a * fz
      height[base + x] =
        depth * (tile.height[r0 + i0] * k00 + tile.height[r0 + i1] * k10 + tile.height[r1 + i0] * k01 + tile.height[r1 + i1] * k11)
      top[base + x] = tile.top[r0 + i0] * k00 + tile.top[r0 + i1] * k10 + tile.top[r1 + i0] * k01 + tile.top[r1 + i1] * k11
    }
  }
  return { height, top }
}

type Tile = { nx: number; nz: number; height: Field; top: Field }
const tiles = new Map<string, Tile>()

/** Одна плитка стёжки (высота при depth = 1) — кэшируется на все слои и варианты */
function quiltTile(spacing: number, rows: number): Tile {
  const key = `${spacing}:${rows}`
  const cached = tiles.get(key)
  if (cached) return cached
  const nx = Math.ceil((PERIOD_C * spacing) / 0.05)
  const nz = Math.ceil((PERIOD_R * rows) / 0.05)
  const height = new Float32Array(nx * nz)
  const top = new Float32Array(nx * nz)
  // в «сжатом» по X пространстве решётка — правильная шестиугольная с шагом s
  const s = rows / (Math.sqrt(3) / 2)
  const q = s / spacing
  // случайный сдвиг центра каждой ячейки периода (до ±11% шага)
  const rand = seededRandom(31)
  const jx = new Float32Array(PERIOD_C * PERIOD_R)
  const jz = new Float32Array(PERIOD_C * PERIOD_R)
  for (let k = 0; k < jx.length; k++) {
    jx[k] = (rand() - 0.5) * 0.22 * s
    jz[k] = (rand() - 0.5) * 0.22 * s
  }
  // центры ячеек с «полями» в 2 ячейки вокруг периода — во внутреннем цикле без деления по модулю
  const EC = PERIOD_C + 4
  const ER = PERIOD_R + 4
  const cx = new Float32Array(EC * ER)
  const cz = new Float32Array(EC * ER)
  for (let r = -2; r < PERIOD_R + 2; r++) {
    for (let c = -2; c < PERIOD_C + 2; c++) {
      const k = (((r % PERIOD_R) + PERIOD_R) % PERIOD_R) * PERIOD_C + (((c % PERIOD_C) + PERIOD_C) % PERIOD_C)
      const e = (r + 2) * EC + c + 2
      cx[e] = c * s + (r & 1) * 0.5 * s + jx[k]
      cz[e] = r * rows + jz[k]
    }
  }
  for (let j = 0; j < nz; j++) {
    const Z = (j * PERIOD_R * rows) / nz
    const r0 = Math.round(Z / rows)
    for (let i = 0; i < nx; i++) {
      const X = ((i * PERIOD_C * spacing) / nx) * q
      let f1 = Infinity
      let f2 = Infinity
      for (let r = r0 - 1; r <= r0 + 1; r++) {
        const shift = (r & 1) * 0.5 * s
        const rowBase = (r + 2) * EC + 2
        const c0 = Math.round((X - shift) / s)
        for (let c = c0 - 1; c <= c0 + 1; c++) {
          const e = rowBase + c
          const dx = X - cx[e]
          const dz = Z - cz[e]
          const d2 = dx * dx + dz * dz
          if (d2 < f1) {
            f2 = f1
            f1 = d2
          } else if (d2 < f2) f2 = d2
        }
      }
      setCell(height, top, j * nx + i, Math.sqrt(f1), Math.sqrt(f2), s, 1)
    }
  }
  const tile = { nx, nz, height, top }
  tiles.set(key, tile)
  return tile
}

/** Профиль ячейки: d1/d2 — расстояния до ближайшего и второго центра, s — шаг решётки */
function setCell(height: Field, top: Field, i: number, d1: number, d2: number, s: number, depth: number) {
  // (d2 − d1) ≈ удвоенное расстояние до шва: от шва полотно круто «вспухает», верх мягко скруглён
  let e = (d2 - d1) / (0.5 * s)
  if (e > 1) e = 1
  const u = 1 - e
  const puff = 1 - u * u * u
  const r = d1 / (0.62 * s)
  const dome = r < 1 ? 1 - r * r : 0
  const pillow = puff * (0.72 + 0.28 * dome)
  // сам шов — узкая вдавленная линия термосварки
  const st = (d2 - d1) / (0.08 * s)
  const seam = st < 1 ? (1 - st) * (1 - st) : 0
  // прокол там, где сходятся три ячейки (d1 ≈ s/√3)
  let pin = (d1 - 0.5 * s) / (s / Math.sqrt(3) - 0.5 * s)
  pin = pin < 0 ? 0 : pin > 1 ? 1 : pin * pin * (3 - 2 * pin)
  height[i] = depth * (pillow - 0.22 * seam - 0.45 * pin)
  top[i] = pillow
}

/**
 * Внутри круга (cx, 0, radius) заменяет стёжку на кольцевую: ячейки рядами вокруг центра,
 * как «цветок» на концах настоящей прокладки. Все величины в мм.
 */
export function ringQuilt(
  q: Quilt,
  xs: Float64Array,
  zs: Float64Array,
  cx: number,
  radius: number,
  s: number,
  depth: number,
  /** зеркально повторить круг в −cx (растр симметричен по x) — вдвое дешевле */
  mirror: boolean,
) {
  const w = xs.length
  const step = 0.9 * s
  const TAU = Math.PI * 2
  // центры ячеек по кольцам — заранее, чтобы не считать cos/sin на каждый пиксель
  const rings: { n: number; da: number; phase: number; px: Float64Array; pz: Float64Array }[] = []
  for (let ring = 0; ring <= Math.ceil(radius / step) + 1; ring++) {
    const R = ring * step
    const n = ring === 0 ? 1 : Math.max(5, Math.round((TAU * R) / s))
    const da = TAU / n
    const phase = (ring & 1) * 0.5 * da
    const px = new Float64Array(n)
    const pz = new Float64Array(n)
    for (let j = 0; j < n; j++) {
      px[j] = R * Math.cos(j * da + phase)
      pz[j] = R * Math.sin(j * da + phase)
    }
    rings.push({ n, da, phase, px, pz })
  }

  for (let py = 0; py < zs.length; py++) {
    const dz = zs[py]
    if (Math.abs(dz) > radius) continue
    for (let px = 0; px < w; px++) {
      const dx = xs[px] - cx
      if (Math.abs(dx) > radius) continue
      const rr = Math.hypot(dx, dz)
      if (rr > radius) continue
      const theta = Math.atan2(dz, dx)
      const i0 = Math.round(rr / step)
      let f1 = Infinity
      let f2 = Infinity
      for (let ring = Math.max(0, i0 - 1); ring <= i0 + 1; ring++) {
        const { n, da, phase, px: cxs, pz: czs } = rings[ring]
        const j0 = Math.round((theta - phase) / da)
        // в центральном «кольце» одна ячейка — не считаем её трижды
        const span = n === 1 ? 0 : 1
        for (let j = j0 - span; j <= j0 + span; j++) {
          const k = ((j % n) + n) % n
          const ex = dx - cxs[k]
          const ez = dz - czs[k]
          const d2 = ex * ex + ez * ez
          if (d2 < f1) {
            f2 = f1
            f1 = d2
          } else if (d2 < f2) f2 = d2
        }
      }
      setCell(q.height, q.top, py * w + px, Math.sqrt(f1), Math.sqrt(f2), s, depth)
      if (mirror) {
        const i = py * w + px
        const j = py * w + (w - 1 - px)
        q.height[j] = q.height[i]
        q.top[j] = q.top[i]
      }
    }
  }
}

/** '#rrggbb' → [r, g, b] 0..255 (sRGB, как в канве) */
export function hexRgb(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}

type FiberOptions = {
  /** сторона плитки, px */
  size: number
  /** сторона плитки, мм */
  tileMm: number
  /** тонких волокон на мм² */
  density: number
  /** длина волокна, мм: [min, max] */
  length: [number, number]
  seed: number
}

/**
 * Бесшовная плитка нетканого полотна: тонкие изогнутые волокна вразброс плюс более толстые
 * «пучки» (их видно и издалека), часть собрана в «облачка» — так полотно выглядит на просвет.
 * Повторяется по всей прокладке как детальная карта (см. padMaterial):
 * RG — наклон волокон (normal xy), A — светлота (между волокнами чуть темнее).
 */
export function fiberTexture({ size, tileMm, density, length, seed }: FiberOptions) {
  // без willReadFrequently: тысячи штрихов быстрее рисует GPU, а прочитать канву нужно один раз
  const ctx = document.createElement('canvas').getContext('2d')!
  ctx.canvas.width = ctx.canvas.height = size
  ctx.fillStyle = '#000'
  ctx.fillRect(0, 0, size, size)
  ctx.globalCompositeOperation = 'lighter'
  ctx.lineCap = 'round'
  const k = size / tileMm
  const rand = seededRandom(seed)
  const gauss = () => (rand() + rand() + rand() - 1.5) * 1.15
  const clumps = Array.from({ length: Math.round(tileMm * tileMm * 0.5) }, () => [rand() * size, rand() * size])
  const area = tileMm * tileMm

  const strand = (len: number, widthMm: number, alpha: number) => {
    let x: number
    let y: number
    if (rand() < 0.55) {
      const c = clumps[(rand() * clumps.length) | 0]
      x = c[0] + gauss() * 0.8 * k
      y = c[1] + gauss() * 0.8 * k
    } else {
      x = rand() * size
      y = rand() * size
    }
    const a = rand() * Math.PI
    const dx = (Math.cos(a) * len) / 2
    const dy = (Math.sin(a) * len) / 2
    // изгиб: контрольная точка сбоку от середины
    const bend = (rand() - 0.5) * 0.8 * len
    const cx = x - Math.sin(a) * bend
    const cy = y + Math.cos(a) * bend
    const width = Math.max(1, widthMm * k)
    const pad = Math.abs(bend) + width
    ctx.lineWidth = width
    ctx.strokeStyle = `rgba(255,255,255,${alpha})`
    // бесшовность: волокно, вылезающее за край, рисуем и с другой стороны
    for (const ox of [-size, 0, size]) {
      if (Math.max(x - dx, x + dx) + pad + ox < 0 || Math.min(x - dx, x + dx) - pad + ox > size) continue
      for (const oy of [-size, 0, size]) {
        if (Math.max(y - dy, y + dy) + pad + oy < 0 || Math.min(y - dy, y + dy) - pad + oy > size) continue
        ctx.beginPath()
        ctx.moveTo(x - dx + ox, y - dy + oy)
        ctx.quadraticCurveTo(cx + ox, cy + oy, x + dx + ox, y + dy + oy)
        ctx.stroke()
      }
    }
  }

  // пучки — толстые и длинные, видны на обычном расстоянии
  for (let n = Math.round(area * density * 0.06); n > 0; n--) {
    strand((length[1] * (0.6 + rand() * 0.8)) * k, 0.08 + rand() * 0.1, 0.1 + rand() * 0.1)
  }
  // тонкие волокна — видны вблизи
  for (let n = Math.round(area * density); n > 0; n--) {
    strand((length[0] + rand() * (length[1] - length[0])) * k, 0.02 + rand() * 0.03, 0.16 + rand() * 0.2)
  }

  const data = ctx.getImageData(0, 0, size, size).data
  // плотность волокон → высота; сверху насыщается (полотно сжато). Таблица вместо exp на пиксель
  const curve = new Float32Array(256)
  for (let v = 0; v < 256; v++) curve[v] = 1 - Math.exp(-1.6 * (v / 255))
  const height = new Float32Array(size * size)
  let mean = 0
  for (let i = 0; i < height.length; i++) {
    const h = curve[data[i * 4]]
    height[i] = h
    mean += h
  }
  mean /= height.length
  const out = new Uint8Array(size * size * 4)
  // наклоны: высота волокна ~0.05 мм
  const s = (0.05 * k) / 2
  const last = size - 1
  for (let y = 0; y < size; y++) {
    const up = (y === 0 ? last : y - 1) * size
    const down = (y === last ? 0 : y + 1) * size
    const row = y * size
    for (let x = 0; x < size; x++) {
      const gx = (height[row + (x === last ? 0 : x + 1)] - height[row + (x === 0 ? last : x - 1)]) * s
      const gz = (height[down + x] - height[up + x]) * s
      const inv = 127.5 / Math.sqrt(gx * gx + gz * gz + 1)
      const i = (row + x) * 4
      out[i] = 127.5 - gx * inv
      out[i + 1] = 127.5 - gz * inv
      out[i + 2] = 127.5 + inv
      // светлота: средняя плотность → 0.75, промежутки темнее, волокна светлее
      const l = 0.75 + (height[row + x] - mean) * 0.9
      out[i + 3] = 255 * (l < 0 ? 0 : l > 1 ? 1 : l)
    }
  }
  const texture = dataTexture(out, size, size, false)
  texture.wrapS = texture.wrapT = RepeatWrapping
  return texture
}
