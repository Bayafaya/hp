import { IconArrow } from '../parts/Icons'

export function Hero() {
  return (
    <section className="chapter hero" data-chapter="hero" data-bg="blush" id="top">
      <div className="hero__copy">
        <p className="eyebrow" data-reveal>
          Levante Premium · Японская технология
        </p>
        <h1 className="display" data-reveal>
          Качество, которое <em>чувствуешь</em> кожей
        </h1>
        <p className="lead" data-reveal>
          Гигиенические прокладки с мягким хлопковым верхним слоем, мгновенным впитыванием и защитой до&nbsp;10&nbsp;часов.
        </p>
        <div className="actions" data-reveal>
          <a className="btn btn--primary" href="#layers">
            Как это устроено
            <IconArrow className="btn__icon" />
          </a>
          <a className="btn btn--ghost" href="#lineup">
            Подобрать свою
          </a>
        </div>
      </div>
      <ul className="hero__badges" aria-label="Сертификаты и особенности">
        <li>ISO 9001:2015</li>
        <li>Halal</li>
        <li>Хлопок · Cotton</li>
        <li>3D-форма</li>
      </ul>
      <div className="scroll-cue" aria-hidden="true">
        <span>Листайте</span>
        <i />
      </div>
    </section>
  )
}
