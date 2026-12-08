import { useProgress } from '@react-three/drei'

/** Экран загрузки ассетов (модели/текстуры), использует общий менеджер загрузки three.js. */
export function LoadingScreen() {
  const { active, progress } = useProgress()

  return (
    <div className={`loading ${active ? '' : 'loading--done'}`}>
      <div className="loading__bar" style={{ transform: `scaleX(${progress / 100})` }} />
    </div>
  )
}
