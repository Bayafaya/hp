import { Picture } from '../parts/Picture'
import { Logo } from '../parts/Logo'
import { IconArrow } from '../parts/Icons'

const YEAR = new Date().getFullYear()

export function Finale() {
  return (
    <section className="panel finale" data-chapter="finale" data-bg="cream">
      <div className="finale__head" data-reveal>
        <p className="eyebrow">Levante Premium</p>
        <h2 className="display display--sm">
          Забота, которой <em>можно доверять</em>
        </h2>
        <a className="btn btn--primary" href="#lineup">
          Выбрать свою
          <IconArrow className="btn__icon" />
        </a>
      </div>
      <figure className="finale__image" data-reveal>
        <Picture
          wide="/images/lineup-flowers-wide.webp"
          tall="/images/lineup-flowers-tall.webp"
          alt="Вся линейка Levante Premium среди вязаных цветов"
        />
      </figure>

      <footer className="footer">
        <div className="footer__brand">
          <Logo className="logo--light" />
          <p>Premium hygienic pads for ladies</p>
        </div>
        <nav className="footer__nav" aria-label="Разделы">
          <a href="#layers">Слои</a>
          <a href="#quality">Качество</a>
          <a href="#lineup">Линейка</a>
          <a href="#top">Наверх</a>
        </nav>
        <p className="footer__small">
          © {YEAR} Levante. Изображения продукции носят иллюстративный характер.
        </p>
      </footer>
    </section>
  )
}
