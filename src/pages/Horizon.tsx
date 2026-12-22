import { Check, Clock3, X } from 'lucide-react'
import { useMemo } from 'react'
import { PRAYERS, type Row } from '../core/schema'
import { prayerTimes, PRAYER_KEYS, nextPrayer, type PrayerKey } from '../core/logic/prayer'
import { fDay, hijri, timeOf } from '../core/dates'
import { repo, useData, useNow, usePrayerSettings } from '../ui/app'
import { act, Btn, Dialog, ui } from '../ui/kit'
import { useState } from 'react'
const STATUS = [['a_lheure', 'À l’heure'], ['en_retard', 'En retard'], ['manquee', 'Manquée'], ['non_faite', 'Pas encore accomplie']] as const
function Mark({ day, prayer, cur, close }: { day: string; prayer: PrayerKey; cur?: Row<'prayer_records'>; close: () => void }) {
  const [note, setNote] = useState(cur?.note ?? ''), save = (status: any) => act(async () => { await repo.save('prayer_records', { date: day, prayer, status, note: note || null }); close() }, status === 'manquee' ? 'Noté. La prochaine prière est une nouvelle occasion.' : 'Prière notée.')
  return <Dialog title={`${PRAYERS.find(p => p[0] === prayer)![1]}, ${fDay(day)}`} onClose={close}><div className="stack">{STATUS.map(([k, l]) => <Btn key={k} kind={cur?.status === k ? 'main' : 'soft'} onClick={() => void save(k)}>{l}</Btn>)}<div className="field"><label htmlFor="pnote">Note facultative</label><input id="pnote" value={note} onChange={e => setNote(e.target.value)} /></div>{cur && <Btn onClick={() => void save(cur.status)}>Enregistrer la note</Btn>}</div></Dialog>
}
export const markPrayer = (day: string, prayer: PrayerKey, cur?: Row<'prayer_records'>) => ui.show(c => <Mark day={day} prayer={prayer} cur={cur} close={c} />)
export function PrayerRow({ day, next }: { day: string; next?: PrayerKey }) {
  const s = usePrayerSettings(), recs = useData(['prayer_records'], () => repo.list('prayer_records', { range: { col: 'date', from: day, to: day } }), [day]); if (!s) return <div style={{ height: 100 }} />
  const t = prayerTimes(day, s)
  return <div className="prayers">{PRAYERS.map(([k, l]) => { const r = recs?.find(x => x.prayer === k), st = r?.status === 'non_faite' ? undefined : r?.status; return <button type="button" key={k} className={[st, next === k && 'is-next'].filter(Boolean).join(' ')} onClick={() => markPrayer(day, k, r)} aria-label={`${l}, ${timeOf(t[k])}, ${st ? STATUS.find(x => x[0] === st)![1] : 'à noter'}`}><b>{l}</b><time>{timeOf(t[k])}</time><span className="mark">{st === 'a_lheure' ? <Check size={15} strokeWidth={3} /> : st === 'en_retard' ? <Clock3 size={14} /> : st === 'manquee' ? <X size={14} /> : null}</span><small>{st ? STATUS.find(x => x[0] === st)![1] : 'À noter'}</small></button> })}</div>
}
/** L'arc du jour : la course du soleil, avec les cinq prières à leur vraie place. */
export function Horizon({ day, title, sub, inner }: { day: string; title: string; sub: string; inner?: boolean }) {
  const H = inner ? 'h2' : 'h1'
  const s = usePrayerSettings(), now = useNow(15000)
  const g = useMemo(() => { if (!s) return null
    const t = prayerTimes(day, s), a = +t.fajr - 50 * 6e4, b = +t.isha + 50 * 6e4, X = (m: number) => 30 + (940 * (m - a)) / (b - a), G = 158, Y = (m: number) => { const p = (m - +t.sunrise) / (+t.maghrib - +t.sunrise); return p >= 0 && p <= 1 ? G - 122 * Math.sin(Math.PI * p) : G + 30 * Math.sin(Math.min(Math.PI / 2, (p < 0 ? -p : p - 1) * 5)) }
    const line = (from: number, to: number) => { let d = ''; for (let i = 0; i <= 90; i++) { const m = from + ((to - from) * i) / 90; d += `${i ? 'L' : 'M'}${X(m).toFixed(1)},${Y(m).toFixed(1)}` } return d }
    return { t, a, b, X, Y, line, G } }, [s, day])
  if (!s || !g) return <section className="horizon" style={{ height: 380 }} />
  const nx = nextPrayer(new Date(now), day, s), left = Math.max(0, Math.ceil((+nx.at - now) / 6e4)), at = Math.min(g.b, Math.max(g.a, now)), up = now > +g.t.sunrise && now < +g.t.maghrib, h = hijri(day, s.hijri_offset)
  return <section className="horizon"><div className="horizon-top"><div><H>{title}</H><p>{fDay(day, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}, {h.text}</p><p>{sub}</p></div><div className="next"><p>{PRAYERS.find(p => p[0] === nx.key)![1]} dans</p><strong>{left >= 60 ? `${Math.floor(left / 60)} h ${String(left % 60).padStart(2, '0')}` : `${left} min`}</strong><p>{s.city.split(',')[0]}</p></div></div>
    <svg viewBox="0 0 1000 200" aria-hidden="true"><line className="ground" x1="0" x2="1000" y1={g.G} y2={g.G} /><path className="path" d={g.line(g.a, g.b)} /><path className="path done" d={g.line(g.a, at)} />{PRAYER_KEYS.map(k => <circle key={k} cx={g.X(+g.t[k])} cy={g.Y(+g.t[k])} r="6" fill={+g.t[k] <= now ? '#c9a961' : '#0f2a20'} stroke="#c9a961" strokeWidth="1.6" />)}<circle className={up ? 'sun' : 'moon'} cx={g.X(at)} cy={g.Y(at)} r="13" /></svg>
    <PrayerRow day={day} next={nx.key} /></section>
}
