/** Простые линейные иконки (не логотипы сертификатов) */

type IconProps = { className?: string }

export function IconJapan({ className }: IconProps) {
  return (
    <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
      <circle cx="24" cy="24" r="21" fill="none" stroke="currentColor" strokeWidth="1.5" />
      <circle cx="24" cy="24" r="9" fill="#c8102e" />
    </svg>
  )
}

export function IconCotton({ className }: IconProps) {
  return (
    <svg viewBox="0 0 48 48" className={className} aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.5">
      <circle cx="24" cy="24" r="21" />
      <path d="M24 16c-3.6 0-6 2.6-6 5.4-2.6.2-4.4 2.2-4.4 4.6 0 2.7 2.2 4.8 5 4.8h10.8c2.8 0 5-2.1 5-4.8 0-2.4-1.8-4.4-4.4-4.6 0-2.8-2.4-5.4-6-5.4Z" />
      <path d="M24 30.8V36M20 33.5l4 2.5 4-2.5" />
    </svg>
  )
}

export function IconShield({ className }: IconProps) {
  return (
    <svg viewBox="0 0 48 48" className={className} aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.5">
      <path d="M24 5 9 10.5v11.2C9 31.6 15.4 39.6 24 43c8.6-3.4 15-11.4 15-21.3V10.5L24 5Z" />
      <path d="m17 24.5 5 5 9-10" />
    </svg>
  )
}

export function IconGlobe({ className }: IconProps) {
  return (
    <svg viewBox="0 0 48 48" className={className} aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.5">
      <circle cx="24" cy="24" r="21" />
      <ellipse cx="24" cy="24" rx="9" ry="21" />
      <path d="M3 24h42M6.5 13h35M6.5 35h35" />
    </svg>
  )
}

export function IconArrow({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8">
      <path d="M5 12h14M13 6l6 6-6 6" />
    </svg>
  )
}
