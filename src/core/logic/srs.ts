import { addDays } from '../dates'
export interface Card { interval_days: number | null; ease: number | null; reps: number | null }
/** Répétition espacée (dérivée de SM-2). Qualité : 1 oublié, 3 hésitant, 4 bien, 5 parfait. */
export function review(c: Card, q: number, day: string, opts: { mode?: string; difficulty?: string | null } = {}) {
  let ease = c.ease ?? 2.3, reps = c.reps ?? 0, iv = c.interval_days ?? 0
  if (q < 3) { reps = 0; iv = 1; ease = Math.max(1.3, ease - 0.2) } else {
    ease = Math.min(3, Math.max(1.3, ease + (0.1 - (5 - q) * (0.08 + (5 - q) * 0.02))))
    iv = reps === 0 ? 1 : reps === 1 ? 3 : Math.max(iv + 1, Math.round(iv * ease)); if (q === 3) iv = Math.max(1, Math.round(iv * 0.7)); reps++
  }
  if (Number(opts.difficulty) >= 4) iv = Math.max(1, Math.round(iv * 0.7))
  if (opts.mode === 'quotidienne') iv = 1; else if (opts.mode === 'hebdo') iv = q < 3 ? 1 : 7; else if (opts.mode === 'mensuelle') iv = q < 3 ? 1 : 30
  iv = Math.min(iv, 180)
  return { interval_days: iv, ease: Math.round(ease * 100) / 100, reps, due_date: addDays(day, iv) }
}
/** Ordre de la file : le plus en retard, puis le plus difficile, puis le plus récent. */
export const priority = (x: { due_date: string | null; difficulty?: string | null; status?: string; date: string }, day: string) => (Date.parse(day) - Date.parse(x.due_date ?? day)) / 864e5 + Number(x.difficulty ?? 3) * 1.5 + (x.status === 'a_revoir' ? 5 : 0) + Math.max(0, 5 - (Date.parse(day) - Date.parse(x.date)) / 864e5 / 3)
