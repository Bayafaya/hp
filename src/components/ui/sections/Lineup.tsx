import { useRef, type KeyboardEvent, type CSSProperties } from 'react'
import { PRODUCTS, PROTECTION_HOURS, getProduct } from '@/config/products'
import { useAppStore } from '@/store/useAppStore'
import { Drops } from '../parts/Drops'

/** Витрина: переключатель вариантов; 3D-прокладка слева меняет форму под выбранный */
export function Lineup() {
  const variant = useAppStore((s) => s.variant)
  const setVariant = useAppStore((s) => s.setVariant)
  const product = getProduct(variant)
  const tabs = useRef<(HTMLButtonElement | null)[]>([])

  // стрелки ←/→ переключают вкладки (паттерн WAI-ARIA tabs)
  const onKeyDown = (e: KeyboardEvent, index: number) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return
    e.preventDefault()
    const next = (index + (e.key === 'ArrowRight' ? 1 : -1) + PRODUCTS.length) % PRODUCTS.length
    setVariant(PRODUCTS[next].id)
    tabs.current[next]?.focus()
  }

  return (
    <section
      className="chapter chapter--sticky lineup"
      data-chapter="lineup"
      data-bg="blush"
      id="lineup"
      style={{ '--h': '170vh', '--pack': product.color } as CSSProperties}
    >
      <div className="stage stage--right">
        <div className="copy copy--panel">
          <p className="eyebrow">Линейка Levante Premium</p>
          <h2 className="title title--sm">
            Выберите <em>свою</em> защиту
          </h2>

          <div className="tabs" role="tablist" aria-label="Варианты прокладок">
            {PRODUCTS.map((p, i) => (
              <button
                key={p.id}
                ref={(el) => {
                  tabs.current[i] = el
                }}
                role="tab"
                id={`tab-${p.id}`}
                aria-selected={p.id === variant}
                aria-controls="lineup-panel"
                tabIndex={p.id === variant ? 0 : -1}
                className="tab"
                style={{ '--tab': p.color } as CSSProperties}
                onClick={() => setVariant(p.id)}
                onKeyDown={(e) => onKeyDown(e, i)}
              >
                {p.tab}
              </button>
            ))}
          </div>

          <div className="product" role="tabpanel" id="lineup-panel" aria-labelledby={`tab-${product.id}`}>
            <img
              key={product.id}
              className="product__pack"
              src={product.image.src}
              width={product.image.width}
              height={product.image.height}
              alt={`Упаковка Levante Premium ${product.line}, ${product.lengthMm} мм`}
              loading="lazy"
              decoding="async"
            />
            <div className="product__info">
              <p className="product__line">{product.line}</p>
              <h3 className="product__title">{product.title}</h3>
              <p className="product__text">{product.description}</p>
            </div>
            <dl className="specs">
              <div>
                <dt>Длина</dt>
                <dd>{product.lengthMm} мм</dd>
              </div>
              <div>
                <dt>В упаковке</dt>
                <dd>{product.pieces} шт</dd>
              </div>
              <div>
                <dt>Защита</dt>
                <dd>до {PROTECTION_HOURS} ч</dd>
              </div>
              <div className="specs__wide">
                <dt>Впитываемость</dt>
                <dd>
                  <Drops value={product.drops} />
                </dd>
              </div>
            </dl>
            {product.is3d && <span className="tag tag--gold">3D-форма · крылышки</span>}
          </div>
        </div>
      </div>
    </section>
  )
}
