import type { CSSProperties } from 'react'
import { useChapterValue } from '@/hooks/useChapterProgress'
import { activeLayer } from '@/config/timeline'

const LAYERS = [
  {
    title: 'Мягкий верхний слой',
    text: 'Нежное хлопковое прикосновение и рельефная стёжка, которая мягко отводит влагу от кожи.',
    tag: 'Без пластика и раздражений',
  },
  {
    title: 'Распределяющий слой',
    text: 'Сразу разводит влагу по всей длине, чтобы она не задерживалась у поверхности.',
    tag: 'Сухость по всей длине',
  },
  {
    title: 'Впитывающее ядро',
    text: 'Гелевые гранулы мгновенно впитывают влагу и надёжно запирают её внутри.',
    tag: 'Мгновенное впитывание',
  },
  {
    title: 'Надёжная основа',
    text: 'Ультратонкая основа с клеевым слоем держит прокладку на месте весь день.',
    tag: 'Фиксация без смещения',
  },
]

/** Разбор на слои: 3D-прокладка слева, по очереди подсвечивается слой, о котором текст */
export function Layers() {
  const active = useChapterValue('layers', activeLayer)

  return (
    <section
      className="chapter chapter--sticky"
      data-chapter="layers"
      data-bg="blush"
      id="layers"
      style={{ '--h': '480vh' } as CSSProperties}
    >
      <div className="stage stage--right">
        <div className="copy">
          <p className="eyebrow">Анатомия качества</p>
          <h2 className="title">
            Четыре слоя <em>заботы</em>
          </h2>
          <ol className="layer-list">
            {LAYERS.map((layer, i) => (
              <li key={layer.title} className={i === active ? 'is-active' : undefined} aria-current={i === active ? 'step' : undefined}>
                <span className="layer-list__num">0{i + 1}</span>
                <div>
                  <h3>{layer.title}</h3>
                  <p>{layer.text}</p>
                  <span className="tag">{layer.tag}</span>
                </div>
              </li>
            ))}
          </ol>
          <p className="hint" aria-hidden={active >= 0}>
            {active < 0 ? 'Листайте — прокладка разберётся на слои' : `${active + 1} / ${LAYERS.length}`}
          </p>
        </div>
      </div>
    </section>
  )
}
