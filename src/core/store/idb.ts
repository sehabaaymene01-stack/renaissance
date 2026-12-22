import { LOCAL, SCHEMA_VERSION, TABLES, def, indexes, upgradeRow } from '../schema'
import { isLocal, pk, type AnyTable, type Op, type Query, type Store } from './types'

const done = <T,>(r: IDBRequest<T>) => new Promise<T>((ok, ko) => { r.onsuccess = () => ok(r.result); r.onerror = () => ko(r.error) })
const cmp = (a: any, b: any) => a === b ? 0 : a == null ? -1 : b == null ? 1 : a < b ? -1 : 1

export async function openIdb(name = 'renaissance-2027'): Promise<IdbStore> {
  const req = indexedDB.open(name, SCHEMA_VERSION)
  req.onupgradeneeded = e => {
    // Migration additive : crée les tables et index manquants sans jamais toucher aux données existantes.
    const db = req.result, tx = req.transaction!
    for (const t of [...TABLES, ...Object.keys(LOCAL)] as AnyTable[]) {
      const s = db.objectStoreNames.contains(t) ? tx.objectStore(t) : db.createObjectStore(t, { keyPath: pk(t) })
      if (!isLocal(t)) for (const i of indexes(t)) if (!s.indexNames.contains(i)) s.createIndex(i, i)
    }
    if (e.oldVersion === 1) { const c = tx.objectStore('businesses').openCursor(); c.onsuccess = () => { const cur = c.result; if (cur) { cur.update(upgradeRow('businesses', cur.value)); cur.continue() } } }
  }
  const db = await done(req)
  db.onversionchange = () => db.close()
  return new IdbStore(db)
}

export class IdbStore implements Store {
  constructor(private db: IDBDatabase) {}
  get(t: AnyTable, id: string) { return done(this.db.transaction(t).objectStore(t).get(id)) }
  private match(t: AnyTable, q: Query) {
    const eq = Object.entries(q.eq ?? {}), r = q.range
    return (x: any) => (isLocal(t) || q.withDeleted || !x.deleted) && eq.every(([k, v]) => x[k] === v) && (!r || (x[r.col] != null && (r.from == null || x[r.col] >= r.from) && (r.to == null || x[r.col] <= r.to)))
  }
  private source(t: AnyTable, q: Query): { src: IDBObjectStore | IDBIndex; key?: IDBKeyRange; on?: string } {
    const s = this.db.transaction(t).objectStore(t), has = (c: string) => s.indexNames.contains(c)
    if (q.range && has(q.range.col)) { const { from, to, col } = q.range; return { src: s.index(col), on: col, key: from != null && to != null ? IDBKeyRange.bound(from, to) : from != null ? IDBKeyRange.lowerBound(from) : to != null ? IDBKeyRange.upperBound(to) : undefined } }
    for (const [k, v] of Object.entries(q.eq ?? {})) if (has(k)) return { src: s.index(k), key: IDBKeyRange.only(v) }
    // Un index ignore les valeurs vides : on ne trie par index que si la colonne est obligatoire.
    if (q.order && has(q.order) && !isLocal(t) && def(t).cols[q.order]?.req) return { src: s.index(q.order), on: q.order }
    return { src: s }
  }
  async select(t: AnyTable, q: Query = {}) {
    const { src, key, on } = this.source(t, q), ok = this.match(t, q), off = q.offset ?? 0
    if (q.limit != null && (!q.order || q.order === on)) {
      // Pagination par curseur : on ne charge que la page demandée.
      return new Promise<any[]>((res, rej) => {
        const out: any[] = []; let skip = off
        const c = src.openCursor(key, q.desc ? 'prev' : 'next')
        c.onerror = () => rej(c.error)
        c.onsuccess = () => { const cur = c.result; if (!cur || out.length >= q.limit!) return res(out); if (ok(cur.value)) { if (skip > 0) skip--; else out.push(cur.value) } cur.continue() }
      })
    }
    let rows = ((await done(src.getAll(key) as IDBRequest<any[]>)) as any[]).filter(ok)
    if (q.order) { const o = q.order, k = pk(t), s = q.desc ? -1 : 1; rows.sort((a, b) => s * (cmp(a[o], b[o]) || cmp(a[k], b[k]))) }
    if (q.limit != null) rows = rows.slice(off, off + q.limit)
    return rows
  }
  async count(t: AnyTable, q: Query = {}) { const { src, key } = this.source(t, q); return ((await done(src.getAll(key) as IDBRequest<any[]>)) as any[]).filter(this.match(t, q)).length }
  commit(ops: Op[]) {
    if (!ops.length) return Promise.resolve()
    return new Promise<void>((ok, ko) => {
      const tx = this.db.transaction([...new Set(ops.map(o => o.t))], 'readwrite', { durability: 'strict' })
      tx.oncomplete = () => ok(); tx.onerror = tx.onabort = () => ko(tx.error ?? new Error('Écriture annulée'))
      try { for (const o of ops) { const s = tx.objectStore(o.t); 'del' in o ? s.delete(o.del) : s.put(o.put) } } catch (e) { tx.abort(); ko(e) }
    })
  }
  wipe() { const all = [...this.db.objectStoreNames]; return new Promise<void>((ok, ko) => { const tx = this.db.transaction(all, 'readwrite'); for (const n of all) tx.objectStore(n).clear(); tx.oncomplete = () => ok(); tx.onerror = () => ko(tx.error) }) }
  close() { this.db.close() }
}
