import { CanvasTexture, SRGBColorSpace } from 'three'
import type { PadGeometryParams } from '@/config/products'
import { COLORS, MM } from '@/config/scene'
import { seededRandom } from '@/utils/math'
import { columnX, padOrnament, type Outline, type WingOutline } from './padGeometry'

/**
 * Canvas-текстуры прокладки, нарисованные прямо в координатах слоя (единицы сцены):
 * UV слоя = нормированные (x, z), поэтому тиснение совпадает с геометрией.
 * Цвет (map) — розовая вставка с цветочками, бортики; рельеф (bumpMap) — стёжка,
 * точечный шов по краю, каналы. Серый 50% = нулевая высота.
 */

type Surface = {
  canvas: HTMLCanvasElement
  ctx: CanvasRenderingContext2D
  /** полуширина UV-области слоя — передаётся в buildSlab */
  uvHalfWidth: number
}

const MID = '#808080'

function createSurface(outline: Outline, width: number): Surface {
  const length = outline.half * 2
  const k = width / length
  const height = Math.ceil(outline.maxHalfWidth * 2 * k) + 4
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')!
  ctx.setTransform(k, 0, 0, k, width / 2, height / 2)
  return { canvas, ctx, uvHalfWidth: height / (2 * k) }
}

function toTexture(canvas: HTMLCanvasElement, color: boolean) {
  const texture = new CanvasTexture(canvas)
  texture.flipY = false
  if (color) texture.colorSpace = SRGBColorSpace
  return texture
}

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

let blobSprite: HTMLCanvasElement | null = null
/** Мягкий «пузырёк» стёжки */
function getBlob() {
  if (blobSprite) return blobSprite
  const c = document.createElement('canvas')
  c.width = c.height = 64
  const g = c.getContext('2d')!
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32)
  grad.addColorStop(0, 'rgba(255,255,255,0.95)')
  grad.addColorStop(0.55, 'rgba(255,255,255,0.4)')
  grad.addColorStop(1, 'rgba(255,255,255,0)')
  g.fillStyle = grad
  g.fillRect(0, 0, 64, 64)
  blobSprite = c
  return c
}

/** Гексагональная стёжка: светлые «подушечки» + тёмные точки-проколы между ними */
function drawQuilt(ctx: CanvasRenderingContext2D, outline: Outline, spacing: number, radius: number, stitch = true) {
  const blob = getBlob()
  const rowStep = (spacing * Math.sqrt(3)) / 2
  const zMax = outline.maxHalfWidth
  for (let row = -Math.ceil(zMax / rowStep); row <= Math.ceil(zMax / rowStep); row++) {
    const z = row * rowStep
    const shift = (row & 1) * (spacing / 2)
    for (let x = -outline.half + shift; x <= outline.half; x += spacing) {
      ctx.drawImage(blob, x - radius, z - radius, radius * 2, radius * 2)
    }
  }
  if (!stitch) return
  ctx.fillStyle = 'rgba(30,30,30,0.55)'
  const dot = 0.42 * MM
  for (let row = -Math.ceil(zMax / rowStep); row <= Math.ceil(zMax / rowStep); row++) {
    const z = row * rowStep + rowStep / 2
    const shift = ((row + 1) & 1) * (spacing / 2)
    for (let x = -outline.half + shift; x <= outline.half; x += spacing) {
      ctx.beginPath()
      ctx.arc(x, z, dot, 0, Math.PI * 2)
      ctx.fill()
    }
  }
}

/** Точечный «прессованный» шов вдоль контура */
function drawCrimp(ctx: CanvasRenderingContext2D, loops: [number, number][][]) {
  ctx.save()
  ctx.strokeStyle = 'rgba(25,25,25,0.85)'
  ctx.lineWidth = 0.5 * MM
  ctx.lineCap = 'round'
  ctx.setLineDash([0.05 * MM, 0.95 * MM])
  for (const loop of loops) {
    tracePath(ctx, loop)
    ctx.stroke()
  }
  ctx.restore()
}

function ellipsePath(ctx: CanvasRenderingContext2D, cx: number, a: number, b: number) {
  ctx.beginPath()
  ctx.ellipse(cx, 0, a, b, 0, 0, Math.PI * 2)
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

function drawFlower(ctx: CanvasRenderingContext2D, x: number, z: number, r: number) {
  ctx.beginPath()
  for (let p = 0; p < 6; p++) {
    const a = (p / 6) * Math.PI * 2
    ctx.moveTo(x, z)
    ctx.ellipse(x + Math.cos(a) * r * 0.55, z + Math.sin(a) * r * 0.55, r * 0.5, r * 0.2, a, 0, Math.PI * 2)
  }
  ctx.fill()
}

/** Линия бортика: вдоль края с отступом, по обе стороны */
function barrierLine(outline: Outline, inset: number, reach: number, sign: 1 | -1) {
  const pts: [number, number][] = []
  for (let i = 0; i <= 80; i++) {
    const x = -reach + (2 * reach * i) / 80
    pts.push([x, sign * (outline.edgeZ(x) - inset)])
  }
  return pts
}

function strokeOpen(ctx: CanvasRenderingContext2D, pts: [number, number][]) {
  ctx.beginPath()
  pts.forEach(([x, z], i) => (i === 0 ? ctx.moveTo(x, z) : ctx.lineTo(x, z)))
  ctx.stroke()
}

/** Верхний слой: цвет + рельеф */
export function makeTopTextures(p: PadGeometryParams, outline: Outline, width: number) {
  const o = padOrnament(p, outline)
  const L = p.length * MM
  const W = p.width * MM
  const loop = outlinePoints(outline)

  // --- рельеф ---
  const bump = createSurface(outline, width)
  const b = bump.ctx
  b.fillStyle = MID
  b.fillRect(-outline.half, -bump.uvHalfWidth, outline.half * 2, bump.uvHalfWidth * 2)
  b.save()
  tracePath(b, loop)
  b.clip()
  drawQuilt(b, outline, 5.4 * MM, 2.8 * MM)

  // каналы со строчкой
  const grooves: [number, number, number][] = [[0, o.center.a, o.center.b]]
  if (o.ends) grooves.push([o.ends.cx, o.ends.a, o.ends.b], [-o.ends.cx, o.ends.a, o.ends.b])
  for (const [cx, a, bb] of grooves) {
    b.strokeStyle = 'rgba(40,40,40,0.75)'
    b.lineWidth = 1.5 * MM
    ellipsePath(b, cx, a, bb)
    b.stroke()
    b.save()
    b.setLineDash([0.45 * MM, 0.6 * MM])
    b.strokeStyle = 'rgba(10,10,10,0.9)'
    b.lineWidth = 0.6 * MM
    ellipsePath(b, cx, a + 2.2 * MM, bb + 2.2 * MM)
    b.stroke()
    b.restore()
  }

  // бортики: гладкая приподнятая полоса
  if (p.barriers) {
    b.strokeStyle = 'rgba(200,200,200,0.9)'
    b.lineWidth = 3 * MM
    for (const s of [1, -1] as const) strokeOpen(b, barrierLine(outline, o.barrierInset, o.barrierReach, s))
  }

  // гладкая прессованная кромка + двойной точечный шов
  b.strokeStyle = MID
  b.lineWidth = 6.4 * MM
  tracePath(b, loop)
  b.stroke()
  drawCrimp(b, [offsetLoop(loop, 1.1 * MM), offsetLoop(loop, 2.3 * MM)])
  b.restore()

  // --- цвет ---
  const color = createSurface(outline, width)
  const c = color.ctx
  c.fillStyle = COLORS.padWhite
  c.fillRect(-outline.half, -color.uvHalfWidth, outline.half * 2, color.uvHalfWidth * 2)

  if (p.barriers) {
    c.strokeStyle = COLORS.barrier
    c.lineWidth = 3.6 * MM
    c.lineCap = 'round'
    for (const s of [1, -1] as const) strokeOpen(c, barrierLine(outline, o.barrierInset, o.barrierReach, s))
    // звёздочки вдоль бортиков
    c.fillStyle = 'rgba(150,140,148,0.35)'
    for (const s of [1, -1] as const) {
      for (let x = -o.barrierReach + 6 * MM; x < o.barrierReach; x += 9 * MM) {
        drawFlower(c, x, s * (outline.edgeZ(x) - o.barrierInset), 1.1 * MM)
      }
    }
  }

  // розовая впитывающая вставка с цветочками
  const rw = Math.min(0.34 * L, 84 * MM)
  const rh = Math.min(0.42 * W, o.center.b * 1.25, 30 * MM)
  c.save()
  roundRectPath(c, -rw / 2, -rh / 2, rw, rh, 1.5 * MM)
  c.clip()
  const grad = c.createLinearGradient(0, -rh / 2, 0, rh / 2)
  grad.addColorStop(0, COLORS.pink)
  grad.addColorStop(0.5, '#f6b6c8')
  grad.addColorStop(1, COLORS.pink)
  c.fillStyle = grad
  c.fillRect(-rw / 2, -rh / 2, rw, rh)
  c.globalAlpha = 0.35
  drawQuilt(c, outline, 5.4 * MM, 2.6 * MM, false)
  c.globalAlpha = 1
  c.fillStyle = 'rgba(141,122,134,0.75)'
  let row = 0
  for (let z = -rh / 2 + 4 * MM; z < rh / 2; z += 7.5 * MM, row++) {
    for (let x = -rw / 2 + (row % 2 ? 9 : 4.5) * MM; x < rw / 2; x += 11 * MM) drawFlower(c, x, z, 1.5 * MM)
  }
  c.restore()

  return {
    map: toTexture(color.canvas, true),
    bumpMap: toTexture(bump.canvas, false),
    uvHalfWidth: bump.uvHalfWidth,
  }
}

/** Внутренние слои: распределяющий (волны), ядро (волокна), основа (кружево) */
export function makeSheetBump(kind: 'wave' | 'fiber' | 'lace', outline: Outline, width: number) {
  const s = createSurface(outline, width)
  const g = s.ctx
  g.fillStyle = MID
  g.fillRect(-outline.half, -s.uvHalfWidth, outline.half * 2, s.uvHalfWidth * 2)
  const loop = outlinePoints(outline, 0, 120)

  if (kind === 'wave') {
    g.strokeStyle = 'rgba(220,220,220,0.8)'
    g.lineWidth = 0.9 * MM
    for (let z = -outline.maxHalfWidth; z <= outline.maxHalfWidth; z += 2.4 * MM) {
      g.beginPath()
      for (let x = -outline.half; x <= outline.half; x += 0.8 * MM) {
        const y = z + 0.7 * MM * Math.sin((x / (6 * MM)) * Math.PI * 2 + z * 40)
        if (x === -outline.half) g.moveTo(x, y)
        else g.lineTo(x, y)
      }
      g.stroke()
    }
  } else if (kind === 'fiber') {
    const rand = seededRandom(7)
    g.lineWidth = 0.35 * MM
    for (let i = 0; i < 2600; i++) {
      const x = (rand() * 2 - 1) * outline.half
      const z = (rand() * 2 - 1) * outline.maxHalfWidth
      const a = rand() * Math.PI
      const len = (1.5 + rand() * 3) * MM
      g.strokeStyle = rand() > 0.5 ? 'rgba(230,230,230,0.5)' : 'rgba(60,60,60,0.35)'
      g.beginPath()
      g.moveTo(x, z)
      g.lineTo(x + Math.cos(a) * len, z + Math.sin(a) * len)
      g.stroke()
    }
  } else {
    g.save()
    tracePath(g, loop)
    g.clip()
    g.strokeStyle = 'rgba(30,30,30,0.6)'
    g.lineWidth = 0.35 * MM
    const spacing = 3.6 * MM
    const rowStep = (spacing * Math.sqrt(3)) / 2
    for (let z = -outline.maxHalfWidth, r = 0; z <= outline.maxHalfWidth; z += rowStep, r++) {
      for (let x = -outline.half + (r % 2) * (spacing / 2); x <= outline.half; x += spacing) {
        g.beginPath()
        g.arc(x, z, 1.25 * MM, 0, Math.PI * 2)
        g.stroke()
      }
    }
    drawCrimp(g, [offsetLoop(loop, 1.2 * MM)])
    g.restore()
  }
  return { bumpMap: toTexture(s.canvas, false), uvHalfWidth: s.uvHalfWidth }
}

/** Крылышко: тонкие продольные рубчики + точечный шов по краю */
export function makeWingBump(wing: WingOutline, width: number) {
  const w = wing.maxX - wing.minX
  const h = wing.maxS - wing.minS
  const k = width / w
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = Math.ceil(h * k)
  const g = canvas.getContext('2d')!
  g.setTransform(k, 0, 0, k, -wing.minX * k, -wing.minS * k)
  g.fillStyle = MID
  g.fillRect(wing.minX, wing.minS, w, h)
  g.strokeStyle = 'rgba(205,205,205,0.75)'
  g.lineWidth = 0.45 * MM
  for (let s = wing.minS; s <= wing.maxS; s += 1.1 * MM) {
    g.beginPath()
    g.moveTo(wing.minX, s)
    g.lineTo(wing.maxX, s)
    g.stroke()
  }
  const center: [number, number] = [0, (wing.maxS + 0) / 2]
  drawCrimp(g, [offsetLoop(wing.points, 1.4 * MM, center), offsetLoop(wing.points, 2.5 * MM, center)])

  const texture = toTexture(canvas, false)
  // UV крышек ExtrudeGeometry = координаты контура → нормируем в [0, 1]
  texture.repeat.set(1 / w, 1 / h)
  texture.offset.set(-wing.minX / w, -wing.minS / h)
  return texture
}
