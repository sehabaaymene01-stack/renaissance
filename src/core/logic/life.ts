import type { Row } from '../schema'
import { addDays, diffDays, range, toHM, toMin } from '../dates'
// ── Mon Parcours
export interface Streaks { current: number; longest: number; total: number; relapses: number; lastRelapse: string | null }
/**
 * Série = jours notés « Propre » depuis le dernier « Pas propre ».
 * Un jour sans réponse ne compte pas mais ne casse rien : l'application ne devine jamais.
 */
export function streaks(rows: Pick<Row<'recovery_records'>, 'date' | 'status'>[]): Streaks {
  const s = { current: 0, longest: 0, total: 0, relapses: 0, lastRelapse: null as string | null }
  for (const r of [...rows].sort((a, b) => (a.date < b.date ? -1 : 1))) {
    if (r.status === 'propre') { s.current++; s.total++; s.longest = Math.max(s.longest, s.current) }
    else if (r.status === 'pas_propre') { s.current = 0; s.relapses++; s.lastRelapse = r.date }
  }
  return s
}
export const STEPS = [1, 3, 7, 14, 21, 30, 45, 60, 90, 120, 180, 270, 365]
export const nextStep = (n: number) => STEPS.find(x => x > n) ?? n + 100

type Smoke = Pick<Row<'smoking_records'>, 'date' | 'at' | 'count' | 'kind' | 'created_at'>
type Plan = Pick<Row<'smoking_settings'>, 'baseline_per_day' | 'strategy' | 'start_date' | 'quit_date' | 'step_cigarettes' | 'step_days' | 'pack_price' | 'pack_size'>
export function smokeTarget(p: Plan, day: string): number {
  if (p.quit_date && day >= p.quit_date) return 0
  if (p.strategy === 'arret') return p.baseline_per_day
  return Math.max(0, p.baseline_per_day - Math.max(0, Math.floor(diffDays(p.start_date, day) / p.step_days)) * p.step_cigarettes)
}
/** Total par jour. Un « total confirmé » remplace ce qui précède ; les cigarettes ajoutées ensuite s'additionnent. */
export function smokeDays(rows: Smoke[]) {
  const m = new Map<string, { n: number; confirmed: boolean }>()
  for (const r of [...rows].sort((a, b) => (a.created_at < b.created_at ? -1 : 1))) { if (r.kind === 'envie') continue; const d = m.get(r.date) ?? { n: 0, confirmed: false }; if (r.kind === 'bilan') { d.n = r.count; d.confirmed = true } else d.n += r.count; m.set(r.date, d) }
  return m
}
/** Seuls les jours réellement renseignés comptent ; la journée en cours n'est comptée qu'une fois confirmée. */
export function smokeStats(rows: Smoke[], p: Plan, now: string) {
  const days = smokeDays(rows); let avoided = 0, smoked = 0, free = 0, tracked = 0
  for (const [d, v] of days) { if (d < p.start_date || d > now) continue; smoked += v.n; if (d === now && !v.confirmed) continue; tracked++; avoided += Math.max(0, p.baseline_per_day - v.n); if (!v.n) free++ }
  const last = rows.filter(r => r.kind === 'cigarette' && r.at).map(r => r.at!).sort().at(-1) ?? null
  return { days, avoided, smoked, freeDays: free, tracked, saved: p.pack_price ? Math.round((avoided * p.pack_price) / p.pack_size) : null, last }
}
// ── Sommeil
export const sleepMinutes = (r: Pick<Row<'sleep_records'>, 'bedtime' | 'wake'>) => (toMin(r.wake) - toMin(r.bedtime) + 1440) % 1440
/** Moyenne d'horaires autour de minuit (01:00 et 23:00 donnent 00:00, pas midi). */
export function meanTime(times: string[]): string | null { if (!times.length) return null; let x = 0, y = 0; for (const t of times) { const a = (toMin(t) / 1440) * 2 * Math.PI; x += Math.cos(a); y += Math.sin(a) } return toHM(Math.round(((Math.atan2(y, x) / (2 * Math.PI)) * 1440 + 1440) % 1440)) }
type SP = Pick<Row<'sleep_plan'>, 'start_date' | 'start_wake' | 'target_wake' | 'sleep_hours' | 'step_min' | 'step_days'>
/** Avance le réveil par petits paliers. Le changement prend toujours le chemin « plus tôt » (ou « plus tard ») le plus court. */
export function sleepTarget(p: SP, day: string) {
  let gap = (toMin(p.start_wake) - toMin(p.target_wake) + 1440) % 1440; const dir = gap > 720 ? 1 : -1; if (gap > 720) gap = 1440 - gap
  const steps = Math.max(0, Math.floor(diffDays(p.start_date, day) / p.step_days)), moved = Math.min(gap, steps * p.step_min), wake = toMin(p.start_wake) + dir * moved
  const total = Math.ceil(gap / p.step_min) * p.step_days
  return { wake: toHM(wake), bed: toHM(wake - Math.round(p.sleep_hours * 60)), done: moved >= gap, end: addDays(p.start_date, total), progress: gap ? moved / gap : 1 }
}
// ── Finances
export const sum = <T,>(a: T[], f: (x: T) => number | null | undefined) => a.reduce((s, x) => s + (f(x) ?? 0), 0)
export function groupSum<T>(a: T[], k: (x: T) => string, v: (x: T) => number) { const m = new Map<string, number>(); for (const x of a) m.set(k(x), (m.get(k(x)) ?? 0) + v(x)); return m }
export const avg = (a: number[]) => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : null)
/** Dates suggérées pour le jeûne volontaire : lundis, jeudis et jours blancs. */
export const fillDays = <T,>(from: string, to: string, m: Map<string, T>, z: T) => range(from, to).map(d => ({ x: d, y: m.get(d) ?? z }))
// ── Musculation
export const volume = (sets: { reps: number | null; weight: number | null; done: number }[]) => sum(sets.filter(s => s.done), s => (s.reps ?? 0) * (s.weight ?? 0))
/** Répétition maximale estimée (Epley), fiable surtout jusqu'à 10 répétitions. */
export const e1rm = (w: number, reps: number) => (reps <= 1 ? w : w * (1 + reps / 30))
export const pace = (min: number, km: number) => { if (!km) return null; const s = Math.round((min / km) * 60); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')} /km` }
export const limb = (right: number, left: number) => (left > 0 ? (right / left) * 100 : null)
/** Côté suivi comparé à l'autre. Sans choix, la jambe droite est comparée à la gauche. */
export const kneeRatio = (side: string | null | undefined, right: number, left: number) => (side === 'gauche' ? limb(left, right) : limb(right, left))
export const kneeLabel = (side: string | null | undefined) => (side === 'gauche' ? 'gauche par rapport à droite' : 'droite par rapport à gauche')

/** Prochaine occurrence d'une date annuelle ; le 29 février se fête le 28 les années communes. */
export const nextOn = (d: string, yearly: number, t: string) => { if (!yearly) return d; const on = (y: number) => { const s = y + d.slice(4); return s.endsWith('-02-29') && new Date(Date.UTC(y, 1, 29)).getUTCMonth() !== 1 ? `${y}-02-28` : s }, y = +t.slice(0, 4); return on(y) >= t ? on(y) : on(y + 1) }
