import { Picture } from '../parts/Picture'

const TILES = [
  {
    wide: '/images/pad-channels-wide.webp',
    tall: '/images/pad-channels-tall.webp',
    alt: 'Прокладка Levante с объёмными бортиками',
    caption: 'Объёмные 3D-бортики',
    text: 'Удерживают влагу внутри и повторяют форму тела.',
  },
  {
    wide: '/images/drop-wide.webp',
    tall: '/images/drop-tall.webp',
    alt: 'Капля падает на гелевые гранулы',
    caption: 'Гелевые гранулы',
    text: 'Вбирают влагу и запирают её в ядре.',
  },
  {
    wide: '/images/layers-wide.webp',
    tall: '/images/layers-tall.webp',
    alt: 'Слои прокладки Levante в разобранном виде',
    caption: 'Четыре слоя',
    text: 'Каждый отвечает за свою часть защиты.',
  },
]

export function Gallery() {
  return (
    <section className="panel gallery" data-chapter="gallery" data-bg="cream">
      <div className="panel__head" data-reveal>
        <p className="eyebrow">Нежность в деталях</p>
        <h2 className="title">
          Мягкость, <em>которую видно</em>
        </h2>
      </div>
      <figure className="gallery__hero" data-reveal>
        <Picture
          wide="/images/pad-flowers-wide.webp"
          tall="/images/pad-flowers-tall.webp"
          alt="Прокладка Levante среди цветов над водой"
        />
        <figcaption>
          <strong>Мягкий хлопковый верх</strong>
          <span>Рельефная стёжка — как облако, которое не чувствуешь.</span>
        </figcaption>
      </figure>
      <div className="gallery__grid">
        {TILES.map((t) => (
          <figure key={t.caption} className="tile" data-reveal>
            <Picture wide={t.wide} tall={t.tall} alt={t.alt} />
            <figcaption>
              <strong>{t.caption}</strong>
              <span>{t.text}</span>
            </figcaption>
          </figure>
        ))}
      </div>
    </section>
  )
}
