import { beforeAll, describe, expect, it } from 'vitest'
import { device, PASS, server } from './helpers'
import { SyncEngine } from '../src/core/sync'
import { createBackup, parseBackup, restoreBackup, restoreFresh } from '../src/core/backup'
import { openIdb } from '../src/core/store/idb'
import { kneeRatio } from '../src/core/logic/life'
import { CITIES, GOALS } from '../src/data/content'
import { validate } from '../src/core/validate'
let srv: Awaited<ReturnType<typeof server>>
beforeAll(async () => { srv = await server() })
/** Remet une ligne dans l'état où la version 1 l'écrivait. */
async function old(d: Awaited<ReturnType<typeof device>>) { const id = await d.repo.save('businesses', { name: 'Atelier', kind: 'principal', initial_capital: 500 }); await d.store.commit([{ t: 'businesses', put: { ...(await d.store.get('businesses', id)), kind: 'ancien' } }]); return id }
describe('reprise des données de la version 1', () => {
  it('sauvegarde ancienne, sur un appareil neuf puis sur place', async () => {
    const a = await device('indexeddb'); await a.vault.create(PASS); const id = await old(a), f = await parseBackup((await createBackup(a.repo)).text); f.schema = 1
    const n = await device('sqlite'); await restoreFresh(n.repo, f, PASS); expect(await n.repo.get('businesses', id)).toMatchObject({ name: 'Atelier', kind: 'principal', initial_capital: 500 })
    await n.repo.remove('businesses', id); await restoreBackup(n.repo, f); expect(await n.repo.get('businesses', id)).toMatchObject({ name: 'Atelier', kind: 'principal' })
  })
  it('élément reçu d’un appareil pas encore mis à jour', async () => {
    const uid = await srv.user(), a = await device('indexeddb'); await a.vault.create(PASS); const id = await old(a); await new SyncEngine(a.repo, srv.remote(uid)).run()
    const b = await device('sqlite'), env = await srv.remote(uid).getEnvelope(); await b.vault.adopt(env!.data, PASS); await b.repo.setMeta('envelope_rev', env!.rev); await new SyncEngine(b.repo, srv.remote(uid)).run()
    expect(await b.repo.get('businesses', id)).toMatchObject({ name: 'Atelier', kind: 'principal' })
  })
  it('base du navigateur', async () => {
    await new Promise<void>((ok, ko) => { const r = indexedDB.open('v1', 1); r.onupgradeneeded = () => { const s = r.result.createObjectStore('businesses', { keyPath: 'id' }); s.put({ id: 'a', kind: 'ancien', sealed: 'x', rev: 3, deleted: 0 }); s.put({ id: 'b', kind: 'second', sealed: 'y', rev: 4, deleted: 0 }) }; r.onsuccess = () => { r.result.close(); ok() }; r.onerror = () => ko(r.error) })
    const s = await openIdb('v1'); expect(await s.select('businesses', { order: 'id' })).toEqual([{ id: 'a', kind: 'principal', sealed: 'x', rev: 3, deleted: 0 }, { id: 'b', kind: 'second', sealed: 'y', rev: 4, deleted: 0 }]); expect(await s.count('tasks')).toBe(0)
  })
})
describe('contenu neutre', () => {
  it('le côté du genou est choisi par la personne', () => { expect(kneeRatio(null, 8, 10)).toBe(80); expect(kneeRatio('droit', 8, 10)).toBe(80); expect(kneeRatio('gauche', 8, 4)).toBe(50) })
  it('objectifs proposés valides et villes plausibles', () => {
    for (const g of GOALS) expect(validate('goals', { kind: 'mesurable', auto: 'non', start_date: '2027-01-01', deadline: '2027-12-31', status: 'actif', position: 0, ...g })).toEqual({})
    for (const [n, lat, lng] of CITIES) { expect(lat, n).toBeGreaterThan(18); expect(lat, n).toBeLessThan(38); expect(lng, n).toBeGreaterThan(-9); expect(lng, n).toBeLessThan(12) }
  })
})
