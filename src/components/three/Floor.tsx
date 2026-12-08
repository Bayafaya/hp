import { Grid } from '@react-three/drei'
import { COLORS } from '@/config/scene'

export function Floor() {
  return (
    <group>
      <mesh rotation-x={-Math.PI / 2} receiveShadow>
        <planeGeometry args={[50, 50]} />
        <meshStandardMaterial color={COLORS.floor} />
      </mesh>
      <Grid
        position={[0, 0.001, 0]}
        args={[50, 50]}
        cellColor="#2a2d36"
        sectionColor="#3a3e4a"
        fadeDistance={30}
        infiniteGrid
      />
    </group>
  )
}
