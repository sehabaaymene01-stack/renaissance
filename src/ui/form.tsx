import { useEffect, useId, useState, type ReactNode } from 'react'
import { def, type Col, type Data, type Row, type TableName } from '../core/schema'
import { validate, ValidationError } from '../core/validate'
import { parseNum, toCents } from '../core/money'
import { WEEKDAYS, today } from '../core/dates'
import { METHODS } from '../core/logic/prayer'
import { structure } from '../core/logic/quran'
import { EXERCISES } from '../data/exercises'
import { CITIES } from '../data/content'
import { defaultsOf, repo, vault } from './app'
import { act, Btn, Chips, Dialog, ui } from './kit'

export const nameOf = (r: any): string => r?.title ?? r?.name ?? r?.word ?? r?.date ?? 'Sans nom'
export async function allExercises() { return [...EXERCISES.map(e => [e.id, e.name] as const), ...(await repo.list('exercises')).map(e => [e.id, e.name] as const)] }
/** Champ numérique qui accepte la virgule française et garde le texte pendant la saisie. */
export function NumInput({ value, onChange, money, ...p }: { value: number | null; onChange: (v: number | null) => void; money?: boolean } & Record<string, any>) {
  const show = (v: number | null) => (v == null || Number.isNaN(v) ? '' : String(money ? v / 100 : v).replace('.', ',')), [t, set] = useState(show(value))
  useEffect(() => { const n = parseNum(t), cur = n == null ? null : money && !Number.isNaN(n) ? toCents(n) : n; if (!Object.is(cur, value) && !(Number.isNaN(cur as number) && value == null)) set(show(value)) }, [value])
  return <input inputMode="decimal" autoComplete="off" {...p} value={t} onChange={e => { set(e.target.value); const n = parseNum(e.target.value); onChange(n == null || Number.isNaN(n) ? n : money ? toCents(n) : n) }} />
}
function Options({ load, value, onChange, id, req, invalid }: { load: () => Promise<(readonly [string, string])[]>; value: any; onChange: (v: any) => void; id: string; req?: boolean; invalid?: boolean }) {
  const [o, set] = useState<(readonly [string, string])[]>([]); useEffect(() => { void load().then(set) }, [])
  return <select id={id} aria-invalid={invalid} value={value ?? ''} onChange={e => onChange(e.target.value || null)}><option value="">{req ? 'Choisir…' : 'Aucun'}</option>{o.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
}
export function Field({ label, hint, error, children, id, wide }: { label: string; hint?: ReactNode; error?: string; children: ReactNode; id?: string; wide?: boolean }) { return <div className={wide ? 'field wide' : 'field'}><label htmlFor={id}>{label}</label>{children}{hint && !error && <small>{hint}</small>}{error && <small className="err" role="alert">{error}</small>}</div> }
export function ColInput({ name, col, value, onChange, error, row }: { name: string; col: Col; value: any; onChange: (v: any) => void; error?: string; row?: any }) {
  const id = useId(), inv = !!error, common = { id, 'aria-invalid': inv || undefined }
  let el: ReactNode
  if (name === 'weekdays' || name === 'training_days') el = <Chips label={col.label} value={value ?? []} options={WEEKDAYS} onChange={onChange} />
  else if (name === 'triggers') el = <TriggerPick value={value ?? []} onChange={onChange} />
  else if (name === 'surah') el = <select {...common} value={value ?? ''} onChange={e => onChange(e.target.value ? +e.target.value : null)}><option value="">Choisir…</option>{structure((row?.riwaya ?? 'warsh') as any).surahs.map(s => <option key={s.n} value={s.n}>{s.n}. {s.name} ({s.count} versets)</option>)}</select>
  else if (name === 'exercise_id') el = <Options id={id} req invalid={inv} value={value} onChange={onChange} load={allExercises} />
  else if (name === 'method' && col.label.startsWith('Méthode')) el = <select {...common} value={value ?? ''} onChange={e => onChange(e.target.value)}>{METHODS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
  else switch (col.kind) {
    case 'long': el = <textarea {...common} rows={3} value={value ?? ''} onChange={e => onChange(e.target.value)} />; break
    case 'int': case 'real': case 'money': el = <NumInput {...common} money={col.kind === 'money'} value={value ?? null} onChange={onChange} />; break
    case 'date': el = <input {...common} type="date" value={value ?? ''} onChange={e => onChange(e.target.value || null)} />; break
    case 'time': el = <input {...common} type="time" value={value ?? ''} onChange={e => onChange(e.target.value || null)} />; break
    case 'bool': return <label className="field switch"><input {...common} type="checkbox" checked={!!value} onChange={e => onChange(e.target.checked ? 1 : 0)} /><span>{col.label}</span></label>
    case 'enum': el = <select {...common} value={value ?? ''} onChange={e => onChange(e.target.value || null)}>{(!col.req || value == null) && <option value="">{col.req ? 'Choisir…' : 'Non précisé'}</option>}{col.options!.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>; break
    case 'ref': el = <Options id={id} invalid={inv} req={col.req} value={value} onChange={onChange} load={async () => (await repo.list(col.ref as TableName, 'business_id' in def(col.ref as TableName).cols && row?.business_id ? { eq: { business_id: row.business_id } } : {})).filter((r: any) => !r.archived).map((r: any) => [r.id, nameOf(r)] as const).sort((a, b) => a[1].localeCompare(b[1], 'fr'))} />; break
    case 'tags': el = <input {...common} value={(value ?? []).join(', ')} onChange={e => onChange(e.target.value.split(',').map(s => s.trimStart()).filter(Boolean))} />; break
    default: el = <input {...common} value={value ?? ''} onChange={e => onChange(e.target.value)} />
  }
  const unit = col.kind === 'money' ? 'DA' : col.unit
  return <Field id={id} label={col.label + (unit ? ` (${unit})` : '') + (col.req ? '' : '')} hint={col.hint} error={error} wide={col.kind === 'long' || col.kind === 'tags' || ['weekdays', 'training_days', 'triggers'].includes(name)}>{el}</Field>
}
function TriggerPick({ value, onChange }: { value: string[]; onChange: (v: string[]) => void }) {
  const [o, set] = useState<string[]>([]), [n, setN] = useState(''); const load = () => repo.list('recovery_triggers').then(r => set(r.map(x => x.name))); useEffect(() => { void load() }, [])
  const add = () => { const v = n.trim(); if (!v || !vault.isPrivateOpen) return; void act(async () => { if (!o.includes(v)) await repo.save('recovery_triggers', { name: v }); await load(); onChange([...new Set([...value, v])]); setN('') }) }
  return <div><Chips label="Déclencheurs" value={value} options={[...new Set([...o, ...value])].map(x => [x, x] as const)} onChange={onChange} /><div className="row tight"><input aria-label="Nouveau déclencheur" placeholder="Autre déclencheur" value={n} onChange={e => setN(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); add() } }} /><Btn onClick={add} disabled={!n.trim()}>Ajouter</Btn></div></div>
}
/** Choix d'une ville avec ses coordonnées, ou saisie libre. */
export function CityPicker({ value, onChange }: { value: any; onChange: (v: { city: string; lat: number | null; lng: number | null }) => void }) {
  const known = (c?: string) => CITIES.find(x => `${x[0]}, Algérie` === c), [other, setOther] = useState(!!value.city && !known(value.city)), c = def('prayer_settings').cols
  const pick = (v: string) => { const k = known(v); setOther(v === 'autre'); onChange(k ? { city: v, lat: k[1], lng: k[2] } : { city: '', lat: null, lng: null }) }
  return <><Field id="ville" label="Ville" hint="Elle sert à calculer les heures de prière."><select id="ville" value={other ? 'autre' : value.city || ''} onChange={e => pick(e.target.value)}><option value="" disabled>Choisir</option>{CITIES.map(x => <option key={x[0]} value={`${x[0]}, Algérie`}>{x[0]}</option>)}<option value="autre">Autre ville</option></select></Field>{other && <><Field id="ville-nom" label="Nom de la ville"><input id="ville-nom" value={value.city} onChange={e => onChange({ city: e.target.value, lat: value.lat, lng: value.lng })} /></Field>{(['lat', 'lng'] as const).map(n => <ColInput key={n} name={n} col={c[n]} value={value[n]} onChange={v => onChange({ city: value.city, lat: value.lat, lng: value.lng, [n]: v })} />)}</>}</>
}
export interface FormOpts<N extends TableName> { id?: string; defaults?: Partial<Data<N>>; title?: string; only?: string[]; submit?: string; check?: (row: any) => string | null; save?: (row: any) => Promise<unknown>; onSaved?: (id: string) => void; before?: ReactNode; quick?: string[] }
export function RecordForm<N extends TableName>({ table, opts, onClose }: { table: N; opts: FormOpts<N>; onClose?: () => void }) {
  const t = def(table), [row, setRow] = useState<any>(null), [err, setErr] = useState<Record<string, string>>({}), [busy, setBusy] = useState(false), [more, setMore] = useState(!opts.quick)
  useEffect(() => { void (async () => { const cur = opts.id ? await repo.get(table, opts.id) : t.single ? await repo.single(table) : null; const d: any = defaultsOf(table); if (t.cols.date?.req && !opts.defaults) d.date = today(); if (t.cols.date?.req && d.date == null) d.date = today(); setRow({ ...d, ...opts.defaults, ...cur }) })() }, [])
  if (!row) return <p>Chargement…</p>
  const cols = Object.entries(t.cols).filter(([k, c]) => !c.hidden && (!opts.only || opts.only.includes(k)))
  const shown = cols.filter(([k, c]) => more || opts.quick!.includes(k) || c.req && c.def === undefined || err[k])
  const submit = async () => {
    const e = validate(table, row); for (const [k, c] of Object.entries(t.cols)) if (e[k] && c.req && c.def !== undefined && (row[k] == null || row[k] === '')) delete e[k]
    const msg = Object.keys(e).length ? null : opts.check?.(row) ?? null; setErr(e)
    if (msg) return ui.toast(msg, true)
    if (Object.keys(e).length) { setMore(true); return ui.toast('Vérifie les champs signalés.', true) }
    setBusy(true)
    try { const data = Object.fromEntries(Object.keys(t.cols).map(k => [k, row[k] === '' ? null : row[k]])); if (opts.save) await opts.save(data); else { const id = await repo.save(table, data as any, opts.id); opts.onSaved?.(id) } ui.toast('Enregistré.'); onClose?.() } catch (x) { if (x instanceof ValidationError) setErr(x.fields); ui.toast((x as Error).message, true) } finally { setBusy(false) }
  }
  return <form noValidate onSubmit={e => { e.preventDefault(); e.stopPropagation(); void submit() }}>{opts.before}<div className="fields">{shown.map(([k, c]) => <ColInput key={k} name={k} col={c} value={row[k]} row={row} error={err[k]} onChange={v => { setRow((r: any) => ({ ...r, [k]: v })); if (err[k]) setErr(({ [k]: _, ...r }) => r) }} />)}</div>
    {!more && shown.length < cols.length && <button type="button" className="link" onClick={() => setMore(true)}>Ajouter plus de détails</button>}
    <footer className="form-foot">{onClose && <Btn onClick={onClose}>Annuler</Btn>}<Btn kind="main" type="submit" busy={busy}>{opts.submit ?? 'Enregistrer'}</Btn></footer></form>
}
/** Ouvre le formulaire d'une table dans une fenêtre. */
export const edit = <N extends TableName>(table: N, opts: FormOpts<N> = {}) => ui.show(close => <Dialog title={opts.title ?? def(table).label} onClose={close}><RecordForm table={table} opts={opts} onClose={close} /></Dialog>)
export async function del(table: TableName, row: Pick<Row<TableName>, 'id'>, label: string, extra?: (id: string) => Promise<unknown>) { if (await ui.ask({ title: 'Supprimer cet élément ?', body: <p>« {label} » sera supprimé de tous tes appareils synchronisés.</p>, yes: 'Supprimer', danger: true })) await act(async () => { await extra?.(row.id); await repo.remove(table, row.id) }, 'Supprimé.') }
