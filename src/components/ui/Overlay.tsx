import { useAppStore } from '@/store/useAppStore'

/** HTML-интерфейс поверх Canvas. pointer-events отключены везде, кроме интерактивных элементов. */
export function Overlay() {
  const clicks = useAppStore((s) => s.clicks)

  return (
    <div className="overlay">
      <header className="overlay__header">
        <h1>hp</h1>
        <span>clicks: {clicks}</span>
      </header>
    </div>
  )
}
