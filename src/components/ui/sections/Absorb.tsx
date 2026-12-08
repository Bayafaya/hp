import type { CSSProperties } from 'react'
import { useChapterValue } from '@/hooks/useChapterProgress'

const STEPS = ['Касание', 'Впитывание', 'Сухость']

/** Капля падает на гранулы ядра (3D), шаги подсвечиваются по прогрессу главы */
function stepAt(p: number) {
  if (p < 0.2) return -1
  if (p < 0.5) return 0
  if (p < 0.74) return 1
  return 2
}

export function Absorb() {
  const step = useChapterValue('absorb', stepAt)

  return (
    <section className="chapter chapter--sticky" data-chapter="absorb" data-bg="cool" style={{ '--h': '340vh' } as CSSProperties}>
      <div className="stage stage--left">
        <div className="copy">
          <p className="eyebrow eyebrow--blue">Мгновенное впитывание</p>
          <h2 className="title">
            Капля уходит вглубь. <em>Поверхность остаётся сухой.</em>
          </h2>
          <p className="lead">
            Гелевые гранулы впитывающего ядра вбирают влагу и удерживают её внутри — вы чувствуете только мягкость и свежесть.
          </p>
          <ol className="steps">
            {STEPS.map((s, i) => (
              <li key={s} className={i <= step ? 'is-done' : undefined}>
                <span>{i + 1}</span>
                {s}
              </li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  )
}
