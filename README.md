# hp

3D-проект на **three.js** + **React** (React Three Fiber).

## Стек

| Задача | Библиотека |
| --- | --- |
| Сборка / dev-сервер | Vite + TypeScript |
| 3D-движок | three.js |
| React-рендерер для three | @react-three/fiber |
| Готовые 3D-хелперы (камера, загрузка моделей, Grid, Html…) | @react-three/drei |
| Глобальное состояние (мост 3D ↔ UI) | zustand |
| Debug-панель с ползунками | leva |

## Запуск

```bash
npm install
npm run dev       # http://localhost:5173
npm run build     # production-сборка в dist/
npm run preview   # просмотр сборки
```

Debug-режим (панель leva, FPS, оси): открыть `http://localhost:5173/#debug`.

## Архитектура

```
public/
  models/      .glb / .gltf модели   → useGLTF('/models/name.glb')
  textures/    текстуры              → useTexture('/textures/name.jpg')
  hdri/        карты окружения       → <Environment files="/hdri/name.hdr" />
src/
  main.tsx                 точка входа
  app/App.tsx              композиция слоёв: Canvas + HTML UI
  config/scene.ts          константы: камера, DPR, цвета, флаг debug
  scene/                   всё внутри <Canvas>
    Experience.tsx         Canvas, настройки рендерера, Suspense
    World.tsx              содержимое сцены (сюда добавлять объекты)
    Lights.tsx             освещение
    Debug.tsx              Stats / хелперы (только в #debug)
  components/
    three/                 переиспользуемые 3D-компоненты (меши, модели)
    ui/                    HTML-интерфейс поверх Canvas (Overlay, Loading)
    debug/                 debug-панель leva
  store/                   zustand-сторы
  hooks/                   кастомные хуки
  shaders/                 GLSL (импорт: import frag from './x.frag?raw')
  utils/                   вспомогательные функции
  styles/                  глобальные стили
```

### Правила

- **3D только внутри `<Canvas>`** (`src/scene`, `src/components/three`). Хуки R3F (`useFrame`, `useThree`) работают только там.
- **UI это обычный HTML** поверх Canvas (`src/components/ui`). У `.overlay` стоит `pointer-events: none`, чтобы не перехватывать управление камерой.
- **Связь 3D ↔ UI** идёт через zustand (`src/store`). В `useFrame` читайте стор через `useAppStore.getState()`, а не через хук, чтобы не вызывать ре-рендеры.
- **Анимации** делайте мутацией `ref` в `useFrame`, а не через `setState`.
- **Импорт** идёт через алиас `@/` → `src/`.
