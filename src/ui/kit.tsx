import { useEffect, useId, useRef, useState, type ButtonHTMLAttributes, type ReactNode } from 'react'
import { Check as CheckI, ChevronLeft, ChevronRight, X } from 'lucide-react'
import { addDays, fDay } from '../core/dates'
import { go, useToday } from './app'
export const cx = (...a: (string | false | null | undefined)[]) => a.filter(Boolean).join(' ')
export function Btn({ kind = 'soft', busy, children, className, ...p }: ButtonHTMLAttributes<HTMLButtonElement> & { kind?: 'main' | 'soft' | 'ghost' | 'danger' | 'gold'; busy?: boolean }) { return <button type="button" {...p} disabled={p.disabled || busy} aria-busy={busy || undefined} className={cx('btn', 'btn-' + kind, className)}>{children}</button> }
export function Icon({ label, children, className, ...p }: ButtonHTMLAttributes<HTMLButtonElement> & { label: string }) { return <button type="button" title={label} aria-label={label} {...p} className={cx('icon-btn', className)}>{children}</button> }
export function Card({ title, action, children, className, tone }: { title?: ReactNode; action?: ReactNode; children?: ReactNode; className?: string; tone?: 'plain' | 'deep' }) { return <section className={cx('card', tone && 'card-' + tone, className)}>{(title || action) && <header className="card-head">{title && <h2>{title}</h2>}{action}</header>}{children}</section> }
export function Page({ title, intro, actions, tabs, base, tab, children }: { title: string; intro?: ReactNode; actions?: ReactNode; tabs?: [string, string][]; base?: string; tab?: string; children: ReactNode }) {
  const ref = useRef<HTMLHeadingElement>(null); useEffect(() => { ref.current?.focus({ preventScroll: true }); document.querySelector('main')?.scrollTo(0, 0); const a = document.querySelector<HTMLElement>('.tabs [aria-current]'), n = a?.parentElement; if (a && n) n.scrollLeft = a.offsetLeft - n.offsetLeft - (n.clientWidth - a.offsetWidth) / 2 }, [title, tab])
  return <div className="page"><header className="page-head"><div><h1 ref={ref} tabIndex={-1}>{title}</h1>{intro && <p className="intro">{intro}</p>}</div>{actions && <div className="row">{actions}</div>}</header>
    {tabs && <nav className="tabs" aria-label={`Sections de ${title}`}>{tabs.map(([k, l]) => <a key={k} href={`#/${base}/${k}`} aria-current={k === tab ? 'page' : undefined}>{l}</a>)}</nav>}{children}</div>
}
export function Stat({ label, value, note, tone }: { label: string; value: ReactNode; note?: ReactNode; tone?: 'gold' | 'warn' | 'bad' }) { return <div className={cx('stat', tone && 'stat-' + tone)}><span className="stat-label">{label}</span><strong>{value ?? '–'}</strong>{note && <small>{note}</small>}</div> }
export const Stats = ({ children }: { children: ReactNode }) => <div className="stats">{children}</div>
export function Bar({ value, max = 1, label, tone }: { value: number; max?: number; label: string; tone?: 'gold' | 'warn' }) { const p = max > 0 ? Math.min(1, Math.max(0, value / max)) : 0; return <div className={cx('bar', tone && 'bar-' + tone)} role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(p * 100)}><i style={{ width: `${p * 100}%` }} /></div> }
export function Empty({ title, children, action }: { title: string; children?: ReactNode; action?: ReactNode }) { return <div className="empty"><Star size={34} /><h3>{title}</h3>{children && <p>{children}</p>}{action}</div> }
export const Loading = () => <div className="skeleton" role="status" aria-label="Chargement"><i /><i /><i /></div>
/** Étoile à huit branches : deux carrés croisés, motif des zelliges. */
export const Star = ({ size = 24 }: { size?: number }) => <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true" className="star"><g fill="none" stroke="currentColor" strokeWidth="1.6"><rect x="10" y="10" width="28" height="28" /><rect x="10" y="10" width="28" height="28" transform="rotate(45 24 24)" /><circle cx="24" cy="24" r="6.5" /></g></svg>
export function Check({ on, label, onChange, note, strike, disabled }: { on: boolean; label: ReactNode; onChange: (v: boolean) => void; note?: ReactNode; strike?: boolean; disabled?: boolean }) { return <label className={cx('check', on && 'on', strike && 'strike')}><input type="checkbox" checked={on} disabled={disabled} onChange={e => onChange(e.target.checked)} /><i aria-hidden="true">{on && <CheckI size={14} strokeWidth={3} />}</i><span>{label}{note && <small>{note}</small>}</span></label> }
export function Seg<T extends string>({ value, options, onChange, label }: { value: T | null | undefined; options: readonly (readonly [T, string])[]; onChange: (v: T) => void; label: string }) { return <div className="seg" role="radiogroup" aria-label={label}>{options.map(([k, l]) => <button type="button" role="radio" aria-checked={k === value} key={k} onClick={() => onChange(k)}>{l}</button>)}</div> }
export function Chips({ value, options, onChange, label }: { value: string[]; options: readonly (readonly [string, string])[]; onChange: (v: string[]) => void; label: string }) { return <div className="chips" role="group" aria-label={label}>{options.map(([k, l]) => { const on = value.includes(k); return <button type="button" key={k} aria-pressed={on} onClick={() => onChange(on ? value.filter(x => x !== k) : [...value, k])}>{l}</button> })}</div> }
export function DayNav({ day, onChange, max }: { day: string; onChange: (d: string) => void; max?: string }) { const t = useToday(); return <div className="daynav"><Icon label="Jour précédent" onClick={() => onChange(addDays(day, -1))}><ChevronLeft size={18} /></Icon><button type="button" className="daynav-label" onClick={() => onChange(t)} title="Revenir à aujourd’hui">{day === t ? 'Aujourd’hui' : fDay(day, { weekday: 'short', day: 'numeric', month: 'short' })}</button><Icon label="Jour suivant" disabled={max != null && day >= max} onClick={() => onChange(addDays(day, 1))}><ChevronRight size={18} /></Icon></div> }
export function Dialog({ title, onClose, children, wide }: { title: string; onClose: () => void; children: ReactNode; wide?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null), id = useId()
  useEffect(() => { const d = ref.current!; if (!d.open) d.showModal(); return () => d.close() }, [])
  return <dialog ref={ref} aria-labelledby={id} className={cx(wide && 'wide')} onCancel={e => { e.preventDefault(); onClose() }}><header><h2 id={id}>{title}</h2><Icon label="Fermer" onClick={onClose}><X size={18} /></Icon></header><div className="dialog-body">{children}</div></dialog>
}
// ── Messages brefs et dialogues appelés depuis le code
type Host = { toast(m: string, bad?: boolean): void; ask(q: AskOpts): Promise<boolean>; show(render: (close: () => void) => ReactNode): void }
export interface AskOpts { title: string; body?: ReactNode; yes: string; danger?: boolean }
export let ui: Host = { toast() {}, ask: async () => false, show() {} }
export function UiHost() {
  const [toasts, setT] = useState<{ id: number; m: string; bad?: boolean }[]>([]), [ask, setAsk] = useState<(AskOpts & { ok: (v: boolean) => void }) | null>(null), [layers, setL] = useState<{ id: number; r: (c: () => void) => ReactNode }[]>([]), n = useRef(0)
  ui = { toast(m, bad) { const id = ++n.current; setT(t => [...t.slice(-2), { id, m, bad }]); setTimeout(() => setT(t => t.filter(x => x.id !== id)), bad ? 7000 : 3800) }, ask: o => new Promise(ok => setAsk({ ...o, ok })), show: r => { const id = ++n.current; setL(l => [...l, { id, r }]) } }
  const end = (v: boolean) => { ask?.ok(v); setAsk(null) }
  return <>{layers.map(l => <div key={l.id}>{l.r(() => setL(x => x.filter(y => y.id !== l.id)))}</div>)}
    {ask && <Dialog title={ask.title} onClose={() => end(false)}>{ask.body && <div className="prose">{ask.body}</div>}<footer className="form-foot"><Btn onClick={() => end(false)}>Annuler</Btn><Btn kind={ask.danger ? 'danger' : 'main'} autoFocus onClick={() => end(true)}>{ask.yes}</Btn></footer></Dialog>}
    <div className="toasts" role="status" aria-live="polite">{toasts.map(t => <div key={t.id} className={cx('toast', t.bad && 'bad')}>{t.m}</div>)}</div></>
}
/** Exécute une action et affiche clairement son résultat. */
export async function act(f: () => Promise<unknown>, done?: string): Promise<boolean> { try { await f(); if (done) ui.toast(done); return true } catch (e) { ui.toast((e as Error).message || 'Action impossible.', true); return false } }
export const Link = ({ to, children, className }: { to: string; children: ReactNode; className?: string }) => <a className={cx('link', className)} href={'#/' + to} onClick={e => { e.preventDefault(); go(to) }}>{children}</a>
export const Text = ({ children }: { children?: string | null }) => (children ? <p className="pre">{children}</p> : null)
