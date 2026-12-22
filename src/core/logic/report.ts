import type { Repo } from '../repo'
import type { Row, TableName } from '../schema'
import { addDays, addMonths, diffDays, fDur, fFull, fMonth, fShort, monthEnd, monthOf, today, weekOf } from '../dates'
import { fMoney, num, num1, pct } from '../money'
import { avg, groupSum, kneeLabel, kneeRatio, sleepMinutes, smokeDays, streaks, sum, volume } from './life'
import { pnl } from './business'
import { prayerStats } from './prayer'
import { coverage, type Riwaya } from './quran'
import { goalPart, goalValue } from './progress'
export type Period = 'jour' | 'semaine' | 'mois' | 'annee'
/** `v: null` veut dire « aucune donnée », jamais zéro. */
export interface Metric { key: string; label: string; v: number | null; f: (v: number) => string; better: 1 | -1 | 0; prev?: number | null }
export interface Section { title: string; metrics: Metric[] }
export const NONE = 'Pas de donnée'
export const show = (m: Metric, v = m.v) => (v == null ? NONE : m.f(v))
export function bounds(p: Period, day: string): [string, string] { return p === 'jour' ? [day, day] : p === 'semaine' ? [weekOf(day), addDays(weekOf(day), 6)] : p === 'mois' ? [monthOf(day), monthEnd(day)] : [day.slice(0, 4) + '-01-01', day.slice(0, 4) + '-12-31'] }
export const shift = (p: Period, day: string, n: number) => (p === 'jour' ? addDays(day, n) : p === 'semaine' ? addDays(day, 7 * n) : p === 'mois' ? addMonths(day, n) : `${+day.slice(0, 4) + n}-01-01`)
export const titleOf = (p: Period, day: string) => { const [a, b] = bounds(p, day); return p === 'jour' ? fFull(a) : p === 'semaine' ? `Semaine du ${fShort(a)} au ${fFull(b)}` : p === 'mois' ? fMonth(a) : day.slice(0, 4) }

const DATED = ['prayer_records', 'quran_revision', 'adhkar_records', 'fasting_records', 'workout_sessions', 'workout_sets', 'appointments', 'body_measurements', 'rehabilitation_records', 'sleep_records', 'screen_time_records', 'personal_expenses', 'savings_transactions', 'spanish_sessions', 'reading_records', 'skill_sessions', 'tasks', 'victories', 'family_moments', 'running_sessions', 'swimming_sessions', 'cycling_sessions', 'nutrition_records'] as const satisfies readonly TableName[]
type Raw = { [K in (typeof DATED)[number]]: Row<K>[] } & { first: Record<string, string | null>; mem: Row<'quran_memorization'>[]; books: Row<'books'>[]; dates: Row<'appointments'>[]; biz: Row<'businesses'>[]; riwaya: Riwaya; side?: string | null; sales0: Record<string, string | null> }
async function load(repo: Repo, from: string, to: string): Promise<Raw> {
  const o: any = { first: {}, sales0: {} }, first = async (t: TableName, eq?: Record<string, any>) => ((await repo.store.select(t, { order: 'date', limit: 1, ...(eq ? { eq } : { range: { col: 'date', from: '0001-01-01' } }) }))[0]?.date as string | undefined) ?? null
  await Promise.all(DATED.map(async t => { o[t] = await repo.list(t, { range: { col: 'date', from, to } }); o.first[t] = await first(t) }))
  o.mem = await repo.list('quran_memorization'); o.books = await repo.list('books'); o.biz = await repo.list('businesses'); o.side = (await repo.single('profile'))?.knee_side; o.riwaya = (await repo.single('prayer_settings'))?.riwaya ?? 'warsh'
  for (const b of o.biz) o.sales0[b.id] = [await first('sales', { business_id: b.id }), await first('business_expenses', { business_id: b.id })].filter(Boolean).sort()[0] ?? null
  return o
}
const pc = (v: number) => pct(v), n0 = (v: number) => num(v), kg = (v: number) => `${num1(v)} kg`
async function compute(repo: Repo, d: Raw, from: string, end: string): Promise<Section[]> {
  const to = end > today() ? today() : end, dead = from > today()
  const inR = <T extends { date: string | null }>(a: T[]) => a.filter(x => x.date != null && x.date >= from && x.date <= to), used = (t: (typeof DATED)[number]) => !dead && d.first[t] != null && d.first[t]! <= to
  const M = (key: string, label: string, v: number | null, f: Metric['f'] = n0, better: Metric['better'] = 1): Metric => ({ key, label, v: dead || v == null || !isFinite(v) ? null : v, f, better }), cnt = (t: (typeof DATED)[number], v: number) => (used(t) ? v : null), mean = (a: (number | null | undefined)[]) => avg(a.filter((x): x is number => x != null))
  const pr = prayerStats(inR(d.prayer_records), from, to), hz = (day: string) => coverage(d.mem.filter(m => (m.memorized_on ?? m.date) <= day), d.riwaya).hizbTotal, memo = d.mem.some(m => (m.memorized_on ?? m.date) <= to)
  const w = inR(d.body_measurements).filter(x => x.weight != null).sort((a, b) => (a.date < b.date ? -1 : 1)), kine = inR(d.appointments).filter(a => a.kind === 'kine' && (a.status === 'present' || a.status === 'manque')), reh = inR(d.rehabilitation_records), force = reh.filter(r => r.right_strength != null && r.left_strength), ses = inR(d.workout_sessions).filter(s => s.status === 'terminee'), sl = inR(d.sleep_records), sc = inR(d.screen_time_records)
  const endur = [...inR(d.running_sessions), ...inR(d.swimming_sessions), ...inR(d.cycling_sessions)], tasks = inR(d.tasks).filter(t => t.status !== 'abandonnee'), sav = inR(d.savings_transactions)
  const out: Section[] = [
    { title: 'Deen', metrics: [M('prieres', 'Prières accomplies parmi celles notées', pr.recorded ? (pr.performed / pr.recorded) * 100 : null, pc), M('alheure', 'Prières à l’heure', pr.recorded ? (pr.onTime / pr.recorded) * 100 : null, pc), M('fajr', 'Fajr accomplis', cnt('prayer_records', pr.fajr)), M('hizb', 'Hizb mémorisés sur la période', memo ? hz(to) - hz(addDays(from, -1)) : null, num), M('hizbtotal', 'Total de hizb mémorisés', memo ? hz(to) : null, num), M('revisions', 'Révisions du Coran', cnt('quran_revision', inR(d.quran_revision).length)), M('adhkar', 'Jours avec adhkar', cnt('adhkar_records', new Set(inR(d.adhkar_records).filter(x => x.done).map(x => x.date)).size)), M('jeunes', 'Jours de jeûne', cnt('fasting_records', inR(d.fasting_records).filter(x => x.status === 'jeune').length))] },
    { title: 'Corps', metrics: [M('seances', 'Séances de musculation', cnt('workout_sessions', ses.length)), M('volume', 'Volume soulevé', cnt('workout_sessions', volume(inR(d.workout_sets))), kg), M('endurance', 'Endurance (course, vélo, natation, marche)', used('running_sessions') || used('swimming_sessions') || used('cycling_sessions') ? sum(endur, x => x.duration_min) : null, fDur), M('poids', 'Dernier poids', w.at(-1)?.weight ?? null, kg, 0), M('kine', 'Présence au kiné', kine.length ? (kine.filter(k => k.status === 'present').length / kine.length) * 100 : null, pc), M('genou', 'Force ressentie, ' + kneeLabel(d.side), mean(force.map(r => kneeRatio(d.side, r.right_strength!, r.left_strength!))), pc), M('douleur', 'Douleur moyenne au genou', mean(reh.map(r => r.pain)), v => `${num1(v)} sur 10`, -1)] },
    { title: 'Sommeil et écrans', metrics: [M('sommeil', 'Sommeil moyen par nuit', mean(sl.map(sleepMinutes)), fDur), M('matin', 'Routines du matin', cnt('sleep_records', sl.filter(x => x.morning_done).length)), M('ecran', 'Écran par jour', mean(sc.map(x => x.total_min)), fDur, -1)] },
  ]
  for (const b of d.biz) { const ok = !dead && d.sales0[b.id] != null && d.sales0[b.id]! <= to, p = ok ? await pnl(repo, b.id, from, to) : null; out.push({ title: b.name, metrics: [M('ca' + b.id, 'Chiffre d’affaires', p?.revenue ?? null, fMoney), M('ventes' + b.id, 'Ventes', p?.sales ?? null), M('brut' + b.id, 'Bénéfice brut', p?.gross ?? null, fMoney), M('net' + b.id, 'Bénéfice net', p?.net ?? null, fMoney)] }) }
  out.push(
    { title: 'Finances personnelles', metrics: [M('depenses', 'Dépenses', cnt('personal_expenses', sum(inR(d.personal_expenses), x => x.amount)), fMoney, -1), M('epargne', 'Épargne ajoutée', cnt('savings_transactions', sum(sav, x => (x.kind === 'depot' ? x.amount : -x.amount))), fMoney)] },
    { title: 'Apprentissage', metrics: [M('espagnol', 'Espagnol', cnt('spanish_sessions', sum(inR(d.spanish_sessions), x => x.duration_min)), fDur), M('pages', 'Pages lues', cnt('reading_records', sum(inR(d.reading_records), x => x.pages))), M('livres', 'Livres terminés', d.books.length && !dead ? d.books.filter(b => b.status === 'termine' && b.finished_on && b.finished_on >= from && b.finished_on <= to).length : null), M('pratique', 'Pratique de compétences', cnt('skill_sessions', sum(inR(d.skill_sessions), x => x.duration_min)), fDur)] },
    { title: 'Organisation et proches', metrics: [M('taches', 'Tâches faites', cnt('tasks', tasks.filter(t => t.status === 'fait').length)), M('tachespc', 'Part des tâches prévues', tasks.length ? (tasks.filter(t => t.status === 'fait').length / tasks.length) * 100 : null, pc), M('victoires', 'Petites victoires', cnt('victories', inR(d.victories).length)), M('famille', 'Moments en famille', cnt('family_moments', inR(d.family_moments).length))] })
  return out
}
/** Rapport d'une période, comparé à la précédente. Ne lit jamais la section privée. */
export async function buildReport(repo: Repo, p: Period, day: string): Promise<{ from: string; to: string; sections: Section[]; hasPrev: boolean }> {
  const [from, to] = bounds(p, day), [pf, pt0] = bounds(p, shift(p, day, -1)), t = today()
  // Une période en cours est comparée au même nombre de jours de la précédente.
  const pt = to > t && from <= t ? [addDays(pf, diffDays(from, t)), pt0].sort()[0] : pt0
  const [a, b] = await Promise.all([load(repo, from, to), load(repo, pf, pt)]), [sections, prev] = await Promise.all([compute(repo, a, from, to), compute(repo, b, pf, pt)]), m = new Map(prev.flatMap(s => s.metrics).map(x => [x.key, x.v]))
  for (const s of sections) for (const x of s.metrics) x.prev = m.get(x.key) ?? null
  return { from, to, sections, hasPrev: [...m.values()].some(v => v != null) }
}
export interface YearReport { year: string; sections: Section[]; months: { m: string; get: Map<string, number | null> }[]; goals: { title: string; part: number | null; status: Row<'goals'>['status'] }[]; victories: Row<'victories'>[]; cats: [string, number][] }
export async function yearReport(repo: Repo, year: string): Promise<YearReport> {
  const from = year + '-01-01', to = year + '-12-31', d = await load(repo, from, to), months = []
  for (let i = 0; i < 12; i++) { const m = addMonths(from, i); months.push({ m, get: new Map((await compute(repo, d, m, monthEnd(m))).flatMap(s => s.metrics).map(x => [x.key, x.v])) }) }
  const goals = [], ms = await repo.list('milestones', { eq: { scope: 'objectif' } }); for (const g of (await repo.list('goals')).sort((a, b) => a.position - b.position)) { const st = ms.filter(x => x.owner_id === g.id); goals.push({ title: g.title, status: g.status, part: g.status === 'atteint' ? 1 : goalPart(g, await goalValue(repo, g, d.riwaya), { done: st.filter(x => x.done).length, total: st.length }) }) }
  const names = new Map((await repo.list('expense_categories')).map(c => [c.id, c.name]))
  return { year, sections: await compute(repo, d, from, to), months, goals, victories: d.victories.sort((a, b) => (a.date < b.date ? -1 : 1)), cats: [...groupSum(d.personal_expenses, x => names.get(x.category_id) ?? 'Autre', x => x.amount)].sort((a, b) => b[1] - a[1]) }
}
/** Bilan privé : à n'appeler qu'après ouverture par PIN et sur demande explicite. */
export async function privateReport(repo: Repo, year: string): Promise<Section> {
  if (!repo.vault.isPrivateOpen) throw new Error('Ouvre d’abord Mon Parcours avec ton PIN.')
  const from = year + '-01-01', to = [year + '-12-31', today()].sort()[0], r = (await repo.list('recovery_records')).filter(x => x.date >= from && x.date <= to), p = await repo.single('smoking_settings'), s = (await repo.list('smoking_records')).filter(x => x.date >= from && x.date <= to), u = (await repo.list('recovery_urges')).filter(x => x.date >= from && x.date <= to), k = streaks(r), days = [...smokeDays(s)].filter(([x, v]) => x !== today() || v.confirmed), M = (key: string, label: string, v: number | null, f: Metric['f'] = n0): Metric => ({ key, label, v, f, better: 0 })
  const avoided = p && days.length ? sum(days, ([, v]) => Math.max(0, p.baseline_per_day - v.n)) : null
  return { title: 'Mon Parcours', metrics: [M('p1', 'Jours propres', r.length ? k.total : null), M('p2', 'Plus longue série', r.length ? k.longest : null, v => `${v} jour${v > 1 ? 's' : ''}`), M('p3', 'Envies passées', u.length ? u.filter(x => x.outcome === 'passee').length : null), M('p4', 'Jours sans fumer', days.length ? days.filter(([, v]) => !v.n).length : null), M('p5', 'Cigarettes évitées', avoided), M('p6', 'Argent économisé', avoided != null && p?.pack_price ? Math.round((avoided * p.pack_price) / p.pack_size) : null, fMoney)] }
}
