import { beforeAll, describe, expect, it } from 'vitest'
import { device, PASS, PIN, server } from './helpers'
import { resolveConflict, SyncEngine, type Conflict } from '../src/core/sync'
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
const conflicts = (d: any) => d.store.select('synchronization_conflicts') as Promise<Conflict[]>
describe('synchronisation', () => {
  it('scénario complet : créations hors ligne sur les deux appareils, reconnexion, conflit, résolution', async () => {
    const { pc, ph, pcSync, phSync } = await pair()
    srv.net.down = true
    const a = await pc.repo.save('tasks', { title: 'Créée sur le PC' }), b = await ph.repo.save('tasks', { title: 'Créée sur l’iPhone' })
    await expect(pcSync.run()).rejects.toThrow('hors ligne'); expect(await pc.store.count('synchronization_queue')).toBe(1)
    srv.net.down = false
    await pcSync.run(); await phSync.run(); await pcSync.run()
    for (const d of [pc, ph]) { expect((await d.repo.list('tasks')).map(t => t.title).sort()).toEqual(['Créée sur l’iPhone', 'Créée sur le PC'].sort()); expect(await d.store.count('synchronization_queue')).toBe(0) }
    // Modification simultanée du même élément
    await pc.repo.save('tasks', { title: 'Version PC' }, a); await ph.repo.save('tasks', { title: 'Version iPhone' }, a)
    await pcSync.run(); const r = await phSync.run(); expect(r.conflicts).toBe(1)
    expect((await ph.repo.get('tasks', a))!.title).toBe('Version iPhone'); const [c] = await conflicts(ph); expect(JSON.parse(c.remote_row).title).toBe('Version PC')
    await phSync.run(); expect(await conflicts(ph)).toHaveLength(1); expect((await pc.repo.get('tasks', a))!.title).toBe('Version PC')
    await resolveConflict(ph.repo, c, 'local'); await phSync.run(); await pcSync.run()
    for (const d of [pc, ph]) { expect((await d.repo.get('tasks', a))!.title).toBe('Version iPhone'); expect(await conflicts(d)).toHaveLength(0) }
    void b
  })
  it('« garder les deux » et « garder l’autre version » ne perdent rien', async () => {
    const { pc, ph, pcSync, phSync } = await pair(), id = await pc.repo.save('victories', { date: '2027-01-01', title: 'Base' }); await pcSync.run(); await phSync.run()
    await pc.repo.save('victories', { title: 'PC' }, id); await ph.repo.save('victories', { title: 'Tel' }, id); await pcSync.run(); await phSync.run()
    await resolveConflict(ph.repo, (await conflicts(ph))[0], 'both'); await phSync.run(); await pcSync.run(); for (const d of [pc, ph]) expect((await d.repo.list('victories')).map(v => v.title).sort()).toEqual(['PC', 'Tel'])
    await pc.repo.remove('victories', id); await ph.repo.save('victories', { title: 'Tel2' }, id); await pcSync.run(); await phSync.run(); expect((await conflicts(ph)).length).toBe(1)
    await resolveConflict(ph.repo, (await conflicts(ph))[0], 'remote'); expect(await ph.repo.get('victories', id)).toBeNull()
  })
  it('même prière notée des deux côtés : pas de doublon, pas de faux conflit', async () => {
    const { pc, ph, pcSync, phSync } = await pair(), p = { date: '2027-01-01', prayer: 'fajr', status: 'a_lheure' } as const
    await pc.repo.save('prayer_records', p); await ph.repo.save('prayer_records', p); await pcSync.run(); const r = await phSync.run(); await pcSync.run(); expect(r.conflicts).toBe(0)
    for (const d of [pc, ph]) { expect(await d.repo.count('prayer_records')).toBe(1); expect(await d.store.count('synchronization_queue')).toBe(0) }
  })
  it('reprend après une réponse perdue et après un redémarrage, sans doublon ni conflit', async () => {
    const { uid, pc, ph, phSync, pcSync } = await pair(); await pc.repo.save('tasks', { title: 'Envoyée une fois' }); srv.net.dropReply = true
    await expect(pcSync.run()).rejects.toThrow('réponse perdue'); expect(await pc.store.count('synchronization_queue')).toBe(1)
    const re = await device('sqlite', pc.store); await re.vault.unlock(PASS); const r = await new SyncEngine(re.repo, srv.remote(uid)).run(); expect(r.conflicts).toBe(0); expect(await re.store.count('synchronization_queue')).toBe(0)
    await phSync.run(); expect(await ph.repo.count('tasks')).toBe(1)
  })
  it('garde une modification faite pendant l’envoi', async () => {
    const { uid, pc, ph, phSync } = await pair(), id = await pc.repo.save('tasks', { title: 'v1' }), base = srv.remote(uid); let once = true
    await new SyncEngine(pc.repo, { ...base, push: async i => { const r = await base.push(i); if (once) { once = false; await pc.repo.save('tasks', { title: 'v2' }, id) } return r } }).run()
    expect((await pc.repo.get('tasks', id))!.title).toBe('v2'); await phSync.run(); expect((await ph.repo.get('tasks', id))!.title).toBe('v2')
  })
  it('un PIN oublié puis remplacé ne revient jamais depuis l’autre appareil', async () => {
    const { pc, ph, pcSync, phSync } = await pair(true), old = pc.vault.envelope!.priv!.id
    // Changement des deux côtés : le téléphone change le PIN, le PC efface la section et en crée une nouvelle.
    await ph.vault.changePin(PIN, '111222'); await phSync.run(); await pc.vault.forgetPin(); await pcSync.run(); expect(pc.vault.hasPin).toBe(false)
    await phSync.run(); expect(ph.vault.hasPin).toBe(false); expect(ph.vault.isPrivateOpen).toBe(false)
    await pc.vault.createPin('333444'); await pcSync.run(); await phSync.run(); expect(ph.vault.envelope!.priv!.id).not.toBe(old); await ph.vault.unlockPrivate('333444'); expect(ph.vault.isPrivateOpen).toBe(true)
  })
  it('synchronise plus d’une page', async () => {
    const { pc, ph, pcSync, phSync } = await pair(), b = pc.repo.batch(); for (let i = 0; i < 450; i++) await b.save('vocabulary', { word: 'w' + i, translation: 't', added_on: '2027-01-01', due_date: '2027-01-01' }); await b.commit()
    await pcSync.run(); await phSync.run(); expect(await ph.repo.count('vocabulary')).toBe(450)
  })
  it('section privée : le serveur ne voit rien, le téléphone l’ouvre avec le PIN', async () => {
    const { uid, pc, ph, pcSync, phSync } = await pair(true), id = await pc.repo.save('recovery_notes', { date: '2027-03-01', feeling: 'texte-tres-prive' }); pc.vault.lockPrivate(); await pcSync.run()
    const all = JSON.stringify((await srv.pg.query('select * from sync_records where user_id = $1', [uid])).rows) + JSON.stringify((await srv.pg.query('select * from vault_envelopes where user_id = $1', [uid])).rows)
    for (const s of ['texte-tres-prive', 'recovery_notes', '2027-03-01', PASS, PIN]) expect(all).not.toContain(s)
    await phSync.run(); await expect(ph.repo.get('recovery_notes', id)).rejects.toThrow(); await ph.vault.unlockPrivate(PIN); expect((await ph.repo.get('recovery_notes', id))!.feeling).toBe('texte-tres-prive')
  })
  it('le changement de mot de passe arrive sur l’autre appareil', async () => {
    const { pc, ph, pcSync, phSync } = await pair(); await pc.vault.changePassword(PASS, 'nouveau secret'); await pcSync.run(); await phSync.run(); ph.vault.lock(); await ph.vault.unlock('nouveau secret'); expect(ph.vault.isOpen).toBe(true)
  })
  it('refuse un compte qui contient un autre coffre', async () => { const { uid } = await pair(), x = await device(); await x.vault.create(PASS); await expect(new SyncEngine(x.repo, srv.remote(uid)).run()).rejects.toThrow('autre coffre') })
  it('un compte n’accède jamais aux données d’un autre, ni sans connexion', async () => {
    const { uid, pc, pcSync } = await pair(); await pc.repo.save('tasks', { title: 'x' }); await pcSync.run(); const other = await srv.user()
    expect(await srv.remote(other).pull(0, 100)).toEqual([]); expect(await srv.remote(other).getEnvelope()).toBeNull()
    expect(await srv.as(other, async tx => (await tx.query('select * from public.sync_records')).rows.length)).toBe(0)
    await expect(srv.as(uid, tx => tx.query('delete from public.sync_records'))).rejects.toThrow('permission denied'); await expect(srv.as(null, tx => tx.query('select public.pull_records(0,1)'))).rejects.toThrow('permission denied')
  })
})
