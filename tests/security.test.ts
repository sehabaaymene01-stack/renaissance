import { describe, expect, it, vi } from 'vitest'
import { device, PASS, PIN, sqliteDriver } from './helpers'
import { SqliteStore } from '../src/core/store/sqlite'
import { FREE_TRIES, LockedOut, WrongSecret } from '../src/core/vault'
import { PrivateLocked } from '../src/core/repo'
import { decText, encText, aesKey, rand } from '../src/core/crypto'

describe('mot de passe principal', () => {
  it('ouvre avec le bon mot de passe, refuse le mauvais, et n’enregistre aucun secret', async () => {
    const drv = sqliteDriver(), a = await device('sqlite', new SqliteStore(drv)), code = await a.vault.create(PASS); await a.vault.createPin(PIN)
    const dump = JSON.stringify(await drv.query('select * from meta', []))
    for (const s of [PASS, PIN, code, code.replaceAll('-', '')]) expect(dump).not.toContain(s)
    expect(dump).toContain('"m\\":65536') // Argon2id, 64 Mio
    const b = await device('sqlite', new SqliteStore(drv)); expect(b.vault.isOpen).toBe(false)
    await expect(b.vault.unlock('mauvais')).rejects.toBeInstanceOf(WrongSecret); expect(b.vault.isOpen).toBe(false)
    await b.vault.unlock(PASS); expect(b.vault.isOpen).toBe(true); expect(b.vault.isPrivateOpen).toBe(false)
  })
  it('change et réinitialise le mot de passe sans perdre les données', async () => {
    const { vault, repo } = await device(), code = await vault.create(PASS); const id = await repo.save('journal_entries', { date: '2027-01-02', free: 'secret' })
    await vault.changePassword(PASS, 'nouveau mot'); vault.lock()
    await expect(vault.unlock(PASS)).rejects.toThrow(); await vault.unlock('nouveau mot'); expect((await repo.get('journal_entries', id))!.free).toBe('secret')
    vault.lock(); await vault.resetPassword(code.toLowerCase(), 'encore un autre'); expect((await repo.get('journal_entries', id))!.free).toBe('secret')
  })
  it('bloque après plusieurs essais, même après redémarrage, puis autorise de nouveau', async () => {
    const { store, vault } = await device(); await vault.create(PASS); vault.lock()
    for (let i = 1; i < FREE_TRIES; i++) await expect(vault.unlock('x' + i)).rejects.toBeInstanceOf(WrongSecret)
    await expect(vault.unlock('dernier')).rejects.toBeInstanceOf(LockedOut)
    const again = await device('sqlite', store); await expect(again.vault.unlock(PASS)).rejects.toBeInstanceOf(LockedOut)
    vi.spyOn(Date, 'now').mockReturnValue(Date.now() + 31_000); await again.vault.unlock(PASS); vi.restoreAllMocks(); expect(again.vault.isOpen).toBe(true)
  })
})
describe('section privée', () => {
  it('reste illisible sans le PIN, même coffre ouvert', async () => {
    const drv = sqliteDriver(), { vault, repo } = await device('sqlite', new SqliteStore(drv)); await vault.create(PASS); await vault.createPin(PIN)
    const id = await repo.save('recovery_records', { date: '2027-02-03', status: 'propre', note: 'phrase-intime' })
    vault.lockPrivate(); await expect(repo.get('recovery_records', id)).rejects.toBeInstanceOf(PrivateLocked); await expect(repo.list('recovery_records')).rejects.toBeInstanceOf(PrivateLocked)
    const raw = JSON.stringify(await drv.query('select * from recovery_records', [])); for (const s of ['phrase-intime', '2027-02-03', 'propre']) expect(raw).not.toContain(s)
    // La clé du coffre seule ne déchiffre pas la section privée.
    const row = await repo.store.get('recovery_records', id); await expect(decText(vault.dek!, row.sealed, `recovery_records|${id}`)).rejects.toThrow()
    await expect(vault.unlockPrivate('000000')).rejects.toBeInstanceOf(WrongSecret); await vault.unlockPrivate(PIN); expect((await repo.get('recovery_records', id))!.note).toBe('phrase-intime')
  })
  it('change le PIN, accepte le code de secours et limite les essais', async () => {
    const { vault, repo } = await device(); await vault.create(PASS); const code = await vault.createPin(PIN); const id = await repo.save('recovery_reasons', { body: 'ma raison' })
    await vault.changePin(PIN, '135791'); vault.lockPrivate(); await expect(vault.unlockPrivate(PIN)).rejects.toThrow(); await vault.unlockPrivate('135791')
    vault.lockPrivate(); await vault.changePin(code, '998877', true); expect((await repo.get('recovery_reasons', id))!.body).toBe('ma raison'); vault.lockPrivate()
    for (let i = 1; i < FREE_TRIES; i++) await expect(vault.unlockPrivate('11111' + i)).rejects.toBeInstanceOf(WrongSecret)
    await expect(vault.unlockPrivate('998877x')).rejects.toBeInstanceOf(LockedOut)
  })
})
it('chiffre finances, clients et journal, et détecte une altération', async () => {
  const drv = sqliteDriver(), { vault, repo } = await device('sqlite', new SqliteStore(drv)); await vault.create(PASS)
  const cat = await repo.save('expense_categories', { name: 'Sport' }), id = await repo.save('personal_expenses', { date: '2027-01-05', amount: 123456, category_id: cat, note: 'abonnement' })
  const biz = await repo.save('businesses', { name: 'K', kind: 'principal' }); await repo.save('customers', { business_id: biz, name: 'Client Test', phone: '0550000000' })
  const raw = JSON.stringify([...(await drv.query('select * from personal_expenses', [])), ...(await drv.query('select * from customers', []))]); for (const s of ['123456', 'abonnement', 'Client Test', '0550000000']) expect(raw).not.toContain(s)
  const r = await repo.store.get('personal_expenses', id); await repo.store.commit([{ t: 'personal_expenses', put: { ...r, sealed: r.sealed.slice(0, -6) + 'AAAAAA' } }]); await expect(repo.get('personal_expenses', id)).rejects.toThrow()
  const k = await aesKey(rand(32)), c = await encText(k, 'x', 'table|1'); await expect(decText(k, c, 'table|2')).rejects.toThrow()
})
