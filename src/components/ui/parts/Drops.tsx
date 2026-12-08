import { MAX_DROPS } from '@/config/products'

/** Шкала впитываемости как на упаковке: n закрашенных капель из 7 */
export function Drops({ value }: { value: number }) {
  return (
    <span className="drops" role="img" aria-label={`Впитываемость: ${value} из ${MAX_DROPS} капель`}>
      {Array.from({ length: MAX_DROPS }, (_, i) => (
        <svg key={i} viewBox="0 0 12 16" className={i < value ? 'drops__on' : 'drops__off'} aria-hidden="true">
          <path d="M6 1C6 1 1.5 7 1.5 10.2a4.5 4.5 0 0 0 9 0C10.5 7 6 1 6 1Z" />
        </svg>
      ))}
    </span>
  )
}
