import { INITIAL_POSE, TIMELINE, type Pose } from '@/config/timeline'
import { lerp, smoothstep } from '@/utils/math'
import { chapterEnd, chapterStart, type ChapterMap } from '@/utils/scroll'

export const POSE_KEYS = Object.keys(INITIAL_POSE) as (keyof Pose)[]

function copyPose(out: Pose, from: Pose) {
  for (const k of POSE_KEYS) out[k] = from[k]
}

/**
 * Поза прокладки для текущего скролла: ищем пару соседних ключей таймлайна
 * и интерполируем. Внутри главы — линейно (прогресс «привязан» к пальцу),
 * между главами — со сглаживанием, чтобы переходы мягко стартовали и останавливались.
 * Пишет в out, без аллокаций (вызывается каждый кадр).
 */
export function samplePose(out: Pose, scrollY: number, vh: number, chapters: ChapterMap) {
  let prev: (typeof TIMELINE)[number] | null = null
  let prevPx = 0

  for (const key of TIMELINE) {
    const range = chapters[key.chapter]
    if (!range) continue
    const start = chapterStart(range)
    const px = start + key.at * (chapterEnd(range, vh) - start)

    if (scrollY <= px) {
      if (!prev) {
        copyPose(out, key.pose)
        return out
      }
      let t = px > prevPx ? (scrollY - prevPx) / (px - prevPx) : 1
      if (prev.chapter !== key.chapter) t = smoothstep(0, 1, t)
      for (const k of POSE_KEYS) out[k] = lerp(prev.pose[k], key.pose[k], t)
      return out
    }
    prev = key
    prevPx = px
  }

  copyPose(out, prev ? prev.pose : INITIAL_POSE)
  return out
}
