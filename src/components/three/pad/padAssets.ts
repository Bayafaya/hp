import {
  Color,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  Vector2,
  type BufferGeometry,
  type Texture,
  type WebGLRenderer,
} from 'three'
import { getProduct, type Product, type VariantId } from '@/config/products'
import { COLORS, MM, PAD } from '@/config/scene'
import { QUALITY } from '@/config/quality'
import {
  buildSlab,
  buildWing,
  flat,
  layoutBeads,
  makeBend,
  makeOutline,
  pillowHeight,
  sheetHeight,
  wingOutline,
  type BeadLayout,
  type HeightFn,
  type Outline,
} from './padGeometry'
import { addFiberDetail } from './padMaterial'
import { fiberTexture } from './padRelief'
import { makeFluffTextures, makeLaceNormal, makeTopTextures, makeWingNormal } from './padTextures'

/** Слой прокладки: геометрия + материалы (массив — по группам top/bottom/side) */
export type PadLayer = {
  geometry: BufferGeometry
  /** грубая копия формы для клика/наведения (луч по плотной сетке дорогой) */
  hitGeometry: BufferGeometry
  material: MeshStandardMaterial | (MeshStandardMaterial | MeshPhysicalMaterial)[]
  /** материал, который подсвечивается при наведении на раскрытый слой */
  accent: MeshStandardMaterial
  /** положение слоя в собранной прокладке */
  restY: number
}

export type PadAssets = {
  product: Product
  outline: Outline
  /** верхний пухлый слой, распределяющий, ядро, основа — сверху вниз */
  layers: [PadLayer, PadLayer, PadLayer, PadLayer]
  wing: {
    geometry: BufferGeometry
    material: MeshPhysicalMaterial
    hingeZ: number
    hingeY: number
  } | null
  beads: BeadLayout
}

const cache = new Map<VariantId, PadAssets>()

/** Сторона плитки волокон, мм */
const FIBER_TILE = 8

function prepare(texture: Texture, anisotropy: number) {
  texture.anisotropy = anisotropy
  return texture
}

/** Анизотропия текстур прокладки: дальше 8 разницы на глаз нет */
export function padAnisotropy(gl: WebGLRenderer) {
  return Math.min(8, gl.capabilities.getMaxAnisotropy())
}

/** Повтор плитки волокон для слоя: UV слоя = (x, z), нормированные на 2·half и 2·uvHalfWidth */
function slabRepeat(outline: Outline, uvHalfWidth: number) {
  return new Vector2((2 * outline.half) / (FIBER_TILE * MM), (2 * uvHalfWidth) / (FIBER_TILE * MM))
}

/**
 * Строит (один раз на вариант) всю прокладку: процедурные текстуры по карте высот, плитки волокон
 * и сетки. Тяжело (~0,3–0,5 с на десктопе), зато ни одного файла. Результат кэшируется.
 */
export function getPadAssets(variant: VariantId, anisotropy: number): PadAssets {
  const cached = cache.get(variant)
  if (cached) return cached

  const product = getProduct(variant)
  const p = product.pad
  const [cols, rows] = QUALITY.padSegments
  const texSize = QUALITY.textureSize

  const outline = makeOutline(p)
  const bend = makeBend(outline.half)
  const hit = (o: Outline, top: HeightFn) =>
    buildSlab({ outline: o, cols: 48, rows: 12, top, bottom: flat, bend, uvHalfWidth: o.maxHalfWidth })

  // волокна: хлопковое полотно (верх, крылышки, распределяющий) и короткая целлюлоза (ядро)
  const cotton = prepare(
    fiberTexture({ size: QUALITY.fiberSize, tileMm: FIBER_TILE, density: 16, length: [1.2, 5], seed: 7 }),
    anisotropy,
  )
  const pulp = prepare(
    fiberTexture({ size: QUALITY.fiberSize, tileMm: FIBER_TILE, density: 34, length: [0.4, 1.6], seed: 21 }),
    anisotropy,
  )

  // --- 1. верхний слой: пухлая «подушка» со стёжкой ---
  const topTex = makeTopTextures(p, outline, texSize, QUALITY.displacement)
  const topMaterial = new MeshPhysicalMaterial({
    color: COLORS.padWhite,
    map: prepare(topTex.map, anisotropy),
    normalMap: prepare(topTex.normalMap, anisotropy),
    roughness: 0.95,
    // хлопок: мягкий ворсистый отблеск под скользящим светом
    sheen: 0.8,
    sheenRoughness: 0.55,
    sheenColor: new Color('#fff2f4'),
    emissive: new Color(COLORS.highlight),
    emissiveIntensity: 0,
  })
  if (topTex.displacement) {
    // рельеф стёжки — геометрией: подушечки видны на силуэте и заслоняют друг друга под углом
    const k = MM * PAD.reliefScale
    topMaterial.displacementMap = topTex.normalMap
    topMaterial.displacementScale = topTex.displacement.range * k
    topMaterial.displacementBias = topTex.displacement.min * k
  }
  addFiberDetail(
    topMaterial,
    { map: cotton, repeat: slabRepeat(outline, topTex.uvHalfWidth), strength: 0.55, albedo: 0.16 },
    !!topTex.displacement,
  )
  const underMaterial = new MeshStandardMaterial({ color: '#fbf6f5', roughness: 0.95 })
  const sideMaterial = new MeshStandardMaterial({ color: COLORS.padSide, roughness: 0.9 })
  const [topCols, topRows] = QUALITY.topSegments
  const pillow = pillowHeight(p, outline)
  const top: PadLayer = {
    hitGeometry: hit(outline, pillow),
    geometry: buildSlab({
      outline,
      cols: topCols,
      rows: topRows,
      top: pillow,
      bottom: flat,
      bend,
      uvHalfWidth: topTex.uvHalfWidth,
    }),
    material: [topMaterial, underMaterial, sideMaterial],
    accent: topMaterial,
    restY: 0,
  }

  // --- 2. распределяющий слой: толстое пухлое полотно с «махровыми» петельками ---
  const distOutline = makeOutline({
    length: p.length * 0.8,
    width: p.width * 0.72,
    waist: p.waist * 0.7,
    backFlare: p.backFlare * 0.6,
    squareness: 3,
  })
  const distTex = makeFluffTextures(distOutline, Math.round(texSize * 0.75), {
    pattern: 'pebbles',
    loops: [1.6, 1.2],
    waves: 6,
    amplitude: 0.85,
    waviness: 0.25,
    shadow: 0.5,
    seed: 41,
    displace: QUALITY.displacement,
  })
  const distMaterial = new MeshPhysicalMaterial({
    color: COLORS.distribution,
    map: prepare(distTex.map, anisotropy),
    normalMap: prepare(distTex.normalMap, anisotropy),
    roughness: 1,
    sheen: 0.7,
    sheenRoughness: 0.6,
    sheenColor: new Color('#ffffff'),
    emissive: new Color(COLORS.highlight),
    emissiveIntensity: 0,
  })
  if (distTex.displacement) {
    const k = MM * PAD.reliefScale
    distMaterial.displacementMap = distTex.normalMap
    distMaterial.displacementScale = distTex.displacement.range * k
    distMaterial.displacementBias = distTex.displacement.min * k
  }
  addFiberDetail(
    distMaterial,
    { map: cotton, repeat: slabRepeat(distOutline, distTex.uvHalfWidth), strength: 0.8, albedo: 0.2 },
    !!distTex.displacement,
  )
  const distEdge = new MeshStandardMaterial({ color: COLORS.distribution, roughness: 1 })
  const distTop = sheetHeight(4.5 * MM, 7 * MM)
  const [fluffCols, fluffRows] = QUALITY.fluffSegments
  const distribution: PadLayer = {
    hitGeometry: hit(distOutline, distTop),
    geometry: buildSlab({
      outline: distOutline,
      cols: fluffCols,
      rows: fluffRows,
      top: distTop,
      bottom: flat,
      bend,
      uvHalfWidth: distTex.uvHalfWidth,
    }),
    // рельеф только сверху: низ и бортик без смещения (у края рельеф стихает до нуля)
    material: [distMaterial, distEdge, distEdge],
    accent: distMaterial,
    restY: 1.2 * MM,
  }

  // --- 3. впитывающее ядро: волокнистый мат целлюлозы (гранулы — отдельный InstancedMesh) ---
  const coreOutline = makeOutline({
    length: p.length * 0.76,
    width: p.width * 0.68,
    waist: p.waist * 0.66,
    backFlare: p.backFlare * 0.55,
    squareness: 3.2,
  })
  const coreThickness = 1.2 * MM
  const coreTex = makeFluffTextures(coreOutline, texSize / 2, {
    pattern: 'pulp',
    loops: [1.4, 1.4],
    waves: 4,
    amplitude: 0.22,
    waviness: 0.5,
    shadow: 0.38,
    seed: 57,
    displace: false,
  })
  const coreMaterial = new MeshStandardMaterial({
    color: COLORS.core,
    map: prepare(coreTex.map, anisotropy),
    normalMap: prepare(coreTex.normalMap, anisotropy),
    roughness: 1,
    emissive: new Color(COLORS.highlight),
    emissiveIntensity: 0,
  })
  addFiberDetail(coreMaterial, {
    map: pulp,
    repeat: slabRepeat(coreOutline, coreTex.uvHalfWidth),
    strength: 0.8,
    albedo: 0.25,
  })
  const coreTop = sheetHeight(coreThickness, 2 * MM)
  const core: PadLayer = {
    hitGeometry: hit(coreOutline, coreTop),
    geometry: buildSlab({
      outline: coreOutline,
      cols: Math.round(cols * 0.55),
      rows: Math.round(rows * 0.55),
      top: coreTop,
      bottom: flat,
      bend,
      uvHalfWidth: coreTex.uvHalfWidth,
    }),
    material: coreMaterial,
    accent: coreMaterial,
    restY: 0.4 * MM,
  }

  // --- 4. основа с кружевным тиснением ---
  const backTex = makeLaceNormal(outline, texSize / 2)
  const backMaterial = new MeshPhysicalMaterial({
    color: '#fbf8f7',
    normalMap: prepare(backTex.normalMap, anisotropy),
    roughness: 0.9,
    sheen: 0.5,
    sheenRoughness: 0.7,
    sheenColor: new Color('#ffe1e9'),
    emissive: new Color(COLORS.highlight),
    emissiveIntensity: 0,
  })
  addFiberDetail(backMaterial, {
    map: cotton,
    repeat: slabRepeat(outline, backTex.uvHalfWidth),
    strength: 0.2,
    albedo: 0.05,
  })
  const backTop = sheetHeight(0.7 * MM, 1.5 * MM)
  const back: PadLayer = {
    hitGeometry: hit(outline, backTop),
    geometry: buildSlab({
      outline,
      cols: Math.round(cols * 0.6),
      rows: Math.round(rows * 0.6),
      top: backTop,
      bottom: flat,
      bend,
      uvHalfWidth: backTex.uvHalfWidth,
    }),
    material: backMaterial,
    accent: backMaterial,
    restY: -0.75 * MM,
  }

  // --- крылышки ---
  let wing: PadAssets['wing'] = null
  if (p.wings) {
    const shape = wingOutline(p.wings.span, p.wings.length)
    const wingMaterial = new MeshPhysicalMaterial({
      color: COLORS.padWhite,
      normalMap: prepare(makeWingNormal(shape, texSize / (2 * outline.half)), anisotropy),
      roughness: 0.95,
      sheen: 0.8,
      sheenRoughness: 0.55,
      sheenColor: new Color('#fff2f4'),
    })
    // UV крылышка — координаты контура, нормированные на его размер (см. makeWingNormal)
    addFiberDetail(wingMaterial, {
      map: cotton,
      repeat: new Vector2((shape.maxX - shape.minX) / (FIBER_TILE * MM), (shape.maxS - shape.minS) / (FIBER_TILE * MM)),
      strength: 0.5,
      albedo: 0.14,
    })
    wing = {
      geometry: buildWing(shape, bend),
      material: wingMaterial,
      hingeZ: outline.edgeZ(0) - 1.5 * MM,
      hingeY: 0.2 * MM,
    }
  }

  const assets: PadAssets = {
    product,
    outline,
    layers: [top, distribution, core, back],
    wing,
    beads: layoutBeads(coreOutline, coreThickness, bend, QUALITY.beadLayers),
  }
  cache.set(variant, assets)
  return assets
}

/** Радиус гранулы — экспорт для компонента */
export const BEAD_RADIUS = PAD.beadRadius
