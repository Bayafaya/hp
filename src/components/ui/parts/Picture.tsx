type Props = {
  /** широкая версия (десктоп), 1672×941 */
  wide: string
  /** вертикальная версия (телефон), 724×2172 */
  tall?: string
  alt: string
  className?: string
  /** первая картинка на экране — без lazy */
  eager?: boolean
}

/** Адаптивная картинка: на узких экранах — вертикальный кадр, если он есть */
export function Picture({ wide, tall, alt, className, eager }: Props) {
  return (
    <picture className={className}>
      {tall && <source media="(max-width: 720px)" srcSet={tall} width={724} height={2172} />}
      <img
        src={wide}
        alt={alt}
        width={1672}
        height={941}
        loading={eager ? 'eager' : 'lazy'}
        decoding="async"
      />
    </picture>
  )
}
