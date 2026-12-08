import { IconCotton, IconGlobe, IconJapan, IconShield } from '../parts/Icons'

const BADGES = [
  {
    icon: IconJapan,
    title: 'Японская технология',
    text: 'Прокладки созданы по японской технологии — с вниманием к каждому слою и каждой строчке.',
    note: '日本のテクノロジー',
  },
  {
    icon: IconCotton,
    title: 'Хлопок',
    text: 'Мягкий хлопковый верхний слой бережно касается кожи и не вызывает раздражений.',
    note: 'Cotton',
  },
  {
    icon: IconShield,
    title: 'Halal',
    text: 'Продукция сертифицирована по стандарту Halal.',
    note: 'Сертификат',
  },
  {
    icon: IconGlobe,
    title: 'ISO 9001:2015',
    text: 'Производство работает по международному стандарту системы менеджмента качества.',
    note: 'Стандарт качества',
  },
]

const FACTS = [
  { value: '4', label: 'слоя защиты' },
  { value: '7', label: 'уровней впитываемости' },
  { value: '155–360', label: 'мм — пять форматов' },
  { value: '10', label: 'часов уверенности' },
]

export function Trust() {
  return (
    <section className="panel trust" data-chapter="trust" data-bg="cream" id="quality">
      <div className="panel__head" data-reveal>
        <p className="eyebrow">Стандарты качества</p>
        <h2 className="title">
          Качество, подтверждённое <em>на каждом этапе</em>
        </h2>
      </div>
      <ul className="badges">
        {BADGES.map(({ icon: Icon, title, text, note }) => (
          <li key={title} className="badge-card" data-reveal>
            <Icon className="badge-card__icon" />
            <span className="badge-card__note">{note}</span>
            <h3>{title}</h3>
            <p>{text}</p>
          </li>
        ))}
      </ul>
      <dl className="facts" data-reveal>
        {FACTS.map((f) => (
          <div key={f.label}>
            <dt>{f.value}</dt>
            <dd>{f.label}</dd>
          </div>
        ))}
      </dl>
    </section>
  )
}
