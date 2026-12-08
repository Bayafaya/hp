import type { CSSProperties, ReactNode } from 'react'
import type { ChapterId } from '@/config/timeline'

type Props = {
  chapter: ChapterId
  /** высота главы — сколько скролла она «держит» экран */
  height: string
  side: 'left' | 'right'
  bg?: string
  id?: string
  eyebrow: string
  title: ReactNode
  children: ReactNode
}

/** Типовая sticky-глава: текст с одной стороны, 3D-прокладка — с другой */
export function StoryChapter({ chapter, height, side, bg = 'blush', id, eyebrow, title, children }: Props) {
  return (
    <section className="chapter chapter--sticky" data-chapter={chapter} data-bg={bg} id={id} style={{ '--h': height } as CSSProperties}>
      <div className={`stage stage--${side}`}>
        <div className="copy">
          <p className="eyebrow">{eyebrow}</p>
          <h2 className="title">{title}</h2>
          {children}
        </div>
      </div>
    </section>
  )
}
