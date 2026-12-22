import { describe, expect, it } from 'vitest'
import { writeFileSync, mkdirSync } from 'node:fs'
import { device, PASS, PIN } from './helpers'
import { bounds, buildReport, NONE, privateReport, show, yearReport } from '../src/core/logic/report'
import { Pdf } from '../src/core/pdf'
import { addDays, today } from '../src/core/dates'
import { nextOn } from '../src/core/logic/life'
const flat = (r: { sections: { metrics: any[] }[] }) => new Map(r.sections.flatMap(s => s.metrics).map(m => [m.key, m]))
describe('bilans', () => {
  it('distingue une donnée absente d’un vrai zéro', async () => {
    const { repo, vault } = await device(); await vault.create(PASS); const t = today()
    let m = flat(await buildReport(repo, 'jour', t)); for (const x of m.values()) expect(show(x)).toBe(NONE)
    await repo.save('spanish_sessions', { date: addDays(t, -1), duration_min: 40, activity: 'oral' }); m = flat(await buildReport(repo, 'jour', t)); expect(m.get('espagnol').v).toBe(0); expect(m.get('espagnol').prev).toBe(40); expect(m.get('sommeil').v).toBeNull()
  })
  it('compare avec la période précédente et n’écrit jamais la section privée', async () => {
    const { repo, vault } = await device(); await vault.create(PASS); await vault.createPin(PIN); const t = today(), biz = await repo.save('businesses', { name: 'K', kind: 'principal' })
    await repo.save('recovery_records', { date: t, status: 'propre' }); await repo.save('personal_expenses', { date: t, amount: 150000, category_id: await repo.save('expense_categories', { name: 'Sport' }) }); await repo.save('sales', { business_id: biz, date: t, channel: 'site' })
    for (const [d, s] of [[0, 'a_lheure'], [1, 'manquee']] as const) await repo.save('prayer_records', { date: addDays(t, -d), prayer: 'fajr', status: s })
    const r = await buildReport(repo, 'annee', t), m = flat(r); expect(m.get('depenses').v).toBe(150000); expect(m.get('ventes' + biz).v).toBe(1); expect(r.from).toBe(t.slice(0, 4) + '-01-01'); expect(JSON.stringify(r).toLowerCase()).not.toMatch(/parcours|propre|cigarette/)
    const y = await yearReport(repo, t.slice(0, 4)); expect(y.months).toHaveLength(12); expect(y.cats).toEqual([['Sport', 150000]]); expect(JSON.stringify([...y.months.map(x => [...x.get.keys()])])).not.toContain('p1')
    const p = await privateReport(repo, t.slice(0, 4)); expect(p.metrics[0].v).toBe(1); expect(p.metrics[4].v).toBeNull(); vault.lockPrivate(); await expect(privateReport(repo, t.slice(0, 4))).rejects.toThrow('PIN')
  })
  it('calcule les bornes', () => { expect(bounds('semaine', '2027-01-01')).toEqual(['2026-12-28', '2027-01-03']); expect(bounds('mois', '2028-02-10')).toEqual(['2028-02-01', '2028-02-29']) })
  it('dates annuelles, y compris le 29 février', () => { expect(nextOn('2000-02-29', 1, '2027-01-01')).toBe('2027-02-28'); expect(nextOn('2000-02-29', 1, '2028-01-01')).toBe('2028-02-29'); expect(nextOn('1999-01-05', 1, '2027-01-06')).toBe('2028-01-05'); expect(nextOn('2020-01-01', 0, '2027-01-01')).toBe('2020-01-01') })
})
describe('PDF', () => {
  it('produit un fichier dont chaque objet est à la place annoncée', () => {
    const d = new Pdf('Bilan d’été', 'Créé le 1 janvier 2027'); d.cover('MON ANNÉE DE RENAISSANCE — 2027', 'Bilan'); for (let i = 0; i < 6; i++) { d.h2('Équilibre ' + i); d.table(['Mesure', 'Année'], Array.from({ length: 14 }, (_, k) => ['Ligne (' + k + ') \\ œuvre', '1\u202f500 DA'])) } d.bars('Ventes', [{ x: 'janv', y: 3 }, { x: 'févr', y: null }, { x: 'mars', y: 0 }], String); d.p('mot '.repeat(400)); expect(d.lossy).toBe(false); d.p('قرآن'); expect(d.lossy).toBe(true)
    const b = d.build(), s = Buffer.from(b).toString('latin1'), x = +s.match(/startxref\n(\d+)/)![1]; expect(s.slice(x, x + 4)).toBe('xref')
    const at = [...s.slice(x).matchAll(/^(\d{10}) 00000 n/gm)].map(m => +m[1]); at.forEach((a, i) => expect(s.slice(a).startsWith(`${i + 1} 0 obj`)).toBe(true)); for (const m of s.matchAll(/\/Length (\d+) >>\nstream\n/g)) expect(s.slice(m.index! + m[0].length + +m[1]).startsWith('endstream')).toBe(true)
    mkdirSync('test-results', { recursive: true }); writeFileSync('test-results/exemple.pdf', b)
  })
})
