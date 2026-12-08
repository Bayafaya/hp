import { OrbitControls } from '@react-three/drei'
import { Lights } from './Lights'
import { Debug } from './Debug'
import { Floor } from '@/components/three/Floor'
import { InteractiveBox } from '@/components/three/InteractiveBox'

/** Содержимое сцены. Сюда добавляются модели, эффекты и т.д. */
export function World() {
  return (
    <>
      <Debug />
      <Lights />
      <OrbitControls makeDefault enableDamping maxPolarAngle={Math.PI / 2.1} />

      <InteractiveBox position={[0, 0.5, 0]} />
      <Floor />
    </>
  )
}
