import { ShaderChunk, Vector2, type MeshStandardMaterial, type Texture } from 'three'

export type FiberDetail = {
  /** плитка волокон (fiberTexture): RG — наклон, A — светлота */
  map: Texture
  /** сколько раз плитка укладывается на единицу UV материала (по u и v отдельно) */
  repeat: Vector2
  /** сила рельефа волокон (добавка к xy нормали) */
  strength: number
  /** насколько темнее промежутки между волокнами, 0..1 */
  albedo: number
}

const DISPLACE_FROM_ALPHA = ShaderChunk.displacementmap_vertex.replace(
  'texture2D( displacementMap, vDisplacementMapUv ).x',
  'texture2D( displacementMap, vDisplacementMapUv ).a',
)

/**
 * Дорабатывает стандартный шейдер three (MeshStandard/MeshPhysical), не заменяя его:
 * - поверх основной normal map накладывается мелкая плитка волокон нетканого полотна —
 *   в UV материала, поэтому волокна «лежат» на поверхности и тянутся вместе с ней;
 * - displacementFromAlpha: смещение вершин читается из альфы normal map
 *   (один массив вместо отдельной текстуры смещения).
 * Нужна normal map у материала (через её UV берутся координаты волокон).
 */
export function addFiberDetail(material: MeshStandardMaterial, fiber: FiberDetail, displacementFromAlpha = false) {
  const params = new Vector2(fiber.strength, fiber.albedo)
  material.onBeforeCompile = (shader) => {
    shader.uniforms.fiberMap = { value: fiber.map }
    shader.uniforms.fiberRepeat = { value: fiber.repeat }
    shader.uniforms.fiberParams = { value: params }
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <normalmap_pars_fragment>',
        `#include <normalmap_pars_fragment>
uniform sampler2D fiberMap;
uniform vec2 fiberRepeat;
uniform vec2 fiberParams;`,
      )
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>
vec4 fiber = texture2D( fiberMap, vNormalMapUv * fiberRepeat );
diffuseColor.rgb *= 1.0 - fiberParams.y * ( 1.0 - fiber.a );`,
      )
      .replace(
        'mapN.xy *= normalScale;',
        `mapN.xy *= normalScale;
mapN.xy += ( fiber.xy * 2.0 - 1.0 ) * fiberParams.x;`,
      )
    if (displacementFromAlpha) {
      shader.vertexShader = shader.vertexShader.replace('#include <displacementmap_vertex>', DISPLACE_FROM_ALPHA)
    }
  }
  material.customProgramCacheKey = () => (displacementFromAlpha ? 'fiber+disp' : 'fiber')
}
