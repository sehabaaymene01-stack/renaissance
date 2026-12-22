import { beforeEach, describe, expect, it } from 'vitest'
import { device, PASS } from './helpers'
import type { Repo } from '../src/core/repo'
import * as B from '../src/core/logic/business'
import * as D from '../src/core/dates'
import * as L from '../src/core/logic/life'
import * as Q from '../src/core/logic/quran'
import { nextPrayer, prayerStats, prayerTimes } from '../src/core/logic/prayer'
import { review } from '../src/core/logic/srs'
import { fMoney, parseNum, toCents } from '../src/core/money'
describe('dates et fuseau', () => {
  it('le jour suit Alger, pas l’appareil', () => { expect(D.dayOf(new Date('2027-01-01T23:30:00Z'))).toBe('2027-01-02'); expect(D.dayOf(new Date('2027-01-01T22:59:00Z'))).toBe('2027-01-01'); expect(D.timeOf(new Date('2027-06-01T12:05:00Z'))).toBe('13:05') })
  it('semaines, mois et bornes', () => { expect(D.weekOf('2027-01-03', 1)).toBe('2026-12-28'); expect(D.weekOf('2027-01-03', 0)).toBe('2027-01-03'); expect(D.monthEnd('2028-02-10')).toBe('2028-02-29'); expect(D.addMonths('2027-01-31', 1)).toBe('2027-02-01'); expect(D.addDays('2027-12-31', 1)).toBe('2028-01-01'); expect(D.diffDays('2027-01-01', '2027-12-31')).toBe(364); expect(D.isDay('2027-02-29')).toBe(false) })
  it('dates hégiriennes connues (Umm al-Qura)', () => { expect(D.hijri('2024-03-11')).toMatchObject({ day: 1, month: 9, year: 1445 }); expect(D.hijri('2024-03-12', -1)).toMatchObject({ day: 1, month: 9 }); expect(D.hijri('2025-03-01')).toMatchObject({ day: 1, month: 9, year: 1446 }) })
  it('montants', () => { expect(toCents(19.99)).toBe(1999); expect(parseNum('12 500,5')).toBe(12500.5); expect(parseNum('abc')).toBeNaN(); expect(fMoney(1250000).replace(/\s/g, ' ')).toBe('12 500 DA') })
})
describe('prières', () => {
  const s = { lat: 36.7538, lng: 3.0588, method: 'Algerie', fajr_angle: null, isha_angle: null, asr: 'standard', adj_fajr: 0, adj_dhuhr: 0, adj_asr: 0, adj_maghrib: 0, adj_isha: 0 } as const
  it('horaires d’Alger ordonnés et cohérents avec le soleil', () => {
    for (const d of ['2027-01-01', '2027-03-21', '2027-06-21', '2027-09-23', '2027-12-31']) { const t = prayerTimes(d, s), v = [t.fajr, t.sunrise, t.dhuhr, t.asr, t.maghrib, t.isha].map(Number); expect(v).toEqual([...v].sort((a, b) => a - b)); expect(D.dayOf(t.fajr)).toBe(d) }
    // Midi solaire à Alger : 13 h − 12 min 14 s (longitude), plus 7 min 30 s environ d’équation du temps le 21 mars.
    expect(Math.abs(D.toMin(D.timeOf(prayerTimes('2027-03-21', s).dhuhr)) - (12 * 60 + 55))).toBeLessThanOrEqual(2)
  })
  it('correction manuelle, école hanafite et passage au lendemain', () => { const a = prayerTimes('2027-01-01', s), b = prayerTimes('2027-01-01', { ...s, adj_fajr: 3, asr: 'hanafi' }); expect(+b.fajr - +a.fajr).toBe(180000); expect(+b.asr).toBeGreaterThan(+a.asr); const n = nextPrayer(new Date('2027-01-01T22:30:00Z'), '2027-01-01', s); expect(n.key).toBe('fajr'); expect(D.dayOf(n.at)).toBe('2027-01-02') })
  it('distingue retard, manquée et non renseignée', () => { const r = (date: string, prayer: any, status: any) => ({ id: '', created_at: '', updated_at: '', date, prayer, status, note: null }); const x = prayerStats([r('2027-01-01', 'fajr', 'a_lheure'), r('2027-01-01', 'dhuhr', 'en_retard'), r('2027-01-01', 'asr', 'manquee'), r('2027-01-01', 'isha', 'non_faite')], '2027-01-01', '2027-01-07'); expect(x).toMatchObject({ recorded: 3, performed: 2, onTime: 1, late: 1, missed: 1, fajr: 1, days: 7 }) })
})
describe('Coran', () => {
  const p = (surah: number, a: number, b: number, status: any = 'memorise', riwaya = 'warsh') => ({ surah, ayah_from: a, ayah_to: b, riwaya, status })
  it('structure complète, sans trou, dans les deux lectures', () => { for (const [r, n] of [['warsh', 6214], ['hafs', 6236]] as const) { const s = Q.structure(r); expect(s.ayahs).toBe(n); expect([s.hizb.length, s.juz.length, s.quarters.length, s.pages.length, s.surahs.length]).toEqual([60, 30, 240, 604, 114]); for (const l of [s.hizb, s.juz, s.pages]) { expect(l[0].start).toBe(1); expect(l.at(-1)!.end).toBe(n); expect(l.reduce((x, b) => x + b.count, 0)).toBe(n) } expect(new Set(s.hizb.map(h => h.count)).size).toBeGreaterThan(10) } })
  it('repères connus (Hafs)', () => { const s = Q.structure('hafs'); expect(Q.locate('hafs', s.juz[29].start)).toEqual({ surah: 78, ayah: 1 }); expect(Q.locate('hafs', s.juz[1].start)).toEqual({ surah: 2, ayah: 142 }); expect(Q.locate('hafs', s.hizb[1].start)).toEqual({ surah: 2, ayah: 75 }); expect(Q.locate('hafs', s.hizb[59].start)).toEqual({ surah: 87, ayah: 1 }) })
  it('compte un Hizb seulement quand tous ses versets sont mémorisés, sans doubler les recouvrements', () => {
    const s = Q.structure('hafs'), h60 = Array.from({ length: 114 - 87 + 1 }, (_, i) => p(87 + i, 1, s.surahs[86 + i].count, 'memorise', 'hafs')); expect(Q.coverage(h60, 'hafs').hizbDone).toBe(1); expect(Q.coverage([...h60, ...h60], 'hafs').hizbTotal).toBeCloseTo(1)
    expect(Q.coverage([...h60.slice(1), p(87, 1, 18, 'solide', 'hafs')], 'hafs').hizbDone).toBe(0); expect(Q.coverage([p(1, 1, 7, 'en_cours')], 'warsh').ayahs).toBe(0)
    expect(Q.pagesOf(p(1, 1, 7, 'memorise', 'hafs'))).toBeCloseTo(1)
  })
  it('convertit un passage entre Warsh et Hafs', () => { const all = Array.from({ length: 114 }, (_, i) => p(i + 1, 1, Q.structure('warsh').surahs[i].count)); expect(Q.coverage(all, 'warsh').hizbDone).toBe(60); expect(Q.coverage(all, 'hafs').hizbDone).toBeGreaterThanOrEqual(59); expect(Q.checkPassage('warsh', 2, 1, 286)).toContain('285') })
  it('révision espacée', () => { let c: any = { interval_days: null, ease: null, reps: null }; const iv = [4, 4, 4, 4].map(q => (c = review(c, q, '2027-01-01')).interval_days); expect(iv).toEqual([...iv].sort((a, b) => a - b)); expect(iv[3]).toBeGreaterThan(iv[2]); expect(review(c, 1, '2027-01-01')).toMatchObject({ interval_days: 1, reps: 0, due_date: '2027-01-02' }); expect(review(c, 5, '2027-01-01', { mode: 'hebdo' }).interval_days).toBe(7) })
})
describe('Mon Parcours, tabac, sommeil', () => {
  it('une rechute remet la série en cours à zéro mais garde tout le reste', () => { const r = (d: number, status: any) => ({ date: `2027-01-${String(d).padStart(2, '0')}`, status }); expect(L.streaks([r(1, 'propre'), r(2, 'propre'), r(3, 'propre'), r(4, 'pas_propre'), r(5, 'propre'), r(6, 'sans_reponse'), r(8, 'propre')])).toEqual({ current: 2, longest: 3, total: 5, relapses: 1, lastRelapse: '2027-01-04' }) })
  const plan = { baseline_per_day: 15, strategy: 'reduction', start_date: '2027-01-01', quit_date: null, step_cigarettes: 2, step_days: 7, pack_price: 40000, pack_size: 20 } as const
  it('paliers et date d’arrêt', () => { expect(L.smokeTarget(plan, '2027-01-07')).toBe(15); expect(L.smokeTarget(plan, '2027-01-08')).toBe(13); expect(L.smokeTarget(plan, '2027-06-01')).toBe(0); expect(L.smokeTarget({ ...plan, strategy: 'arret', quit_date: '2027-02-01' }, '2027-01-31')).toBe(15); expect(L.smokeTarget({ ...plan, quit_date: '2027-02-01' }, '2027-02-01')).toBe(0) })
  it('économies sur les seuls jours renseignés', () => {
    const e = (date: string, count: number, kind: any, t: number) => ({ date, count, kind, at: kind === 'cigarette' ? `${date}T10:0${t}:00Z` : null, created_at: `${date}T10:0${t}:00Z` })
    const x = L.smokeStats([e('2027-01-01', 1, 'cigarette', 1), e('2027-01-01', 4, 'cigarette', 2), e('2027-01-02', 0, 'bilan', 1), e('2027-01-04', 1, 'cigarette', 1), e('2027-01-02', 1, 'envie', 2)], plan, '2027-01-04')
    expect(x).toMatchObject({ avoided: 25, smoked: 6, freeDays: 1, tracked: 2, saved: 50000, last: '2027-01-04T10:01:00Z' })
  })
  it('sommeil autour de minuit et avancée progressive', () => { expect(L.sleepMinutes({ bedtime: '23:30', wake: '07:00' })).toBe(450); expect(L.sleepMinutes({ bedtime: '03:00', wake: '13:00' })).toBe(600); expect(L.meanTime(['23:00', '01:00'])).toBe('00:00'); const p = { start_date: '2027-01-01', start_wake: '13:00', target_wake: '06:00', sleep_hours: 8, step_min: 30, step_days: 3 }; expect(L.sleepTarget(p, '2027-01-01')).toMatchObject({ wake: '13:00', bed: '05:00' }); expect(L.sleepTarget(p, '2027-01-04').wake).toBe('12:30'); expect(L.sleepTarget(p, '2027-06-01')).toMatchObject({ wake: '06:00', bed: '22:00', done: true }) })
})
describe('Activité', () => {
  let repo: Repo, biz: string, pid: string; const d = '2027-01-10'
  const sell = (o: Partial<B.NewSale> = {}, qty = 2) => B.createSale(repo, { business_id: biz, date: d, channel: 'instagram', lines: [{ product_id: pid, qty, unit_price: 800000, unit_cost: 500000 }], discount: 0, delivery_cost: 0, other_cost: 0, paid: 0, ...o })
  beforeEach(async () => { const x = await device(); await x.vault.create(PASS); repo = x.repo; biz = await repo.save('businesses', { name: 'Atelier', kind: 'principal' }); pid = await repo.save('products', { business_id: biz, name: 'Article', purchase_price: 500000, selling_price: 800000 }); await repo.save('inventory_movements', { business_id: biz, product_id: pid, date: d, kind: 'initial', qty: 5, unit_cost: 500000 }) })
  it('calcule chiffre d’affaires, bénéfice brut et net', async () => {
    await sell({ discount: 100000, delivery_cost: 50000, other_cost: 10000 }); await repo.save('business_expenses', { business_id: biz, date: d, category: 'publicite', amount: 200000 })
    const r = await B.pnl(repo, biz, '2027-01-01', '2027-01-31'); expect(r).toMatchObject({ sales: 1, units: 2, revenue: 1500000, cogs: 1000000, gross: 500000, expenses: 260000, net: 240000 }); expect(await B.stockOf(repo, pid)).toBe(3); expect((await B.inventoryValue(repo, biz)).value).toBe(1500000); expect((await B.pnl(repo, biz, '2027-02-01', '2027-02-28')).revenue).toBe(0)
  })
  it('garde le coût historique quand le prix d’achat change', async () => { await sell(); await B.addPurchase(repo, { business_id: biz, date: d, product_id: pid, qty: 3, unit_cost: 650000, paid: 0 }); expect((await repo.get('products', pid))!.purchase_price).toBe(650000); expect((await B.pnl(repo, biz, d, d)).cogs).toBe(1000000); expect(await B.stockOf(repo, pid)).toBe(6) })
  it('empêche de vendre plus que le stock, sauf commande explicite', async () => { await expect(sell({}, 6)).rejects.toBeInstanceOf(B.StockError); expect(await repo.count('sales')).toBe(0); await Promise.allSettled([sell({}, 3), sell({}, 3)]); expect(await repo.count('sales')).toBe(1); const id = await sell({ allowBackorder: true }, 6); expect((await repo.get('sales', id))!.backorder).toBe(1); expect(await B.stockOf(repo, pid)).toBe(-4) })
  it('paiements partiels, retours et remboursements', async () => {
    const id = await sell({ discount: 100000, paid: 500000 }); expect(await B.saleDetail(repo, id)).toMatchObject({ total: 1500000, remaining: 1000000, status: 'Payée en partie' })
    await expect(B.addPayment(repo, id, 'paiement', 1000001, d)).rejects.toThrow('dépasse'); await B.addPayment(repo, id, 'paiement', 1000000, d); const item = (await B.saleDetail(repo, id))!.items[0].id
    await B.returnItem(repo, id, item, 1, d, true, 750000); expect(await B.saleDetail(repo, id)).toMatchObject({ due: 750000, paid: 750000, status: 'Payée', profit: 250000 }); expect(await B.stockOf(repo, pid)).toBe(4)
    await B.returnItem(repo, id, item, 1, d, false, 750000); expect(await B.stockOf(repo, pid)).toBe(4); const r = await B.pnl(repo, biz, d, d); expect(r).toMatchObject({ revenue: 0, cogs: 500000, net: -500000 }); await expect(B.returnItem(repo, id, item, 1, d, true, 0)).rejects.toThrow('Il reste 0')
    expect((await repo.list('inventory_movements')).reduce((s, m) => s + m.qty, 0)).toBe(4)
  })
  it('annule une vente en rendant le stock et refuse une correction sans motif', async () => { const id = await sell(); await B.cancelSale(repo, id, d); expect(await B.stockOf(repo, pid)).toBe(5); expect((await B.pnl(repo, biz, d, d)).revenue).toBe(0); await expect(B.adjustStock(repo, (await repo.get('products', pid))!, 'correction', -1, d, ' ')).rejects.toThrow('motif') })
})
it('dépenses : totaux exacts par catégorie et par jour', () => { const e = [{ d: 'a', c: 'x', m: 10 }, { d: 'a', c: 'y', m: 20 }, { d: 'b', c: 'x', m: 5 }]; expect(L.sum(e, x => x.m)).toBe(35); expect(L.groupSum(e, x => x.c, x => x.m)).toEqual(new Map([['x', 15], ['y', 20]])) })
