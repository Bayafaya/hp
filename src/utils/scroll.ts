import type { ChapterId } from '@/config/timeline'
import { clamp } from './math'

/** Положение главы в документе, px */
export type ChapterRange = { top: number; height: number }
export type ChapterMap = Partial<Record<ChapterId, ChapterRange>>

/** Скролл, на котором верх главы касается верха экрана */
export const chapterStart = (r: ChapterRange) => r.top

/** Скролл, на котором низ главы касается низа экрана */
export const chapterEnd = (r: ChapterRange, vh: number) => r.top + Math.max(0, r.height - vh)

/** Прогресс главы 0→1 (для sticky-глав — время «залипания») */
export function chapterProgress(r: ChapterRange | undefined, scrollY: number, vh: number) {
  if (!r) return 0
  const start = chapterStart(r)
  const end = chapterEnd(r, vh)
  if (end <= start) return scrollY >= start ? 1 : 0
  return clamp((scrollY - start) / (end - start))
}

/**
 * Canvas полностью закрыт непрозрачными секциями — рендер можно остановить.
 * trust + gallery идут подряд до витрины; finale закрывает всё после неё.
 */
export function isCanvasCovered(chapters: ChapterMap, scrollY: number, vh: number) {
  const { trust, lineup, finale } = chapters
  if (trust && lineup && scrollY >= trust.top && scrollY + vh <= lineup.top) return true
  if (finale && scrollY >= finale.top) return true
  return false
}

/** Ниже начала «trust» прокладка показывает выбранный вариант, а не героя истории */
export function isPastStory(chapters: ChapterMap, scrollY: number) {
  return !!chapters.trust && scrollY >= chapters.trust.top
}
