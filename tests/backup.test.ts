import { beforeAll, describe, expect, it } from 'vitest'
import { device, PASS, PIN, server } from './helpers'
import { SyncEngine } from '../src/core/sync'
import { createBackup, openBackup, parseBackup, restoreFresh, restoreBackup, restoreInto, toCsv, exportJson } from '../src/core/backup'
let srv: Awaited<ReturnType<typeof server>>
beforeAll(async () => { srv = await server() })
/** Un PC (SQLite) et un iPhone (IndexedDB) reliés au même compte. */
async function pair(pin = false) {
  const uid = await srv.user(), pc = await device('sqlite'); await pc.vault.create(PASS); if (pin) await pc.vault.createPin(PIN)
  const pcSync = new SyncEngine(pc.repo, srv.remote(uid)); await pcSync.run()
  const ph = await device('indexeddb'), env = await srv.remote(uid).getEnvelope(); await ph.vault.adopt(env!.data, PASS); await ph.repo.setMeta('envelope_rev', env!.rev)
  const phSync = new SyncEngine(ph.repo, srv.remote(uid)); await phSync.run()
  return { uid, pc, ph, pcSync, phSync }
}
describe('sauvegardes et exports', () => {
  it('sauvegarde chiffrée, vérifiée, restaurée sur place puis synchronisée', async () => {
    const { pc, ph, pcSync, phSync } = await pair(true), id = await pc.repo.save('journal_entries', { date: '2027-01-01', free: 'avant' }), gone = await pc.repo.save('tasks', { title: 'supprimée ensuite' }); await pcSync.run(); await phSync.run()
    const { text, file } = await createBackup(pc.repo); expect(text).not.toContain('avant'); expect(text).not.toContain('supprimée ensuite'); await openBackup(pc.repo, file)
    await pc.repo.save('journal_entries', { free: 'après' }, id); await pc.repo.remove('tasks', gone); const extra = await pc.repo.save('tasks', { title: 'en trop' }); await pcSync.run()
    await restoreInto(pc.repo, await openBackup(pc.repo, await parseBackup(text))); expect((await pc.repo.get('journal_entries', id))!.free).toBe('avant'); expect(await pc.repo.get('tasks', gone)).not.toBeNull(); expect(await pc.repo.get('tasks', extra)).toBeNull()
    await pcSync.run(); await phSync.run(); expect((await ph.repo.get('journal_entries', id))!.free).toBe('avant'); expect(await ph.repo.get('tasks', extra)).toBeNull()
  })
  it('restaure sur un appareil neuf et détecte un fichier abîmé', async () => {
    const a = await device(); await a.vault.create(PASS); await a.vault.createPin(PIN); await a.repo.save('recovery_reasons', { body: 'raison' }); await a.repo.save('books', { title: 'B' }); const { text } = await createBackup(a.repo)
    const n = await device('indexeddb'); await expect(restoreFresh(n.repo, await parseBackup(text), 'faux')).rejects.toThrow(); await restoreFresh(n.repo, await parseBackup(text), PASS); expect((await n.repo.list('books'))[0].title).toBe('B')
    await n.vault.unlockPrivate(PIN); expect((await n.repo.list('recovery_reasons'))[0].body).toBe('raison')
    const f = JSON.parse(text); f.data = 'AAAA' + f.data.slice(4); await expect(parseBackup(JSON.stringify(f))).rejects.toThrow('abîmée'); await expect(parseBackup('{}')).rejects.toThrow('n’est pas')
  })
  it('restaure la section privée après un PIN effacé, sans casser une nouvelle section', async () => {
    const a = await device(); await a.vault.create(PASS); await a.vault.createPin(PIN); const id = await a.repo.save('recovery_reasons', { body: 'raison' }), { text } = await createBackup(a.repo), f = await parseBackup(text)
    const wipe = async () => { const b = a.repo.batch(); for (const r of await a.store.select('recovery_reasons')) b.remove('recovery_reasons', r.id); await b.commit(); await a.vault.forgetPin() }
    await wipe(); expect((await restoreBackup(a.repo, f)).privateKept).toBe(false); await a.vault.unlockPrivate(PIN); expect((await a.repo.get('recovery_reasons', id))!.body).toBe('raison')
    await wipe(); await a.vault.createPin('999888'); await a.repo.save('recovery_reasons', { body: 'nouvelle' }); expect((await restoreBackup(a.repo, f)).privateKept).toBe(true); expect((await a.repo.list('recovery_reasons')).map(r => r.body)).toEqual(['nouvelle'])
  })
  it('exporte CSV et JSON sans la section privée verrouillée', async () => {
    const a = await device(); await a.vault.create(PASS); await a.vault.createPin(PIN); await a.repo.save('recovery_reasons', { body: 'ma-raison' }); const cat = await a.repo.save('expense_categories', { name: 'Sport' }); await a.repo.save('personal_expenses', { date: '2027-01-05', amount: 250050, category_id: cat, note: '=1+1; "test"' })
    const csv = toCsv('personal_expenses', await a.repo.list('personal_expenses'), () => 'Sport'); expect(csv).toContain('2500,50'); expect(csv).toContain(`"'=1+1; ""test"""`); expect(csv).toContain('Espèces')
    a.vault.lockPrivate(); const j = await exportJson(a.repo); expect(j).not.toContain('ma-raison'); expect(JSON.parse(j).tables.recovery_reasons).toBeUndefined(); await a.vault.unlockPrivate(PIN); expect(await exportJson(a.repo)).toContain('ma-raison')
  })
})
