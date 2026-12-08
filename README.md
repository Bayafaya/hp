# hp

Промо-лендинг прокладок **Levante Premium**: скролл-сюжет с процедурной 3D-прокладкой на **three.js** + **React** (React Three Fiber). Что и зачем строим — [SPEC.md](SPEC.md).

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

Неподвижный прозрачный Canvas лежит **под** обычной HTML-страницей с нативным скроллом. Страница состоит из глав `<section data-chapter="…">`; `useScrollTracking` меряет их и кладёт в стор, а `PadStory` в `useFrame` считает прогресс текущей главы и интерполирует позу прокладки по ключевым кадрам из `config/timeline.ts`.

```
public/
  images/      фото бренда (WebP; *-wide — десктоп, *-tall — телефон)
  models/      .glb / .gltf модели   → useGLTF('/models/name.glb')
  textures/    текстуры              → useTexture('/textures/name.jpg')
  hdri/        карты окружения
src/
  main.tsx                 точка входа
  app/App.tsx              композиция слоёв: Canvas + страница + шапка + загрузка
  config/
    scene.ts               камера, свет, цвета, размеры прокладки, флаг debug
    quality.ts             качество графики по устройству (low/high, ?quality=low)
    products.ts            линейка: 5 вариантов с данными с упаковки + параметры 3D-формы
    timeline.ts            главы и ключевые кадры позы прокладки
  scene/                   всё внутри <Canvas>
    Experience.tsx         Canvas, рендерер, пауза рендера под непрозрачными разделами
    World.tsx              содержимое сцены
    PadStory.tsx           прокладка, ведомая скроллом (+ кольцо часов, тень)
    choreography.ts        выборка позы по scrollY
    Lights.tsx             освещение
    StudioEnvironment.tsx  студийное окружение для отражений (PMREM, без HDRI)
    Debug.tsx              Stats / хелперы (только в #debug)
    debug/                 debug-обёртки с leva (грузятся лениво только в #debug)
  components/
    three/
      pad/                 процедурная прокладка: геометрия, canvas-текстуры, материалы, Pad.tsx
      HoursRing.tsx        золотое кольцо «10 часов»
      SoftShadow.tsx       мягкая тень-плоскость
    ui/
      Page.tsx             порядок глав
      sections/            главы страницы (Hero, Layers, Absorb, … Finale)
      parts/               Logo, Picture, Drops, иконки
      Overlay.tsx          шапка и полоса прогресса
      LoadingScreen.tsx
    debug/                 debug-панель leva
  store/                   zustand: скролл, раскладка глав, выбранный вариант
  hooks/                   useScrollTracking, useChapterProgress, useReveal
  utils/                   math (clamp/lerp/smoothstep), scroll (прогресс глав)
  styles/                  глобальные стили и темы фона
```

### Как добавить главу

1. Добавить id в `CHAPTERS` и ключевые кадры `key('<id>', at, {…})` в `build()` (`src/config/timeline.ts`).
2. Сделать раздел в `src/components/ui/sections/` с `data-chapter="<id>"` (липкая сцена — класс `chapter--sticky` и `--h`).
3. Вставить его в `Page.tsx` в том же порядке, что и в `CHAPTERS`.

### Правила

- **3D только внутри `<Canvas>`** (`src/scene`, `src/components/three`). Хуки R3F (`useFrame`, `useThree`) работают только там.
- **UI это обычный HTML** поверх Canvas (`src/components/ui`). У `.overlay` стоит `pointer-events: none`, чтобы не перехватывать управление камерой.
- **Связь 3D ↔ UI** идёт через zustand (`src/store`). В `useFrame` читайте стор через `useAppStore.getState()`, а не через хук, чтобы не вызывать ре-рендеры.
- **Анимации** делайте мутацией `ref` в `useFrame`, а не через `setState`.
- **Импорт** идёт через алиас `@/` → `src/`.
