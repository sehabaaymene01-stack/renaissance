import { clearCols, def, TABLES, type Data, type Row, type TableName } from './schema'
import type { AnyTable, Op, Query, Raw, Store } from './store/types'
import { decText, encText, stableId } from './crypto'
import { validate, ValidationError } from './validate'
import type { Vault } from './vault'

export class PrivateLocked extends Error { constructor() { super('Cette section est verrouillée.') } }
/** Exclusion mutuelle : une écriture locale et la synchronisation ne se croisent jamais. */
export class Mutex { private p: Promise<unknown> = Promise.resolve(); run<T>(f: () => Promise<T>): Promise<T> { const r = this.p.then(f, f); this.p = r.catch(() => {}); return r } }

let last = 0
const stamp = () => { last = Math.max(Date.now(), last + 1); return new Date(last).toISOString() }

export class Repo {
  readonly mutex = new Mutex()
  device = ''
  private subs = new Set<(t: Set<AnyTable>) => void>()
  onLocalChange: () => void = () => {}
  constructor(readonly store: Store, readonly vault: Vault) {}
  async init() {
    const m = await this.store.get('meta', 'device')
    if (m) this.device = JSON.parse(m.value)
    else { this.device = crypto.randomUUID(); await this.setMeta('device', this.device) }
  }
  async getMeta<T>(key: string): Promise<T | undefined> { const m = await this.store.get('meta', key); return m ? JSON.parse(m.value) : undefined }
  setMeta(key: string, value: unknown) { return this.store.commit([{ t: 'meta', put: { key, value: JSON.stringify(value) } }]) }
  subscribe(f: (t: Set<AnyTable>) => void) { this.subs.add(f); return () => { this.subs.delete(f) } }
  notify(t: Iterable<AnyTable>) { const s = new Set(t); this.subs.forEach(f => f(s)) }

  private keyFor(t: TableName) { const k = def(t).key === 'private' ? this.vault.priv : this.vault.dek; if (!k) throw new PrivateLocked(); return k }
  /** Sépare les colonnes claires et scelle les autres. L'identifiant est authentifié : un bloc ne peut pas être déplacé d'une ligne à l'autre. */
  async seal(t: TableName, id: string, row: Record<string, any>): Promise<Record<string, any>> {
    const c = clearCols(t), out: Record<string, any> = {}, hid: Record<string, any> = {}
    for (const k of Object.keys(def(t).cols)) { const v = row[k] === undefined || row[k] === '' ? null : row[k]; if (c.includes(k)) out[k] = v; else if (v != null) hid[k] = v }
    out.sealed = def(t).key === 'none' ? null : await encText(this.keyFor(t), JSON.stringify(hid), `${t}|${id}`)
    return out
  }
  async open<N extends TableName>(t: N, r: Raw): Promise<Row<N>> {
    const row: any = { id: r.id, created_at: r.created_at, updated_at: r.updated_at }
    for (const k of Object.keys(def(t).cols)) row[k] = r[k] ?? null
    if (r.sealed) Object.assign(row, JSON.parse(await decText(this.keyFor(t), r.sealed, `${t}|${r.id}`)))
    return row
  }
  async get<N extends TableName>(t: N, id: string | null | undefined): Promise<Row<N> | null> { if (!id) return null; const r = await this.store.get(t, id); return r && !r.deleted ? this.open(t, r) : null }
  async list<N extends TableName>(t: N, q: Query = {}): Promise<Row<N>[]> {
    if (def(t).key === 'private' && !this.vault.priv) throw new PrivateLocked()
    const clear = clearCols(t), ok = (c: string) => clear.includes(c) || c === 'created_at' || c === 'updated_at' || c === 'id'
    // Un tri ou un filtre sur une colonne chiffrée se fait après déchiffrement.
    if ((q.order && !ok(q.order)) || (q.range && !ok(q.range.col)) || Object.keys(q.eq ?? {}).some(c => !ok(c))) {
      let rows: any[] = await Promise.all((await this.store.select(t)).map((r): Promise<any> => this.open(t as TableName, r) as Promise<any>))
      const g = q.range
      rows = rows.filter(x => Object.entries(q.eq ?? {}).every(([k, v]) => x[k] === v) && (!g || (x[g.col] != null && (g.from == null || x[g.col] >= g.from) && (g.to == null || x[g.col] <= g.to))))
      if (q.order) { const o = q.order, s = q.desc ? -1 : 1; rows.sort((a, b) => s * (a[o] === b[o] ? (a.id < b.id ? -1 : 1) : (a[o] ?? '') < (b[o] ?? '') ? -1 : 1)) }
      return q.limit != null ? rows.slice(q.offset ?? 0, (q.offset ?? 0) + q.limit) : rows
    }
    return Promise.all((await this.store.select(t, q)).map(r => this.open(t, r)))
  }
  count(t: TableName, q: Query = {}) { return this.store.count(t, q) }
  /** Parcourt une grande table par lots, sans tout garder en mémoire. */
  async scan<N extends TableName>(t: N, q: Query, f: (r: Row<N>) => void, size = 400) { const o = { order: 'id', ...q }; for (let i = 0; ; i += size) { const b = await this.list(t, { ...o, limit: size, offset: i }); b.forEach(f); if (b.length < size) return } }
  naturalId(t: TableName, row: Record<string, any>) { const n = def(t).natural; if (!n) return null; if (!this.vault.idKey) throw new Error('Coffre fermé.'); return stableId(this.vault.idKey, [t, ...n.map(k => row[k])].join('|')) }
  async single<N extends TableName>(t: N): Promise<Row<N> | null> { return this.get(t, await this.naturalId(t, {})) }
  batch() { return new Batch(this) }
  async save<N extends TableName>(t: N, data: Partial<Data<N>>, id?: string): Promise<string> { const b = this.batch(); const i = await b.save(t, data, id); await b.commit(); return i }
  async remove(t: TableName, id: string) { const b = this.batch(); b.remove(t, id); await b.commit() }
}

type Intent = { t: TableName; id: string; data?: Record<string, any>; remove?: true; replace?: true }
/** Regroupe plusieurs écritures en une seule transaction (données + file de synchronisation). */
export class Batch {
  private items: Intent[] = []
  constructor(private repo: Repo) {}
  /** Crée ou modifie. Les colonnes absentes gardent leur valeur ; les valeurs par défaut s'appliquent à la création. */
  async save<N extends TableName>(t: N, data: Partial<Data<N>>, id?: string): Promise<string> { const i = id ?? (await this.repo.naturalId(t, data as any)) ?? crypto.randomUUID(); this.items.push({ t, id: i, data: data as any }); return i }
  replace(t: TableName, id: string, data: Record<string, any>) { this.items.push({ t, id, data, replace: true }) }
  remove(t: TableName, id: string) { this.items.push({ t, id, remove: true }) }
  get size() { return this.items.length }
  async commit() {
    if (!this.items.length) return
    const { repo } = this, touched = new Set<AnyTable>(['synchronization_queue'])
    await repo.mutex.run(async () => {
      const ops: Op[] = [], seen = new Map<string, Raw>()
      for (const it of this.items) {
        const key = `${it.t}:${it.id}`, cur: Raw | undefined = seen.get(key) ?? (await repo.store.get(it.t, it.id)), now = stamp()
        let raw: Raw
        if (it.remove) { if (!cur || cur.deleted) continue; raw = { ...cur, deleted: 1, updated_at: now, device: repo.device, sealed: null } } else {
          const live = cur && !cur.deleted && !it.replace, base: Record<string, any> = live ? await repo.open(it.t as 'tasks', cur) : {}
          if (!live) for (const [k, c] of Object.entries(def(it.t).cols)) if (c.def !== undefined) base[k] = c.def
          const row = { ...base, ...it.data }
          for (const [k, c] of Object.entries(def(it.t).cols)) if (row[k] == null && c.req && c.def !== undefined) row[k] = c.def
          const err = validate(it.t, row); if (Object.keys(err).length) throw new ValidationError(err, it.t)
          raw = { id: it.id, created_at: live ? cur.created_at : now, updated_at: now, deleted: 0, rev: cur?.rev ?? 0, device: repo.device, ...(await repo.seal(it.t, it.id, row)) } as Raw
        }
        seen.set(key, raw); touched.add(it.t); ops.push({ t: it.t, put: raw })
        const q = await repo.store.get('synchronization_queue', key)
        ops.push({ t: 'synchronization_queue', put: { id: key, table_name: it.t, record_id: it.id, queued_at: q?.queued_at ?? now, attempts: 0, blocked: q?.blocked ?? 0 } })
      }
      await repo.store.commit(ops)
    })
    this.items = []; repo.notify(touched); repo.onLocalChange()
  }
}
export const knownTable = (t: string): t is TableName => (TABLES as string[]).includes(t)
