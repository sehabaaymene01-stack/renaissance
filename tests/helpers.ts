import 'fake-indexeddb/auto'
import { DatabaseSync } from 'node:sqlite'
import { readdirSync, readFileSync } from 'node:fs'
import { PGlite } from '@electric-sql/pglite'
import { openIdb } from '../src/core/store/idb'
import { SqliteStore, type SqlDriver } from '../src/core/store/sqlite'
import type { Store } from '../src/core/store/types'
import { Vault } from '../src/core/vault'
import { Repo } from '../src/core/repo'
import type { Remote } from '../src/core/sync'
export function sqliteDriver(path = ':memory:'): SqlDriver & { raw: DatabaseSync } {
  const db = new DatabaseSync(path)
  // Mêmes fichiers de migration que l'application Windows.
  const v = (db.prepare('PRAGMA user_version').get() as any).user_version as number
  readdirSync('src-tauri/migrations').sort().forEach((f, i) => { if (i >= v) { db.exec(readFileSync('src-tauri/migrations/' + f, 'utf8')); db.exec(`PRAGMA user_version = ${i + 1}`) } })
  db.exec('PRAGMA foreign_keys = OFF')
  return { raw: db, async query(s, p) { return db.prepare(s).all(...p) as any[] }, async batch(st) { db.exec('BEGIN'); try { for (const [s, p] of st) db.prepare(s).run(...p); db.exec('COMMIT') } catch (e) { db.exec('ROLLBACK'); throw e } } }
}
let n = 0
export const stores: Record<string, () => Promise<Store>> = { sqlite: async () => new SqliteStore(sqliteDriver()), indexeddb: () => openIdb('t' + ++n) }
export async function device(kind: 'sqlite' | 'indexeddb' = 'sqlite', store?: Store) { const s = store ?? (await stores[kind]()), vault = new Vault(s), repo = new Repo(s, vault); await vault.load(); await repo.init(); return { store: s, vault, repo } }
export const PASS = 'mot de passe de test', PIN = '246810'

/** Vrai PostgreSQL (WebAssembly) exécutant la vraie migration Supabase, avec un schéma `auth` minimal. */
export async function server() {
  const pg = new PGlite()
  await pg.exec(`create role anon; create role authenticated; create schema auth; create table auth.users(id uuid primary key);
    create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('test.uid', true), '')::uuid $$;
    grant usage on schema auth to anon, authenticated; grant execute on function auth.uid() to anon, authenticated;`)
  await pg.exec(readFileSync('supabase/migrations/0001_sync.sql', 'utf8'))
  const as = <T,>(uid: string | null, f: (tx: any) => Promise<T>) => pg.transaction(async tx => { await tx.exec(`select set_config('test.uid', '${uid ?? ''}', true); set local role ${uid ? 'authenticated' : 'anon'};`); return f(tx) }) as Promise<T>
  const net = { down: false, dropReply: false, pushed: 0 }
  const remote = (uid: string): Remote => {
    const rpc = async (sql: string, p: any[], write = false) => { if (net.down) throw new Error('hors ligne'); const r = await as(uid, async tx => (await tx.query(`select ${sql} as r`, p)).rows[0].r); if (write && net.dropReply) { net.dropReply = false; throw new Error('réponse perdue') } return r }
    return { push: i => { net.pushed += i.length; return rpc('public.push_records($1::jsonb)', [JSON.stringify(i)], true) }, pull: (a, m) => rpc('public.pull_records($1,$2)', [a, m]), getEnvelope: async () => (await rpc('public.get_envelope()', [])) ?? null, putEnvelope: (d, b) => rpc('public.put_envelope($1::jsonb,$2)', [JSON.stringify(d), b]) }
  }
  const user = async () => { const id = crypto.randomUUID(); await pg.query('insert into auth.users values ($1)', [id]); return id }
  return { pg, as, net, remote, user }
}
