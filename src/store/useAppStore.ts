import { create } from 'zustand'

/**
 * Глобальное состояние приложения (общий мост между 3D-сценой и HTML-UI).
 * Внутри useFrame читайте стор через useAppStore.getState(), чтобы не вызывать ре-рендер React.
 */
type AppState = {
  /** Прогресс загрузки ассетов 0–100 (пишется из сцены, читается экраном загрузки) */
  loadProgress: number
  /** Сцена смонтирована и все ассеты в Suspense загружены */
  sceneReady: boolean
  setLoadProgress: (progress: number) => void
  setSceneReady: () => void
  /** WebGL недоступен — вместо сцены текст, кнопка не нужна */
  noWebGL: boolean
  setNoWebGL: () => void

  /** Прокладка раскрыта на слои (переключается кликом по ней или кнопкой) */
  layersOpen: boolean
  toggleLayers: () => void
}

export const useAppStore = create<AppState>()((set) => ({
  loadProgress: 0,
  sceneReady: false,
  setLoadProgress: (loadProgress) => set({ loadProgress }),
  setSceneReady: () => set({ sceneReady: true }),
  noWebGL: false,
  setNoWebGL: () => set({ noWebGL: true, sceneReady: true }),

  layersOpen: false,
  toggleLayers: () => set((s) => ({ layersOpen: !s.layersOpen })),
}))
