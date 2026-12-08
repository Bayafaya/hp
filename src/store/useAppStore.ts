import { create } from 'zustand'

/**
 * Глобальное состояние приложения (общий мост между 3D-сценой и HTML-UI).
 * Для частых обновлений внутри useFrame читайте стор через useAppStore.getState(),
 * чтобы не вызывать ре-рендер React.
 */
type AppState = {
  clicks: number
  increment: () => void
}

export const useAppStore = create<AppState>()((set) => ({
  clicks: 0,
  increment: () => set((s) => ({ clicks: s.clicks + 1 })),
}))
