# hp

Прокладка **Levante Premium** крупно в 3D — процедурная модель на **three.js** + **React** (React Three Fiber); клик раскрывает слои. Что и зачем строим — [SPEC.md](SPEC.md).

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

Прозрачный Canvas на весь экран (фон-студию даёт CSS), страница не скроллится. `ProductStage` ставит прокладку в кадр и по клику (`layersOpen` в сторе) плавно раскрывает слои; кнопка внизу делает то же для клавиатуры и скринридеров. Скролл-лендинг из 11 глав, который был здесь раньше, лежит в коммите `2401747`.

```
public/
  images/      фото бренда (WebP; сейчас не используются)
  models/      .glb / .gltf модели   → useGLTF('/models/name.glb')
  textures/    текстуры              → useTexture('/textures/name.jpg')
  hdri/        карты окружения
src/
  main.tsx                 точка входа
  app/App.tsx              композиция: Canvas + кнопка «Раскрыть слои» + загрузка
  config/
    scene.ts               камера, свет, цвета, размеры прокладки, флаг debug
    quality.ts             качество графики по устройству (low/high, ?quality=low)
    products.ts            линейка: 5 вариантов с данными с упаковки + параметры 3D-формы
  scene/                   всё внутри <Canvas>
    Experience.tsx         Canvas, рендерер, предкомпиляция шейдеров за экраном загрузки
    World.tsx              содержимое сцены
    ProductStage.tsx       прокладка в кадре: ракурс, клик → слои, наведение, тень
    FreeCamera.tsx         свободная камера (OrbitControls) + возврат ракурса при раскрытии
    Lights.tsx             освещение
    StudioEnvironment.tsx  студийное окружение для отражений (PMREM, без HDRI)
    Debug.tsx              Stats / хелперы (только в #debug)
    debug/                 debug-обёртки с leva (грузятся лениво только в #debug)
  components/
    three/
      pad/                 процедурная прокладка: геометрия, поле высот → текстуры, волокна (padMaterial), Pad.tsx
      SoftShadow.tsx       мягкая тень-плоскость
    ui/
      LayersToggle.tsx     кнопка «Раскрыть слои / Собрать прокладку»
      parts/Logo.tsx       текстовый логотип (экран загрузки)
      LoadingScreen.tsx
    debug/                 debug-панель leva
  store/                   zustand: загрузка, раскрыты ли слои
  utils/                   math (clamp/lerp/smoothstep)
  styles/                  глобальные стили
```

### Правила

- **3D только внутри `<Canvas>`** (`src/scene`, `src/components/three`). Хуки R3F (`useFrame`, `useThree`) работают только там.
- **UI это обычный HTML** поверх Canvas (`src/components/ui`). Canvas сам принимает клики (по прокладке); HTML поверх него должен быть маленьким и не перекрывать её.
- **Связь 3D ↔ UI** идёт через zustand (`src/store`). В `useFrame` читайте стор через `useAppStore.getState()`, а не через хук, чтобы не вызывать ре-рендеры.
- **Анимации** делайте мутацией `ref` в `useFrame`, а не через `setState`.
- **Импорт** идёт через алиас `@/` → `src/`.
