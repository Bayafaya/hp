import { useRef, type CSSProperties } from 'react'
import { useChapterProgress } from '@/hooks/useChapterProgress'
import { PROTECTION_HOURS } from '@/config/products'
import { remap } from '@/utils/math'

/** «До 10 часов»: счётчик синхронен золотому кольцу вокруг 3D-прокладки */
export function Hours() {
  const number = useRef<HTMLSpanElement>(null)

  useChapterProgress('hours', (p) => {
    // кольцо в таймлайне заполняется к 0.85 прогресса главы
    const value = Math.round(remap(p, 0, 0.85) * PROTECTION_HOURS)
    if (number.current && number.current.textContent !== String(value)) number.current.textContent = String(value)
  })

  return (
    <section className="chapter chapter--sticky" data-chapter="hours" data-bg="warm" style={{ '--h': '260vh' } as CSSProperties}>
      <div className="stage stage--left">
        <div className="copy">
          <p className="eyebrow">До 10 часов защиты</p>
          <p className="hours" aria-label={`До ${PROTECTION_HOURS} часов защиты`}>
            <span ref={number} aria-hidden="true">
              0
            </span>
            <small aria-hidden="true">часов</small>
          </p>
          <h2 className="title title--sm">
            Уверенность на весь день — <em>и всю ночь</em>
          </h2>
          <p className="lead">
            Подберите впитываемость по шкале капель на упаковке: от 1 капли для ежедневных до 7 капель для ночных.
          </p>
        </div>
      </div>
    </section>
  )
}
