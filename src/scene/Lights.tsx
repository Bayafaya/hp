import { useControls } from 'leva'

export function Lights() {
  const { ambient, sun } = useControls('Lights', {
    ambient: { value: 0.4, min: 0, max: 2, step: 0.05 },
    sun: { value: 2, min: 0, max: 5, step: 0.1 },
  })

  return (
    <>
      <hemisphereLight args={['#ffffff', '#30323a', ambient]} />
      <directionalLight
        castShadow
        position={[5, 8, 4]}
        intensity={sun}
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-10}
        shadow-camera-right={10}
        shadow-camera-top={10}
        shadow-camera-bottom={-10}
        shadow-bias={-0.0005}
      />
    </>
  )
}
