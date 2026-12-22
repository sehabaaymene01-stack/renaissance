import { LOCAL, TABLES, clearCols, def } from '../schema'
import { isLocal, pk, type AnyTable, type Op, type Query, type Store } from './types'

export interface SqlDriver { query(sql: string, params: any[]): Promise<any[]>; batch(stmts: [string, any[]][]): Promise<void> }
const cols = (t: AnyTable): string[] => isLocal(t) ? [...LOCAL[t]] : ['id', 'created_at', 'updated_at', 'deleted', 'rev', 'device', 'sealed', ...clearCols(t)]
const tagCols = new Map<string, string[]>(TABLES.map(t => [t, clearCols(t).filter(c => def(t).cols[c].kind === 'tags')]))

/** Même contrat qu'IndexedDB, au-dessus de SQLite. Les noms viennent du schéma, les valeurs sont toujours paramétrées. */
export class SqliteStore implements Store {
  constructor(private db: SqlDriver) {}
  private col(t: AnyTable, c: string) { if (!cols(t).includes(c)) throw new Error(`Colonne inconnue : ${t}.${c}`); return `"${c}"` }
  private where(t: AnyTable, q: Query): [string, any[]] {
    const w: string[] = [], p: any[] = []
    if (!isLocal(t) && !q.withDeleted) w.push('deleted = 0')
    for (const [k, v] of Object.entries(q.eq ?? {})) { w.push(`${this.col(t, k)} = ?`); p.push(v) }
    if (q.range?.from != null) { w.push(`${this.col(t, q.range.col)} >= ?`); p.push(q.range.from) }
    if (q.range?.to != null) { w.push(`${this.col(t, q.range.col)} <= ?`); p.push(q.range.to) }
    return [w.length ? ` WHERE ${w.join(' AND ')}` : '', p]
  }
  private out(t: AnyTable, r: any) { for (const c of tagCols.get(t) ?? []) if (typeof r[c] === 'string') r[c] = JSON.parse(r[c]); return r }
  async get(t: AnyTable, id: string) { const r = await this.db.query(`SELECT * FROM "${t}" WHERE "${pk(t)}" = ?`, [id]); return r[0] && this.out(t, r[0]) }
  async select(t: AnyTable, q: Query = {}) {
    const [w, p] = this.where(t, q); const d = q.desc ? ' DESC' : ''
    let s = `SELECT * FROM "${t}"${w}`
    if (q.order) s += ` ORDER BY ${this.col(t, q.order)}${d}, "${pk(t)}"${d}`
    if (q.limit != null) { s += ' LIMIT ? OFFSET ?'; p.push(q.limit, q.offset ?? 0) }
    return (await this.db.query(s, p)).map(r => this.out(t, r))
  }
  async count(t: AnyTable, q: Query = {}) { const [w, p] = this.where(t, q); return Number((await this.db.query(`SELECT COUNT(*) AS n FROM "${t}"${w}`, p))[0].n) }
  async commit(ops: Op[]) {
    if (!ops.length) return
    await this.db.batch(ops.map((o): [string, any[]] => {
      if ('del' in o) return [`DELETE FROM "${o.t}" WHERE "${pk(o.t)}" = ?`, [o.del]]
      const c = cols(o.t).filter(k => o.put[k] !== undefined)
      return [`INSERT OR REPLACE INTO "${o.t}" (${c.map(k => `"${k}"`).join(',')}) VALUES (${c.map(() => '?').join(',')})`, c.map(k => Array.isArray(o.put[k]) ? JSON.stringify(o.put[k]) : o.put[k])]
    }))
  }
  async wipe() { await this.db.batch([...TABLES, ...Object.keys(LOCAL)].map((t): [string, any[]] => [`DELETE FROM "${t}"`, []])) }
}
