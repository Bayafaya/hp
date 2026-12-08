import { useEffect, useLayoutEffect, useRef } from 'react'
import type { ChapterId } from '@/config/timeline'
import { useAppStore } from '@/store/useAppStore'
import { chapterProgress } from '@/utils/scroll'

/**
 * Вызывает onProgress(0..1) при каждом изменении прогресса главы — без ре-рендера.
 * Для покадровых эффектов в DOM (счётчики, CSS-переменные): мутируйте ref внутри колбэка.
 */
export function useChapterProgress(id: ChapterId, onProgress: (progress: number) => void) {
  const callback = useRef(onProgress)
  useLayoutEffect(() => {
    callback.current = onProgress
  })

  useEffect(() => {
    let last = -1
    const run = (s: ReturnType<typeof useAppStore.getState>) => {
      const p = chapterProgress(s.chapters[id], s.scrollY, s.viewportH)
      if (p === last) return
      last = p
      callback.current(p)
    }
    run(useAppStore.getState())
    return useAppStore.subscribe(run)
  }, [id])
}

/**
 * Дискретное значение от прогресса главы (номер шага и т.п.).
 * Компонент перерисуется, только когда результат select изменится.
 */
export function useChapterValue<T extends string | number | boolean>(id: ChapterId, select: (progress: number) => T) {
  return useAppStore((s) => select(chapterProgress(s.chapters[id], s.scrollY, s.viewportH)))
}
