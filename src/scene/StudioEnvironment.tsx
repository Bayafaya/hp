import { useEffect } from 'react'
import { useThree } from '@react-three/fiber'
import {
  CircleGeometry,
  Color,
  DoubleSide,
  Mesh,
  MeshBasicMaterial,
  PlaneGeometry,
  PMREMGenerator,
  Scene,
  type Vector3Tuple,
} from 'three'

type Panel = {
  form: 'rect' | 'circle'
  color: string
  intensity: number
  position: Vector3Tuple
  scale: [number, number]
}

/** Светящиеся панели «студии» — дают блики на гранулах, капле и золотом кольце */
const PANELS: Panel[] = [
  { form: 'rect', color: '#ffffff', intensity: 2.6, position: [0, 6, 3], scale: [12, 4] },
  { form: 'rect', color: '#ffd6e0', intensity: 1.6, position: [-7, 1, 3], scale: [4, 8] },
  { form: 'rect', color: '#dce9ff', intensity: 1.3, position: [7, 0, 2], scale: [4, 8] },
  { form: 'circle', color: '#ffffff', intensity: 4, position: [3, 3, 7], scale: [2.2, 2.2] },
  // светлый «пол» студии: камера свободная, и снизу прокладка (основа, изнанка слоёв) не должна быть серой
  { form: 'rect', color: '#fbf0f0', intensity: 1.7, position: [0, -6, 0], scale: [12, 12] },
]

/** Светлые стены «студии» между панелями — без них в стекле гранул по краю отражается чернота */
const ROOM = { color: '#f6eef0', intensity: 0.32 }

/**
 * Окружение для отражений без HDRI: сцена из панелей один раз запекается в PMREM-кубкарту.
 * Легче drei <Environment> (не тянет загрузчики HDR/EXR) и не ходит в сеть.
 */
export function StudioEnvironment({ intensity = 1 }: { intensity?: number }) {
  // scene/gl берём через get() внутри эффектов: это внешние объекты three, а не React-состояние
  const get = useThree((s) => s.get)

  useEffect(() => {
    const { gl, scene } = get()
    const studio = new Scene()
    studio.background = new Color(ROOM.color).multiplyScalar(ROOM.intensity)
    const rect = new PlaneGeometry(1, 1)
    const circle = new CircleGeometry(0.5, 48)
    const materials: MeshBasicMaterial[] = []
    for (const p of PANELS) {
      const material = new MeshBasicMaterial({
        color: new Color(p.color).multiplyScalar(p.intensity),
        side: DoubleSide,
        toneMapped: false,
      })
      materials.push(material)
      const mesh = new Mesh(p.form === 'rect' ? rect : circle, material)
      mesh.position.set(...p.position)
      mesh.scale.set(p.scale[0], p.scale[1], 1)
      mesh.lookAt(0, 0, 0)
      studio.add(mesh)
    }

    const pmrem = new PMREMGenerator(gl)
    const target = pmrem.fromScene(studio, 0.02)
    scene.environment = target.texture

    return () => {
      if (scene.environment === target.texture) scene.environment = null
      target.dispose()
      pmrem.dispose()
      rect.dispose()
      circle.dispose()
      materials.forEach((m) => m.dispose())
    }
  }, [get])

  useEffect(() => {
    get().scene.environmentIntensity = intensity
  }, [get, intensity])

  return null
}
