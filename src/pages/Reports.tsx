import { useState } from 'react'
import { FileDown } from 'lucide-react'
import { go, repo, useData, useRoute, useSettings, useToday, useVault } from '../ui/app'
import { act, Bar, Btn, Card, Check, Empty, Loading, Page, Text, ui } from '../ui/kit'
import { Chart, HBars } from '../ui/charts'
import { bounds, buildReport, NONE, privateReport, shift, show, titleOf, yearReport, type Metric, type Period, type Section, type YearReport } from '../core/logic/report'
import { Pdf } from '../core/pdf'
import { fFull, fMonth, fShort, today } from '../core/dates'
import { fMoney, pct } from '../core/money'
const MOIS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.']
import { optLabel, tables, type Row } from '../core/schema'
import { saveFile } from '../platform'
import { PinGate } from './Private'
const TABS: [string, string][] = [['jour', 'Jour'], ['semaine', 'Semaine'], ['mois', 'Mois'], ['annee', 'Année']]
const TITLES: Record<Period, string> = { jour: 'Bilan du jour', semaine: 'Bilan de la semaine', mois: 'Bilan du mois', annee: 'MON ANNÉE DE RENAISSANCE' }
export default function Reports() { const [, tab = 'semaine'] = useRoute(); return <Page title="Bilans" base="bilans" tab={tab} tabs={TABS}>{tab === 'annee' ? <Year /> : <Short key={tab} p={(['jour', 'semaine', 'mois'].includes(tab) ? tab : 'semaine') as Period} />}</Page> }
const stamp = () => `Créé le ${fFull(today())}`
async function save(pdf: Pdf, name: string) { const m = await saveFile(name, pdf.build(), 'application/pdf'); ui.toast(pdf.lossy ? `${m} Certains caractères (arabe, émojis) y sont remplacés par « ? ».` : m) }
const delta = (m: Metric) => { if (m.v == null || m.prev == null) return ''; const d = m.v - m.prev; return Math.abs(d) < 0.005 ? 'stable' : `${d > 0 ? '+' : '−'}${m.f(Math.abs(d))}` }
const Lines = ({ s, prev }: { s: Section; prev?: boolean }) => <Card title={s.title}><dl className="def">{s.metrics.map(m => { const d = prev ? delta(m) : '', good = m.better && d && d !== 'stable' ? Math.sign(m.v! - m.prev!) === m.better : null; return <div key={m.key}><dt>{m.label}</dt><dd className={m.v == null ? 'muted' : ''}>{show(m)}{d && <> <small className={good ? 'ok-text' : ''}>({d})</small></>}</dd></div> })}</dl></Card>
function Short({ p }: { p: Period }) {
  const t = useToday(), [day, setDay] = useState(t), [from, to] = bounds(p, day), r = useData(['settings'], () => buildReport(repo, p, day), [p, day, t]), next = shift(p, day, 1)
  const pdf = () => act(async () => { const d = new Pdf(`${TITLES[p]}, ${titleOf(p, day)}`, stamp()); d.cover(TITLES[p], titleOf(p, day)); if (to > t) d.p(`Période en cours, comparée aux mêmes jours de la période précédente.`, { mute: true }); for (const s of r!.sections) { d.h2(s.title); d.table(['Mesure', 'Cette période', 'Avant'], s.metrics.map(m => [m.label, show(m), show(m, m.prev ?? null)])) } d.p(`« ${NONE} » signifie que rien n’a été noté. Ce n’est pas un zéro.`, { mute: true }); await save(d, `renaissance-bilan-${p}-${from}.pdf`) })
  return <div className="stack"><div className="row"><Btn onClick={() => setDay(shift(p, day, -1))}>Précédent</Btn><b style={{ minWidth: 150, textAlign: 'center' }}>{titleOf(p, day)}</b><Btn disabled={bounds(p, next)[0] > t} onClick={() => setDay(next)}>Suivant</Btn><span className="grow" /><Btn kind="main" disabled={!r} onClick={() => void pdf()}><FileDown size={16} />Exporter en PDF</Btn></div>{!r ? <Loading /> : <><p className="note" style={{ margin: 0 }}>{to > t && from <= t ? 'Période en cours, comparée aux mêmes jours de la période précédente. ' : ''}« {NONE} » signifie que rien n’a été noté. Ce n’est pas un zéro.</p><div className="grid">{r.sections.map(s => <Lines key={s.title} s={s} prev={r.hasPrev} />)}</div></>}</div>
}
const JOURNAL = ['well', 'done', 'neglected', 'learned', 'grateful', 'family', 'improve', 'free'] as const
const CHARTS = ['prieres', 'hizb', 'seances', 'poids', 'depenses', 'espagnol', 'pages', 'sommeil']
function Year() {
  const t = useToday(), st = useSettings(), v = useVault(), [y, setY] = useState<string | null>(null), year = y ?? (st ? (String(st.target_year) > t.slice(0, 4) ? t.slice(0, 4) : String(st.target_year)) : null), r = useData(['settings'], async () => (year ? yearReport(repo, year) : null), [year, t]), [pick, setPick] = useState<string[]>([]), [withPriv, setPriv] = useState(false)
  const j = useData(['journal_entries'], async () => (year ? repo.list('journal_entries', { range: { col: 'date', from: year + '-01-01', to: year + '-12-31' }, order: 'date' }) : []), [year]), priv = useData(['recovery_records'], async () => (withPriv && v.isPrivateOpen && year ? privateReport(repo, year) : null), [withPriv, v.isPrivateOpen, year])
  if (!year || !r || !j) return <Loading />
  const byKey = new Map(r.sections.flatMap(s => s.metrics).map(m => [m.key, m])), money = r.sections.flatMap(s => s.metrics.filter(m => m.key.startsWith('ca') && m.v != null).map(m => ({ m, name: s.title }))), charts = [...CHARTS.map(k => ({ m: byKey.get(k)!, name: byKey.get(k)!.label })), ...money.map(x => ({ m: x.m, name: `Chiffre d’affaires, ${x.name}` }))].filter(c => r.months.some(x => x.get.get(c.m.key) != null))
  const chosen = j.filter(x => pick.includes(x.id))
  return <div className="stack"><Card tone="deep"><h2 style={{ fontSize: '1.9rem' }}>MON ANNÉE DE RENAISSANCE — {year}</h2><p className="muted">{year === t.slice(0, 4) ? 'Année en cours. Ce bilan se complète chaque jour.' : 'Ce que tu as construit, avec tes vraies données.'}</p><div className="row" style={{ marginTop: '1rem' }}><Btn onClick={() => { setY(String(+year - 1)); setPick([]) }}>{+year - 1}</Btn><Btn disabled={+year >= +t.slice(0, 4)} onClick={() => { setY(String(+year + 1)); setPick([]) }}>{+year + 1}</Btn><span className="grow" /><Btn kind="gold" onClick={() => void act(() => yearPdf(r, chosen, withPriv ? priv ?? null : null, charts))}><FileDown size={16} />Exporter en PDF</Btn></div></Card>
    <div className="grid">{r.sections.map(s => <Lines key={s.title} s={s} />)}{withPriv && priv && <Lines s={priv} />}</div>
    {charts.length > 0 && <div className="grid">{charts.map(c => <Card key={c.m.key}><Chart title={c.name} kind={c.m.key === 'poids' ? 'line' : 'bar'} format={c.m.f} series={[{ name: c.name, points: r.months.map(m => ({ x: m.m, y: m.get.get(c.m.key) ?? null })) }]} /></Card>)}</div>}
    <div className="grid"><Card title="Objectifs">{r.goals.length ? r.goals.map((g, i) => <div key={i} style={{ marginBottom: '.8rem' }}><div className="row"><span className="grow">{g.title}</span><small>{g.status === 'actif' ? (g.part == null ? NONE : pct(g.part * 100)) : optLabel('goals', 'status', g.status)}</small></div>{g.part != null && <Bar label={g.title} value={g.part} />}</div>) : <p className="muted">Aucun objectif.</p>}</Card><Card title="Petites victoires">{r.victories.length ? <ul className="list">{r.victories.slice(-15).map(x => <li key={x.id}><span className="grow">{x.title}</span><small>{fShort(x.date)}</small></li>)}</ul> : <p className="muted">Aucune victoire notée cette année.</p>}</Card>{r.cats.length > 0 && <Card><HBars title="Dépenses par catégorie" format={fMoney} rows={r.cats} /></Card>}</div>
    <Card title="Contenu personnel à inclure"><p className="muted">Rien de tout ceci n’entre dans le bilan sans ton choix.</p><h3 style={{ marginTop: '1rem' }}>Mon Parcours</h3>{withPriv && !v.isPrivateOpen ? <PinGate inner title="Ouvrir Mon Parcours" /> : <Check on={withPriv} onChange={setPriv} label="Inclure un résumé chiffré de Mon Parcours" note="Demande ton PIN. Les notes et déclencheurs ne sont jamais inclus." />}<h3 style={{ marginTop: '1rem' }}>Pages du journal</h3>{j.length ? <div className="scroll">{j.map(x => <Check key={x.id} on={pick.includes(x.id)} onChange={on => setPick(on ? [...pick, x.id] : pick.filter(i => i !== x.id))} label={fFull(x.date)} note={JOURNAL.map(k => x[k]).filter(Boolean).join(' ').slice(0, 110)} />)}</div> : <Empty title="Aucune page cette année" action={<Btn onClick={() => go('planning/journal')}>Ouvrir le journal</Btn>} />}{chosen.length > 0 && <details style={{ marginTop: '1rem' }}><summary>Aperçu des pages choisies</summary>{chosen.map(x => <div key={x.id} style={{ marginTop: '1rem' }}><b>{fFull(x.date)}</b>{JOURNAL.map(k => <Text key={k}>{x[k]}</Text>)}</div>)}</details>}</Card></div>
}
async function yearPdf(r: YearReport, journal: Row<'journal_entries'>[], priv: Section | null, charts: { m: Metric; name: string }[]) {
  const d = new Pdf(`Mon année de Renaissance ${r.year}`, stamp()); d.cover(`MON ANNÉE DE RENAISSANCE — ${r.year}`, r.year === today().slice(0, 4) ? 'Bilan provisoire de l’année en cours' : 'Bilan de l’année')
  for (const s of r.sections) { d.h2(s.title); d.table(['Mesure', 'Année'], s.metrics.map(m => [m.label, show(m)])) }
  if (charts.length) { d.h2('Mois par mois', 220); for (const c of charts) d.bars(c.name, r.months.map(m => ({ x: MOIS[+m.m.slice(5, 7) - 1], y: m.get.get(c.m.key) ?? null })), c.m.f) }
  if (r.goals.length) { d.h2('Objectifs'); d.table(['Objectif', 'Résultat'], r.goals.map(g => [g.title, g.status === 'actif' ? (g.part == null ? NONE : pct(g.part * 100)) : optLabel('goals', 'status', g.status)])) }
  if (r.cats.length) { d.h2('Dépenses par catégorie'); d.table(['Catégorie', 'Total'], r.cats.map(([k, v]) => [k, fMoney(v)])) }
  if (r.victories.length) { d.h2('Petites victoires'); for (const v of r.victories) d.p(`${fFull(v.date)} : ${v.title}`) }
  if (priv) { d.h2(priv.title); d.table(['Mesure', 'Année'], priv.metrics.map(m => [m.label, show(m)])) }
  if (journal.length) { d.h2('Pages choisies du journal'); for (const x of journal) { d.p(fFull(x.date), { bold: true }); for (const k of JOURNAL) if (x[k]) { d.p(tables.journal_entries.cols[k].label, { mute: true }); d.p(x[k]!) } } }
  d.p(`« ${NONE} » signifie que rien n’a été noté. Ce n’est pas un zéro.`, { mute: true }); await save(d, `mon-annee-de-renaissance-${r.year}.pdf`)
}
