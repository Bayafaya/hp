import { useControls } from 'leva'
import { LIGHTS } from '@/config/scene'
import { Lights } from '../Lights'

/** Debug-обёртка над Lights: ползунки leva. Грузится лениво только в #debug. */
export function LightsDebug() {
  const values = useControls('Lights', {
    ambient: { value: LIGHTS.ambient, min: 0, max: 3, step: 0.05 },
    keyLight: { value: LIGHTS.keyLight, min: 0, max: 6, step: 0.1 },
    rim: { value: LIGHTS.rim, min: 0, max: 6, step: 0.1 },
    environment: { value: LIGHTS.environment, min: 0, max: 3, step: 0.05 },
  })

  return <Lights {...values} />
}
