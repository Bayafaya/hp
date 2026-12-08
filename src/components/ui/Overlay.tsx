import { useEffect, useRef } from 'react'
import { useAppStore } from '@/store/useAppStore'
import { Logo } from './parts/Logo'

/** Фиксированный HUD поверх страницы: шапка и полоска прогресса. pointer-events — только у ссылок. */
export function Overlay() {
  const scrolled = useAppStore((s) => s.scrollY > 40)
  const bar = useRef<HTMLDivElement>(null)

  // прогресс чтения — мутацией стиля, без ре-рендера на каждый scroll
  useEffect(
    () =>
      useAppStore.subscribe((s) => {
        const max = document.documentElement.scrollHeight - s.viewportH
        if (bar.current) bar.current.style.transform = `scaleX(${max > 0 ? s.scrollY / max : 0})`
      }),
    [],
  )

  return (
    <div className="overlay">
      <div ref={bar} className="progress" aria-hidden="true" />
      <header className={`header ${scrolled ? 'header--scrolled' : ''}`}>
        <a href="#top" className="header__logo" aria-label="Levante — наверх">
          <Logo />
        </a>
        <nav className="header__nav" aria-label="Основная навигация">
          <a href="#layers">Технология</a>
          <a href="#quality">Качество</a>
          <a href="#lineup">Линейка</a>
        </nav>
        <a href="#lineup" className="btn btn--small btn--primary">
          Подобрать
        </a>
      </header>
    </div>
  )
}
