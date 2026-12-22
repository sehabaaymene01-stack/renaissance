import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { fMoney, num } from '../core/money'
import { fShort, isDay } from '../core/dates'
import { Empty } from './kit'
/** Couleurs de séries validées (contraste et daltonisme) : ordre fixe, jamais recyclé. */
export const SERIES = ['var(--s1)', 'var(--s2)', 'var(--s3)', 'var(--s4)', 'var(--s5)']
export interface Pt { x: string; y: number | null }
export interface Serie { name: string; points: Pt[] }
const lab = (x: string) => (isDay(x) ? fShort(x) : x)
/** Référence par fonction : le graphique peut apparaître après coup, quand la première donnée arrive. */
function useWidth() { const [w, set] = useState(0), ref = useCallback((el: HTMLDivElement | null) => { if (!el) return; const o = new ResizeObserver(e => set(Math.floor(e[0].contentRect.width))); o.observe(el); return () => o.disconnect() }, []); return [ref, w] as const }
/** Graduations rondes : 1, 2, 2,5, 5 × puissance de 10. */
export function ticks(lo: number, hi: number, n = 4) { if (lo === hi) hi = lo + 1; const raw = (hi - lo) / n, m = 10 ** Math.floor(Math.log10(raw)), s = [1, 2, 2.5, 5, 10].map(k => k * m).find(k => k >= raw)!; const o: number[] = []; for (let v = Math.floor(lo / s) * s; v < hi + s * 0.999; v += s) o.push(+v.toFixed(10)); return o }
const compact = new Intl.NumberFormat('fr-FR', { notation: 'compact', maximumFractionDigits: 1 })
export function Chart({ title, series, kind = 'line', format = num, target, height = 200, note, zero }: { title: string; series: Serie[]; kind?: 'line' | 'bar'; format?: (v: number) => string; target?: { name: string; value: number }; height?: number; note?: ReactNode; zero?: boolean }) {
  const [ref, W] = useWidth(), [hov, setHov] = useState<number | null>(null), [table, setTable] = useState(false)
  const xs = [...new Set(series.flatMap(s => s.points.map(p => p.x)))].sort(), get = (s: Serie, x: string) => s.points.find(p => p.x === x)?.y ?? null
  const ys = series.flatMap(s => s.points.map(p => p.y)).filter((v): v is number => v != null)
  if (!ys.length || (kind === 'bar' && ys.every(v => v === 0))) return <figure className="chart"><figcaption>{title}</figcaption><Empty title="Pas encore de données">Le graphique apparaîtra après tes premiers enregistrements.</Empty></figure>
  const all = target ? [...ys, target.value] : ys, base = kind === 'bar' || zero, tk = ticks(base ? Math.min(0, ...all) : Math.min(...all), base ? Math.max(0, ...all) : Math.max(...all)), lo = tk[0], hi = tk.at(-1)!
  /* Les montants sont stockés en centimes : l'axe affiche des unités entières. */
  const axis = (v: number) => { const u = format === fMoney ? v / 100 : v; return Math.abs(u) >= 10000 ? compact.format(u) : num(u) }
  const L = 46, Rr = 14, T = target ? 22 : 12, B = 24, iw = Math.max(1, W - L - Rr), ih = height - T - B, step = iw / xs.length
  const X = (i: number) => kind === 'bar' ? L + step * (i + 0.5) : L + (xs.length === 1 ? iw / 2 : (iw * i) / (xs.length - 1)), Y = (v: number) => T + ih * (1 - (v - lo) / (hi - lo))
  const every = Math.max(1, Math.ceil(xs.length / Math.max(2, Math.floor(iw / 74)))), bw = Math.min(24, Math.max(2, (step - 2) / series.length - 2))
  const pick = (e: { clientX: number; currentTarget: Element }) => { const px = e.clientX - e.currentTarget.getBoundingClientRect().left; setHov(Math.max(0, Math.min(xs.length - 1, kind === 'bar' ? Math.floor((px - L) / step) : Math.round(((px - L) / iw) * (xs.length - 1))))) }
  return <figure className="chart"><figcaption>{title}<button type="button" className="link" onClick={() => setTable(!table)}>{table ? 'Voir le graphique' : 'Voir le tableau'}</button></figcaption>
    {series.length > 1 && <ul className="legend">{series.map((s, i) => <li key={s.name}><i style={{ background: SERIES[i] }} />{s.name}</li>)}</ul>}
    {table ? <div className="table-wrap"><table><thead><tr><th>Date</th>{series.map(s => <th key={s.name}>{s.name}</th>)}</tr></thead><tbody>{xs.map(x => <tr key={x}><td>{lab(x)}</td>{series.map(s => { const v = get(s, x); return <td key={s.name}>{v == null ? 'Pas de donnée' : format(v)}</td> })}</tr>)}</tbody></table></div> :
      <div ref={ref} className="plot" style={{ height }} tabIndex={0} role="img" aria-label={`${title}. ${xs.length} points, de ${format(Math.min(...ys))} à ${format(Math.max(...ys))}.`} onPointerMove={e => pick(e)} onPointerDown={e => pick(e)} onPointerLeave={() => setHov(null)} onBlur={() => setHov(null)} onKeyDown={e => { if (e.key === 'ArrowRight') setHov(h => Math.min(xs.length - 1, (h ?? -1) + 1)); if (e.key === 'ArrowLeft') setHov(h => Math.max(0, (h ?? xs.length) - 1)) }}>
        {W > 0 && <svg width={W} height={height} aria-hidden="true">{tk.map(v => <g key={v}><line className={v === 0 && base ? 'axis' : 'grid'} x1={L} x2={W - Rr} y1={Y(v)} y2={Y(v)} /><text x={L - 8} y={Y(v) + 4} textAnchor="end">{axis(v)}</text></g>)}
          {xs.map((x, i) => i % every === 0 && <text key={x} x={X(i)} y={height - 6} textAnchor="middle">{lab(x)}</text>)}
          {hov != null && kind === 'line' && <line className="cross" x1={X(hov)} x2={X(hov)} y1={T} y2={T + ih} />}
          {series.map((s, si) => kind === 'bar' ? <g key={s.name} fill={SERIES[si]}>{xs.map((x, i) => { const v = get(s, x); if (!v) return null; const y0 = Y(0), y1 = Y(v), h = Math.abs(y1 - y0), r = Math.min(4, bw / 2, h), px = X(i) - (series.length * (bw + 2) - 2) / 2 + si * (bw + 2), d = v > 0 ? `M${px},${y0}V${y1 + r}q0,${-r} ${r},${-r}h${bw - 2 * r}q${r},0 ${r},${r}V${y0}z` : `M${px},${y0}V${y1 - r}q0,${r} ${r},${r}h${bw - 2 * r}q${r},0 ${r},${-r}V${y0}z`; return <path key={x} d={d} opacity={hov == null || hov === i ? 1 : 0.55} /> })}</g> : <Line key={s.name} pts={xs.map((x, i) => { const v = get(s, x); return v == null ? null : [X(i), Y(v)] as const })} color={SERIES[si]} area={series.length === 1 ? Y(Math.max(lo, Math.min(hi, 0))) : undefined} hov={hov} />)}
          {target && <g><line className="target" x1={L} x2={W - Rr} y1={Y(target.value)} y2={Y(target.value)} /><text x={W - Rr} y={Y(target.value) - 5} textAnchor="end">{target.name} {format(target.value)}</text></g>}</svg>}
        {hov != null && W > 0 && <div className="tip" style={{ left: Math.min(Math.max(70, X(hov)), W - 70) }}><b>{lab(xs[hov])}</b>{series.map((s, i) => { const v = get(s, xs[hov]); return <span key={s.name}><i style={{ background: SERIES[i] }} />{series.length > 1 && s.name} {v == null ? 'Pas de donnée' : format(v)}</span> })}</div>}
      </div>}{note && <p className="note">{note}</p>}</figure>
}
/** Une donnée manquante coupe la ligne : elle n'est jamais présentée comme un zéro. */
function Line({ pts, color, area, hov }: { pts: (readonly [number, number] | null)[]; color: string; area?: number; hov: number | null }) {
  const segs: (readonly [number, number])[][] = []; let cur: (readonly [number, number])[] = []
  for (const p of pts) if (p) cur.push(p); else if (cur.length) { segs.push(cur); cur = [] } if (cur.length) segs.push(cur)
  if (!segs.length) return null
  const d = (s: (readonly [number, number])[]) => 'M' + s.map(p => p.join(',')).join('L'), last = pts.filter(Boolean).at(-1)!, h = hov != null ? pts[hov] : null
  return <g>{area != null && segs.map((s, i) => s.length > 1 && <path key={'a' + i} d={`${d(s)}L${s.at(-1)![0]},${area}L${s[0][0]},${area}Z`} fill={color} opacity=".1" />)}{segs.map((s, i) => s.length > 1 ? <path key={i} d={d(s)} fill="none" stroke={color} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" /> : <circle key={i} cx={s[0][0]} cy={s[0][1]} r="3" fill={color} />)}<circle cx={last[0]} cy={last[1]} r="4.5" fill={color} className="ring" />{h && <circle cx={h[0]} cy={h[1]} r="5" fill={color} className="ring" />}</g>
}
export function HBars({ title, rows, format = num }: { title: string; rows: [string, number][]; format?: (v: number) => string }) {
  const r = rows.filter(x => x[1] > 0).sort((a, b) => b[1] - a[1]), top = r.slice(0, 8), rest = r.slice(8); if (rest.length) top.push(['Autres', rest.reduce((s, x) => s + x[1], 0)]); const max = Math.max(...top.map(x => x[1]), 1)
  return <figure className="chart"><figcaption>{title}</figcaption>{!top.length ? <Empty title="Pas encore de données" /> : <ul className="hbars">{top.map(([l, v]) => <li key={l}><span>{l}</span><div><i style={{ width: `${(v / max) * 100}%` }} /></div><b>{format(v)}</b></li>)}</ul>}</figure>
}
