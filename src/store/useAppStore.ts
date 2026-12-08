import { create } from 'zustand'
import { STORY_VARIANT, type VariantId } from '@/config/products'
import type { ChapterMap } from '@/utils/scroll'

/**
 * Глобальное состояние приложения (общий мост между 3D-сценой и HTML-UI).
 * Для частых обновлений внутри useFrame читайте стор через useAppStore.getState(),
 * чтобы не вызывать ре-рендер React.
 */
type AppState = {
  /** Прогресс загрузки ассетов 0–100 (пишется из сцены, читается экраном загрузки) */
  loadProgress: number
  /** Сцена смонтирована и все ассеты в Suspense загружены */
  sceneReady: boolean
  setLoadProgress: (progress: number) => void
  setSceneReady: () => void

  /** window.scrollY — пишет useScrollTracking на каждый scroll */
  scrollY: number
  /** высота экрана, px */
  viewportH: number
  /** положения глав (data-chapter) в документе — пересчитываются при ресайзе */
  chapters: ChapterMap
  setScroll: (scrollY: number) => void
  setLayout: (viewportH: number, chapters: ChapterMap) => void

  /** указатель мыши, -1..1 (для лёгкого параллакса прокладки) */
  pointer: { x: number; y: number }
  setPointer: (x: number, y: number) => void

  /** вариант, выбранный в витрине */
  variant: VariantId
  setVariant: (variant: VariantId) => void
}

export const useAppStore = create<AppState>()((set) => ({
  loadProgress: 0,
  sceneReady: false,
  setLoadProgress: (loadProgress) => set({ loadProgress }),
  setSceneReady: () => set({ sceneReady: true }),

  scrollY: 0,
  viewportH: typeof window !== 'undefined' ? window.innerHeight : 800,
  chapters: {},
  setScroll: (scrollY) => set({ scrollY }),
  setLayout: (viewportH, chapters) => set({ viewportH, chapters }),

  pointer: { x: 0, y: 0 },
  setPointer: (x, y) => set({ pointer: { x, y } }),

  variant: STORY_VARIANT,
  setVariant: (variant) => set({ variant }),
}))
