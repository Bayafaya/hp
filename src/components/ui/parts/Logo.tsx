/**
 * Текстовый логотип. TODO: заменить на SVG-логотип бренда, когда он будет (см. SPEC.md → открытые вопросы).
 */
export function Logo({ className = '' }: { className?: string }) {
  return <span className={`logo ${className}`}>Levante</span>
}
