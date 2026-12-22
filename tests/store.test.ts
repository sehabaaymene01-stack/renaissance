import { describe, expect, it } from 'vitest'
import { readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { device, PASS, sqliteDriver, stores } from './helpers'
import { SqliteStore } from '../src/core/store/sqlite'
import { openIdb } from '../src/core/store/idb'
import { TABLES, clearCols } from '../src/core/schema'
import { sql } from '../scripts/gen-migration'

it('la migration SQLite correspond au schéma partagé', async () => {
  expect(readFileSync('src-tauri/migrations/0001_initial.sql', 'utf8')).toBe(sql())
  const d = sqliteDriver(); for (const t of TABLES) { const c = (await d.query(`select name from pragma_table_info('${t}')`, [])).map(x => x.name); for (const k of clearCols(t)) expect(c, t).toContain(k) }
})
describe.each(Object.keys(stores))('stockage %s', kind => {
  it('crée, modifie, supprime, filtre, trie et pagine', async () => {
    const { vault, repo, store } = await device(kind as any); await vault.create(PASS)
    for (let i = 1; i <= 25; i++) await repo.save('tasks', { title: 'T' + i, date: `2027-01-${String(i).padStart(2, '0')}`, is_top: i % 5 ? 0 : 1 })
    await repo.save('tasks', { title: 'Sans date' })
    expect(await repo.count('tasks')).toBe(26); expect((await repo.list('tasks', { order: 'date' })).length).toBe(26)
    const p2 = await repo.list('tasks', { range: { col: 'date', from: '2027-01-01' }, order: 'date', limit: 10, offset: 10 }); expect(p2.map(t => t.title)).toEqual(Array.from({ length: 10 }, (_, i) => 'T' + (i + 11)))
    expect((await repo.list('tasks', { range: { col: 'date', from: '2027-01-05', to: '2027-01-10' }, eq: { is_top: 1 }, order: 'date', desc: true })).map(t => t.title)).toEqual(['T10', 'T5'])
    const t = p2[0]; await repo.save('tasks', { status: 'fait' }, t.id); expect(await repo.get('tasks', t.id)).toMatchObject({ title: 'T11', status: 'fait', priority: '2' })
    await repo.remove('tasks', t.id); expect(await repo.get('tasks', t.id)).toBeNull(); expect(await repo.count('tasks')).toBe(25)
    expect((await store.get('tasks', t.id)).deleted).toBe(1); expect(await store.count('synchronization_queue')).toBe(26)
    await repo.save('routines', { name: 'R', kind: 'matin' }); await repo.save('workouts', { name: 'P', weekdays: ['1', '3'] }); expect((await repo.list('workouts'))[0].weekdays).toEqual(['1', '3'])
  })
  it('refuse les données invalides et annule tout le lot', async () => {
    const { vault, repo } = await device(kind as any); await vault.create(PASS); const b = repo.batch()
    await b.save('tasks', { title: 'Valide' }); await b.save('tasks', { title: '' }); await expect(b.commit()).rejects.toThrow('obligatoire'); expect(await repo.count('tasks')).toBe(0)
    await expect(repo.save('personal_expenses', { date: '2027-02-30', amount: 1, category_id: 'x' })).rejects.toThrow('Date invalide')
    await expect(repo.save('personal_expenses', { date: '2027-02-20', amount: -5, category_id: 'x' })).rejects.toThrow('minimum')
  })
  it('une clé naturelle évite les doublons', async () => {
    const { vault, repo } = await device(kind as any); await vault.create(PASS)
    await repo.save('prayer_records', { date: '2027-01-01', prayer: 'fajr', status: 'manquee' }); await repo.save('prayer_records', { date: '2027-01-01', prayer: 'fajr', status: 'a_lheure' })
    expect((await repo.list('prayer_records')).map(r => r.status)).toEqual(['a_lheure'])
  })
})
it('les données survivent au redémarrage (SQLite et IndexedDB)', async () => {
  const f = join(tmpdir(), `rena-${crypto.randomUUID()}.db`), d1 = sqliteDriver(f), a = await device('sqlite', new SqliteStore(d1)); await a.vault.create(PASS); await a.repo.save('books', { title: 'Livre' }); d1.raw.close()
  const d2 = sqliteDriver(f), b = await device('sqlite', new SqliteStore(d2)); await b.vault.unlock(PASS); expect((await b.repo.list('books'))[0].title).toBe('Livre'); expect(await b.store.count('synchronization_queue')).toBe(1); d2.raw.close(); rmSync(f)
  const s1 = await openIdb('persist'), c = await device('indexeddb', s1); await c.vault.create(PASS); await c.repo.save('books', { title: 'Mobile' }); s1.close()
  const e = await device('indexeddb', await openIdb('persist')); await e.vault.unlock(PASS); expect((await e.repo.list('books'))[0].title).toBe('Mobile'); expect(await e.store.count('synchronization_queue')).toBe(1); expect(e.repo.device).toBe(c.repo.device)
})
