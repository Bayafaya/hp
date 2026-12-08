import { useEffect } from 'react'
import { CHAPTERS, type ChapterId } from '@/config/timeline'
import { useAppStore } from '@/store/useAppStore'
import type { ChapterMap } from '@/utils/scroll'

const isChapter = (id: string | undefined): id is ChapterId => !!id && (CHAPTERS as readonly string[]).includes(id)

/**
 * Мост «страница → стор»: положения глав (data-chapter), scrollY, указатель мыши
 * и тема фона (data-bg главы в центре экрана → html[data-theme]).
 * Вызывается один раз в корне страницы.
 */
export function useScrollTracking() {
  useEffect(() => {
    const root = document.documentElement
    let sections: { el: HTMLElement; id: ChapterId; top: number; bottom: number; bg: string }[] = []
    let theme = ''

    const updateTheme = (y: number) => {
      const mid = y + window.innerHeight * 0.5
      const current = sections.find((s) => mid >= s.top && mid < s.bottom)
      const next = current?.bg ?? 'blush'
      if (next !== theme) {
        theme = next
        root.dataset.theme = next
      }
    }

    const onScroll = () => {
      const y = window.scrollY
      useAppStore.getState().setScroll(y)
      updateTheme(y)
    }

    const measure = () => {
      const y = window.scrollY
      const chapters: ChapterMap = {}
      sections = []
      document.querySelectorAll<HTMLElement>('[data-chapter]').forEach((el) => {
        const id = el.dataset.chapter
        if (!isChapter(id)) return
        const rect = el.getBoundingClientRect()
        const top = rect.top + y
        chapters[id] = { top, height: rect.height }
        sections.push({ el, id, top, bottom: top + rect.height, bg: el.dataset.bg ?? 'blush' })
      })
      useAppStore.getState().setLayout(window.innerHeight, chapters)
      onScroll()
    }

    const onPointer = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return
      useAppStore.getState().setPointer((e.clientX / window.innerWidth) * 2 - 1, (e.clientY / window.innerHeight) * 2 - 1)
    }

    // высота документа меняется при загрузке картинок и шрифтов — пересчитываем главы
    const resizeObserver = new ResizeObserver(measure)
    resizeObserver.observe(document.body)
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', measure)
    window.addEventListener('pointermove', onPointer, { passive: true })
    document.fonts?.ready.then(measure)
    measure()

    return () => {
      resizeObserver.disconnect()
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', measure)
      window.removeEventListener('pointermove', onPointer)
    }
  }, [])
}
