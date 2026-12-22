import { useEffect, useState, type ReactNode } from 'react'
import { Pencil, Plus, Search, Trash2 } from 'lucide-react'
import { def, optLabel, type Data, type Row, type TableName } from '../core/schema'
import type { Query } from '../core/store/types'
import { fFull, fShort } from '../core/dates'
import { fMoney, num } from '../core/money'
import { repo, useData } from './app'
import { Btn, Empty, Icon, Loading } from './kit'
import { del, edit, nameOf, type FormOpts } from './form'
const PAGE = 20
export const fmtCol = (t: TableName, k: string, v: any): string => { const c = def(t).cols[k]; if (v == null || v === '') return ''; switch (c.kind) { case 'money': return fMoney(v); case 'date': return fFull(v); case 'int': case 'real': return num(v) + (c.unit ? ' ' + c.unit : ''); case 'bool': return v ? 'Oui' : 'Non'; case 'enum': return optLabel(t, k, v); case 'tags': return v.join(', '); default: return String(v) } }
export interface CollectionProps<N extends TableName> { table: N; query?: Query; defaults?: Partial<Data<N>>; form?: FormOpts<N>; add?: string; title?: (r: Row<N>) => ReactNode; meta?: (keyof Data<N> & string)[]; body?: (r: Row<N>) => ReactNode; actions?: (r: Row<N>) => ReactNode; empty: string; emptyText?: string; search?: (keyof Data<N> & string)[]; filter?: (r: Row<N>) => boolean; readOnly?: boolean; onDelete?: (id: string) => Promise<unknown>; tools?: ReactNode; deps?: unknown[] }
/** Liste complète (ajout, modification, suppression, recherche, pagination) pour n'importe quelle table. */
export function Collection<N extends TableName>(p: CollectionProps<N>) {
  const { table: t } = p, [limit, setLimit] = useState(PAGE), [q, setQ] = useState(''), dated = 'date' in def(t).cols
  const query: Query = { ...(dated ? { order: 'date', desc: true } : { order: 'created_at', desc: true }), ...p.query }, key = JSON.stringify([query, p.deps])
  useEffect(() => setLimit(PAGE), [key, q])
  const rows = useData([t], async () => { const all = !!(q || p.filter); let r = await repo.list(t, all ? query : { ...query, limit: limit + 1, offset: 0 }); if (p.filter) r = r.filter(p.filter); if (q) { const s = q.toLocaleLowerCase('fr'); r = r.filter((x: any) => p.search!.some(k => String(x[k] ?? '').toLocaleLowerCase('fr').includes(s))) } return r }, [key, limit, q])
  const open = (id?: string) => edit(t, { ...p.form, id, defaults: { ...p.form?.defaults, ...p.defaults } as any })
  const addBtn = !p.readOnly && <Btn kind="main" onClick={() => open()}><Plus size={16} />{p.add ?? 'Ajouter'}</Btn>
  return <div className="collection"><div className="toolbar">{p.search && <label className="search"><Search size={16} /><input type="search" aria-label="Rechercher" placeholder="Rechercher" value={q} onChange={e => setQ(e.target.value)} /></label>}{p.tools}<span className="grow" />{rows && (rows.length > 0 || q) && addBtn}</div>
    {!rows ? <Loading /> : !rows.length ? <Empty title={q ? 'Aucun résultat' : p.empty} action={!q && addBtn}>{q ? 'Essaie un autre mot.' : p.emptyText}</Empty> :
      <ul className="list">{rows.slice(0, limit).map((r: any) => { const title = p.title ? p.title(r) : nameOf(r), metas = (p.meta ?? []).map(k => [k, fmtCol(t, k, r[k])] as const).filter(x => x[1]); return <li key={r.id}><div className="list-main"><div className="list-title">{title}{dated && r.date && nameOf(r) !== r.date && <time>{fShort(r.date)}</time>}</div>{metas.length > 0 && <dl className="metas">{metas.map(([k, v]) => <div key={k}><dt>{def(t).cols[k].label}</dt><dd>{v}</dd></div>)}</dl>}{p.body?.(r)}</div><div className="list-actions">{p.actions?.(r)}{!p.readOnly && <><Icon label="Modifier" onClick={() => open(r.id)}><Pencil size={16} /></Icon><Icon label="Supprimer" onClick={() => void del(t, r, nameOf(r) === r.date ? fFull(r.date) : nameOf(r), p.onDelete)}><Trash2 size={16} /></Icon></>}</div></li> })}</ul>}
    {rows && rows.length > limit && <Btn className="more" onClick={() => setLimit(l => l + PAGE)}>Afficher la suite</Btn>}</div>
}
