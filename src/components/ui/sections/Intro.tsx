import { useRef, type CSSProperties } from 'react'
import { useChapterProgress } from '@/hooks/useChapterProgress'

const STATEMENT =
  'Levante — это не просто прокладка. Это четыре слоя, продуманные до миллиметра, японская технология и производство по стандарту качества ISO 9001:2015.'
const ACCENT = new Set(['четыре', 'слоя,', 'японская', 'технология'])

/** Манифест: слова «проявляются» по мере скролла */
export function Intro() {
  const ref = useRef<HTMLParagraphElement>(null)
  const words = STATEMENT.split(' ')

  useChapterProgress('intro', (p) => {
    ref.current?.style.setProperty('--p', p.toFixed(3))
  })

  return (
    <section className="chapter chapter--sticky" data-chapter="intro" data-bg="blush" style={{ '--h': '230vh' } as CSSProperties}>
      <div className="stage stage--left">
        <div className="copy copy--wide">
          <p className="eyebrow">Почему Levante</p>
          <p ref={ref} className="statement" style={{ '--n': words.length } as CSSProperties}>
            {words.map((w, i) => (
              <span key={i} style={{ '--i': i } as CSSProperties} className={ACCENT.has(w) ? 'accent' : undefined}>
                {w}{' '}
              </span>
            ))}
          </p>
        </div>
      </div>
    </section>
  )
}
