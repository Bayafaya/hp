import { Color, MeshPhysicalMaterial, MeshStandardMaterial, type BufferGeometry, type Texture } from 'three'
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
  type Outline,
} from './padGeometry'
import { makeSheetBump, makeTopTextures, makeWingBump } from './padTextures'

/** Слой прокладки: геометрия + материалы (массив — по группам top/bottom/side) */
export type PadLayer = {
  geometry: BufferGeometry
  material: MeshStandardMaterial | (MeshStandardMaterial | MeshPhysicalMaterial)[]
  /** материал, который подсвечивается, когда слой «в фокусе» в главе про слои */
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
  /** y поверхности ядра (в системе слоя ядра) — сюда падает капля */
  coreSurfaceY: number
  /** масштаб относительно прокладки из истории (240 мм) */
  lengthRatio: number
}

const cache = new Map<VariantId, PadAssets>()

function prepare(texture: Texture, anisotropy: number) {
  texture.anisotropy = anisotropy
  return texture
}

/**
 * Строит (один раз на вариант) всю прокладку: ~20–60 мс на canvas-текстуры и сетки.
 * Результат кэшируется на всё время жизни страницы — переключение в витрине мгновенное.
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

  // --- 1. верхний слой: пухлая «подушка» с тиснением ---
  const topTex = makeTopTextures(p, outline, texSize)
  const topMaterial = new MeshPhysicalMaterial({
    color: COLORS.padWhite,
    map: prepare(topTex.map, anisotropy),
    bumpMap: prepare(topTex.bumpMap, anisotropy),
    bumpScale: 5,
    roughness: 0.84,
    sheen: 0.35,
    sheenRoughness: 0.7,
    sheenColor: new Color('#ffe1e9'),
    emissive: new Color(COLORS.highlight),
    emissiveIntensity: 0,
  })
  const underMaterial = new MeshStandardMaterial({ color: '#fbf6f5', roughness: 0.95 })
  const sideMaterial = new MeshStandardMaterial({ color: COLORS.padSide, roughness: 0.9 })
  const top: PadLayer = {
    geometry: buildSlab({
      outline,
      cols,
      rows,
      top: pillowHeight(p, outline),
      bottom: flat,
      bend,
      uvHalfWidth: topTex.uvHalfWidth,
    }),
    material: [topMaterial, underMaterial, sideMaterial],
    accent: topMaterial,
    restY: 0,
  }

  // --- 2. распределяющий слой ---
  const distOutline = makeOutline({
    length: p.length * 0.8,
    width: p.width * 0.72,
    waist: p.waist * 0.7,
    backFlare: p.backFlare * 0.6,
    squareness: 3,
  })
  const distTex = makeSheetBump('wave', distOutline, 1024)
  const distMaterial = new MeshPhysicalMaterial({
    color: COLORS.distribution,
    bumpMap: prepare(distTex.bumpMap, anisotropy),
    bumpScale: 3,
    roughness: 0.82,
    sheen: 0.5,
    sheenRoughness: 0.6,
    sheenColor: new Color('#e6f0ff'),
    emissive: new Color(COLORS.highlight),
    emissiveIntensity: 0,
  })
  const distribution: PadLayer = {
    geometry: buildSlab({
      outline: distOutline,
      cols: Math.round(cols * 0.6),
      rows: Math.round(rows * 0.6),
      top: sheetHeight(1.5 * MM, 3 * MM),
      bottom: flat,
      bend,
      uvHalfWidth: distTex.uvHalfWidth,
    }),
    material: distMaterial,
    accent: distMaterial,
    restY: 1.2 * MM,
  }

  // --- 3. впитывающее ядро (гранулы — отдельный InstancedMesh) ---
  const coreOutline = makeOutline({
    length: p.length * 0.76,
    width: p.width * 0.68,
    waist: p.waist * 0.66,
    backFlare: p.backFlare * 0.55,
    squareness: 3.2,
  })
  const coreThickness = 1.2 * MM
  const coreTex = makeSheetBump('fiber', coreOutline, 1024)
  const coreMaterial = new MeshStandardMaterial({
    color: COLORS.core,
    bumpMap: prepare(coreTex.bumpMap, anisotropy),
    bumpScale: 1.2,
    roughness: 0.92,
    emissive: new Color(COLORS.highlight),
    emissiveIntensity: 0,
  })
  const core: PadLayer = {
    geometry: buildSlab({
      outline: coreOutline,
      cols: Math.round(cols * 0.55),
      rows: Math.round(rows * 0.55),
      top: sheetHeight(coreThickness, 2 * MM),
      bottom: flat,
      bend,
      uvHalfWidth: coreTex.uvHalfWidth,
    }),
    material: coreMaterial,
    accent: coreMaterial,
    restY: 0.4 * MM,
  }

  // --- 4. основа с кружевным тиснением ---
  const backTex = makeSheetBump('lace', outline, 1024)
  const backMaterial = new MeshPhysicalMaterial({
    color: '#fbf8f7',
    bumpMap: prepare(backTex.bumpMap, anisotropy),
    bumpScale: 3,
    roughness: 0.9,
    sheen: 0.5,
    sheenRoughness: 0.7,
    sheenColor: new Color('#ffe1e9'),
    emissive: new Color(COLORS.highlight),
    emissiveIntensity: 0,
  })
  const back: PadLayer = {
    geometry: buildSlab({
      outline,
      cols: Math.round(cols * 0.6),
      rows: Math.round(rows * 0.6),
      top: sheetHeight(0.7 * MM, 1.5 * MM),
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
    wing = {
      geometry: buildWing(shape, bend),
      material: new MeshPhysicalMaterial({
        color: COLORS.padWhite,
        bumpMap: prepare(makeWingBump(shape, 512), anisotropy),
        bumpScale: 1.8,
        roughness: 0.86,
        sheen: 0.7,
        sheenRoughness: 0.7,
        sheenColor: new Color('#ffe1e9'),
      }),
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
    coreSurfaceY: coreThickness,
    lengthRatio: (p.length * MM) / (240 * MM),
  }
  cache.set(variant, assets)
  return assets
}

/** Радиус гранулы — экспорт для компонента */
export const BEAD_RADIUS = PAD.beadRadius
