import { aesKey, b64, decBytes, derive, encBytes, idKeyFrom, KDF, normCode, rand, recoveryCode, unb64, type Kdf } from './crypto'
import type { Store } from './store/types'

/**
 * Enveloppe du coffre. Elle ne contient que des clés déjà chiffrées.
 * - Une clé aléatoire (DEK) chiffre les données ; elle est elle-même chiffrée par une clé dérivée du mot de passe (Argon2id).
 * - Une deuxième clé aléatoire protège « Mon Parcours » ; elle est chiffrée par une clé dérivée du PIN,
 *   puis encore par la DEK : connaître l'enveloppe ne suffit pas pour essayer des PIN.
 */
export interface Wrapped { salt: string; wrap: string }
export interface Envelope { v: 1; vault_id: string; changed_at: string; kdf: Kdf; master: Wrapped; recovery: Wrapped; priv: null | { id: string; pin: Wrapped; recovery: Wrapped }; /** Sections privées effacées après un PIN oublié : elles ne doivent jamais revenir. */ dropped?: string[] }
export class LockedOut extends Error { constructor(public until: number) { super(`Trop d’essais. Réessaie dans ${wait(until)}.`) } }
export class WrongSecret extends Error {}
const wait = (u: number) => { const s = Math.max(1, Math.ceil((u - Date.now()) / 1000)); return s < 60 ? `${s} s` : `${Math.ceil(s / 60)} min` }
export const MIN_PASSWORD = 8, MIN_PIN = 6, FREE_TRIES = 5

async function wrap(secret: string, raw: Uint8Array<ArrayBuffer>, aad: string, k: Kdf, outer?: CryptoKey): Promise<Wrapped> {
  const salt = rand(16); let w = await encBytes(await derive(secret, salt, k), raw, aad)
  if (outer) w = await encBytes(outer, w, aad + ':outer')
  return { salt: b64(salt), wrap: b64(w) }
}
async function unwrap(secret: string, w: Wrapped, aad: string, k: Kdf, outer?: CryptoKey) {
  let d = unb64(w.wrap); if (outer) d = await decBytes(outer, d, aad + ':outer')
  const key = await derive(secret, unb64(w.salt), k)
  try { return await decBytes(key, d, aad) } catch { throw new WrongSecret('Code incorrect.') }
}

export class Vault {
  envelope: Envelope | null = null
  dek: CryptoKey | null = null
  idKey: CryptoKey | null = null
  priv: CryptoKey | null = null
  private subs = new Set<() => void>()
  version = 0
  constructor(private store: Store) {}
  subscribe = (f: () => void) => { this.subs.add(f); return () => { this.subs.delete(f) } }
  private emit() { this.version++; this.subs.forEach(f => f()) }
  get isOpen() { return !!this.dek }
  get isPrivateOpen() { return !!this.priv }

  async load() { const m = await this.store.get('meta', 'envelope'); this.envelope = m ? JSON.parse(m.value) : null; this.emit() }
  /** `dirty` : l'enveloppe doit encore être envoyée au serveur de synchronisation. */
  async setEnvelope(e: Envelope, dirty: boolean) {
    // La section privée a été remplacée ou effacée ailleurs : l'ancienne clé ne doit plus servir.
    if (this.envelope?.priv && this.envelope.priv.id !== e.priv?.id) this.priv = null
    this.envelope = e
    await this.store.commit([{ t: 'meta', put: { key: 'envelope', value: JSON.stringify(e) } }, { t: 'meta', put: { key: 'envelope_dirty', value: JSON.stringify(dirty) } }]); this.emit()
  }
  private async openWith(raw: Uint8Array<ArrayBuffer>) { this.dek = await aesKey(raw); this.idKey = await idKeyFrom(raw); raw.fill(0) }

  /** Crée le coffre. Renvoie le code de secours, à noter par l'utilisateur (il n'est enregistré nulle part). */
  async create(password: string): Promise<string> {
    if (this.envelope) throw new Error('Un coffre existe déjà sur cet appareil.')
    if (password.length < MIN_PASSWORD) throw new Error(`Le mot de passe doit contenir au moins ${MIN_PASSWORD} caractères.`)
    const raw = rand(32), code = recoveryCode()
    const e: Envelope = { v: 1, vault_id: crypto.randomUUID(), changed_at: new Date().toISOString(), kdf: KDF, master: await wrap(password, raw, 'master', KDF), recovery: await wrap(normCode(code), raw, 'recovery', KDF), priv: null }
    await this.openWith(raw); await this.setEnvelope(e, true)
    return code
  }
  /** Adopte le coffre d'un autre appareil (ou d'une sauvegarde) après vérification du mot de passe. */
  async adopt(e: Envelope, password: string) { const raw = await unwrap(password, e.master, 'master', e.kdf); await this.openWith(raw); await this.setEnvelope(e, false) }

  // ── Limitation des essais, conservée après redémarrage
  private async guarded<T>(what: 'master' | 'pin', f: () => Promise<T>): Promise<T> {
    const key = `tries:${what}`, m = await this.store.get('meta', key)
    const s: { n: number; until: number } = m ? JSON.parse(m.value) : { n: 0, until: 0 }
    if (s.until > Date.now()) throw new LockedOut(s.until)
    // L'essai est compté AVANT la vérification : fermer l'application ne l'efface pas.
    s.n++; s.until = s.n >= FREE_TRIES ? Date.now() + Math.min(3600_000, 30_000 * 2 ** (s.n - FREE_TRIES)) : 0
    await this.store.commit([{ t: 'meta', put: { key, value: JSON.stringify(s) } }])
    try { const r = await f(); await this.store.commit([{ t: 'meta', del: key }]); return r } catch (e) {
      if (e instanceof WrongSecret) { if (s.until) throw new LockedOut(s.until); throw new WrongSecret(`Code incorrect. Il reste ${FREE_TRIES - s.n} essai${FREE_TRIES - s.n > 1 ? 's' : ''} avant une pause.`) }
      throw e
    }
  }
  async unlock(password: string) { const e = this.envelope!; await this.guarded('master', async () => this.openWith(await unwrap(password, e.master, 'master', e.kdf))); this.emit() }
  async changePassword(current: string, next: string) {
    if (next.length < MIN_PASSWORD) throw new Error(`Le mot de passe doit contenir au moins ${MIN_PASSWORD} caractères.`)
    const e = this.envelope!, raw = await this.guarded('master', () => unwrap(current, e.master, 'master', e.kdf))
    await this.setEnvelope({ ...e, changed_at: new Date().toISOString(), master: await wrap(next, raw, 'master', e.kdf) }, true); raw.fill(0)
  }
  async resetPassword(code: string, next: string) {
    if (next.length < MIN_PASSWORD) throw new Error(`Le mot de passe doit contenir au moins ${MIN_PASSWORD} caractères.`)
    const e = this.envelope!, raw = await this.guarded('master', () => unwrap(normCode(code), e.recovery, 'recovery', e.kdf))
    const master = await wrap(next, raw, 'master', e.kdf); await this.openWith(raw)
    await this.setEnvelope({ ...e, changed_at: new Date().toISOString(), master }, true)
  }

  // ── Section privée
  get hasPin() { return !!this.envelope?.priv }
  private checkPin(p: string) { if (p.length < MIN_PIN) throw new Error(`Le PIN doit contenir au moins ${MIN_PIN} caractères.`) }
  async createPin(pin: string): Promise<string> {
    this.checkPin(pin); if (!this.dek) throw new Error('Coffre fermé.')
    if (this.hasPin) throw new Error('Un PIN existe déjà.')
    const raw = rand(32), code = recoveryCode(), k = this.envelope!.kdf
    const priv = { id: crypto.randomUUID(), pin: await wrap(pin, raw, 'pin', k, this.dek), recovery: await wrap(normCode(code), raw, 'pin-recovery', k, this.dek) }
    this.priv = await aesKey(raw); raw.fill(0)
    await this.setEnvelope({ ...this.envelope!, changed_at: new Date().toISOString(), priv }, true)
    return code
  }
  async unlockPrivate(pin: string) { const p = this.envelope!.priv!, raw = await this.guarded('pin', () => unwrap(pin, p.pin, 'pin', this.envelope!.kdf, this.dek!)); this.priv = await aesKey(raw); raw.fill(0); this.emit() }
  async changePin(current: string, next: string, viaCode = false) {
    this.checkPin(next); const e = this.envelope!, p = e.priv!
    const raw = await this.guarded('pin', () => viaCode ? unwrap(normCode(current), p.recovery, 'pin-recovery', e.kdf, this.dek!) : unwrap(current, p.pin, 'pin', e.kdf, this.dek!))
    const pin = await wrap(next, raw, 'pin', e.kdf, this.dek!); this.priv = await aesKey(raw); raw.fill(0)
    await this.setEnvelope({ ...e, changed_at: new Date().toISOString(), priv: { ...p, pin } }, true)
  }
  /** Abandonne la section privée illisible (PIN et code perdus). Les anciennes données ne sont pas récupérables. */
  async forgetPin() { this.priv = null; const e = this.envelope!; await this.setEnvelope({ ...e, changed_at: new Date().toISOString(), priv: null, dropped: [...(e.dropped ?? []), ...(e.priv ? [e.priv.id] : [])] }, true) }
  lockPrivate() { if (this.priv) { this.priv = null; this.emit() } }
  lock() { this.dek = this.idKey = this.priv = null; this.emit() }
}
