import { fileURLToPath, URL } from 'node:url'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  // GLB/GLTF/HDR кладём в public/ или импортируем как URL
  assetsInclude: ['**/*.glb', '**/*.gltf', '**/*.hdr', '**/*.exr', '**/*.ktx2'],
  server: {
    // доступ с телефона в той же Wi-Fi сети: http://<IP-компьютера>:5173
    host: true,
  },
  build: {
    // 3D-чанк (three + R3F + drei) ~950 kB min / ~250 kB gzip — это ожидаемо.
    // Предупреждение сработает, если он заметно вырастет (бюджеты — в SPEC.md).
    chunkSizeWarningLimit: 1000,
  },
})
