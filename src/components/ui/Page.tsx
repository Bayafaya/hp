import { useScrollTracking } from '@/hooks/useScrollTracking'
import { useReveal } from '@/hooks/useReveal'
import { Hero } from './sections/Hero'
import { Intro } from './sections/Intro'
import { Layers } from './sections/Layers'
import { Absorb } from './sections/Absorb'
import { StoryChapter } from './sections/StoryChapter'
import { Hours } from './sections/Hours'
import { Trust } from './sections/Trust'
import { Gallery } from './sections/Gallery'
import { Lineup } from './sections/Lineup'
import { Finale } from './sections/Finale'

/**
 * Скроллящаяся страница поверх fixed-canvas. Порядок секций = порядок глав в config/timeline.ts.
 * Прозрачные главы показывают 3D-прокладку, непрозрачные (trust, gallery, finale) наезжают «шторкой».
 */
export function Page() {
  useScrollTracking()
  useReveal()

  return (
    <main className="page">
      <Hero />
      <Intro />
      <Layers />
      <Absorb />
      <StoryChapter
        chapter="thin"
        height="220vh"
        side="left"
        eyebrow="Ультратонкая защита"
        title={
          <>
            Тонкая. Незаметная. <em>Надёжная.</em>
          </>
        }
      >
        <p className="lead">
          Прокладка повторяет движения тела и не ощущается под одеждой, а 3D-форма с объёмными бортиками удерживает влагу там, где нужно.
        </p>
      </StoryChapter>
      <StoryChapter
        chapter="grip"
        height="280vh"
        side="right"
        eyebrow="Фиксация без смещения"
        title={
          <>
            Держится уверенно. <em>Весь день.</em>
          </>
        }
      >
        <p className="lead">
          Крылышки мягко обхватывают бельё, а клеевой слой надёжно фиксирует прокладку — можно двигаться свободно и не думать о защите.
        </p>
      </StoryChapter>
      <Hours />
      <Trust />
      <Gallery />
      <Lineup />
      <Finale />
    </main>
  )
}
