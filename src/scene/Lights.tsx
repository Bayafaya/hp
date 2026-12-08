import { COLORS, LIGHTS } from '@/config/scene'
import { StudioEnvironment } from './StudioEnvironment'

type LightsProps = {
  ambient?: number
  keyLight?: number
  rim?: number
  environment?: number
}

/**
 * Мягкий «студийный» свет, как на предметных рендерах.
 * Блики на гранулах, капле и золотом кольце даёт StudioEnvironment —
 * панели света, запечённые один раз в кубкарту, без загрузки HDRI из сети.
 * Значения по умолчанию — из config/scene.ts. В #debug их крутит LightsDebug через leva.
 */
export function Lights({
  ambient = LIGHTS.ambient,
  keyLight = LIGHTS.keyLight,
  rim = LIGHTS.rim,
  environment = LIGHTS.environment,
}: LightsProps) {
  return (
    <>
      <hemisphereLight args={[COLORS.hemiSky, COLORS.hemiGround, ambient]} />
      <directionalLight position={[-4, 6, 2.5]} intensity={keyLight} />
      <directionalLight position={[3, -2, 5]} intensity={keyLight * 0.25} color="#fff1ea" />
      <directionalLight position={[5, 2, -4]} intensity={rim} color={COLORS.rimLight} />
      <StudioEnvironment intensity={environment} />
    </>
  )
}
