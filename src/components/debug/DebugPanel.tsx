import { Leva } from 'leva'
import { IS_DEBUG } from '@/config/scene'

/**
 * Панель leva видна только в режиме #debug.
 * useControls можно использовать в любом компоненте — без #debug берутся значения по умолчанию.
 */
export function DebugPanel() {
  return <Leva hidden={!IS_DEBUG} collapsed={false} />
}
