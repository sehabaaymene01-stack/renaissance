import type { Repo } from '../repo'
import type { Row } from '../schema'
import { addDays, today, weekday } from '../dates'
import { stableId } from '../crypto'
import { coverage, type Riwaya } from './quran'
import { prayerStats } from './prayer'
import { sum } from './life'
/** Valeur actuelle d'un objectif, lue dans les vraies données. `null` = pas encore de donnée. */
export async function goalValue(repo: Repo, g: Row<'goals'>, riwaya: Riwaya): Promise<number | null> {
  const t = today(), from = g.start_date ?? '0000-01-01'
  switch (g.auto) {
    case 'hizb': { const m = await repo.list('quran_memorization'); return m.length ? Math.round(coverage(m, riwaya).hizbTotal * 100) / 100 : null }
    case 'poids': { const r = (await repo.list('body_measurements', { order: 'date', desc: true, limit: 30 })).find(x => x.weight != null); return r?.weight ?? null }
    case 'prieres': case 'fajr': { const a = addDays(t, -29), s = prayerStats(await repo.list('prayer_records', { range: { col: 'date', from: a, to: t } }), a, t); return g.auto === 'fajr' ? (s.fajrRecorded ? (s.fajr / s.fajrRecorded) * 100 : null) : s.recorded ? (s.performed / s.recorded) * 100 : null }
    case 'espagnol': { const r = await repo.list('spanish_sessions', { range: { col: 'date', from } }); return r.length ? sum(r, x => x.duration_min) / 60 : null }
    case 'livres': { const r = await repo.list('books'); return r.length ? r.filter(b => b.status === 'termine' && (!b.finished_on || b.finished_on >= from)).length : null }
    case 'ventes': { const b = (await repo.list('businesses', { eq: { kind: 'principal' } }))[0]; if (!b) return null; const r = await repo.list('sales', { eq: { business_id: b.id, status: 'validee' }, range: { col: 'date', from } }); return r.length }
    case 'dossier': { const r = await repo.list('military_checklist_items'); return r.length ? (r.filter(x => x.collected).length / r.length) * 100 : null }
    default: return g.current_value
  }
}
export function goalPart(g: Pick<Row<'goals'>, 'kind' | 'start_value' | 'target_value' | 'self_progress'>, v: number | null, steps?: { done: number; total: number }): number | null {
  if (g.kind === 'qualitatif') return g.self_progress != null ? g.self_progress / 100 : steps?.total ? steps.done / steps.total : null
  if (v == null || g.target_value == null) return null
  const a = g.start_value ?? 0; if (a === g.target_value) return v >= a ? 1 : 0
  return Math.min(1, Math.max(0, (v - a) / (g.target_value - a)))
}
/** Crée les tâches répétées d'un jour. L'identifiant est stable : pas de doublon entre appareils, et une tâche supprimée ne revient pas. */
export async function ensureDay(repo: Repo, day: string) {
  if (day < today() || !repo.vault.idKey) return
  const w = String(weekday(day)), b = repo.batch()
  for (const t of await repo.list('task_templates')) {
    if (!t.active || (t.weekdays?.length && !t.weekdays.includes(w))) continue
    const id = await stableId(repo.vault.idKey, `rep|${t.id}|${day}`); if (await repo.store.get('tasks', id)) continue
    await b.save('tasks', { title: t.title, date: day, category: t.category, start_time: t.start_time, duration_min: t.duration_min, goal_id: t.goal_id, template_id: t.id }, id)
  }
  await b.commit()
}
