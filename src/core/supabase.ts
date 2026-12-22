import type { Remote, RemoteRow, PushResult } from './sync'
import type { Envelope } from './vault'
export interface Session { access_token: string; refresh_token: string; expires_at: number }
export class AuthExpired extends Error { constructor() { super('Reconnecte-toi au service de synchronisation.') } }
const FR: [RegExp, string][] = [[/invalid login/i, 'Adresse e-mail ou mot de passe de synchronisation incorrect.'], [/not confirmed/i, 'Confirme d’abord ton adresse grâce à l’e-mail reçu.'], [/already registered/i, 'Ce compte existe déjà : choisis « Se connecter ».'], [/signups? not allowed|signup.*disabled/i, 'La création de compte est fermée sur ce projet Supabase.'], [/password.*(short|least|weak)/i, 'Mot de passe de synchronisation trop faible.'], [/rate limit/i, 'Trop de demandes. Attends quelques minutes.'], [/does not exist|schema cache/i, 'Le script supabase/migrations n’a pas encore été exécuté sur ce projet.']]
const fr = (m: string) => FR.find(([r]) => r.test(m))?.[1] ?? 'Le service de synchronisation a refusé la demande.'
export const cleanUrl = (u: string) => { const x = new URL(u.trim()); if (x.protocol !== 'https:' && x.hostname !== 'localhost' && x.hostname !== '127.0.0.1') throw new Error('L’adresse du projet doit commencer par https://'); return x.origin }

/** Client minimal (Auth + PostgREST) : évite d'embarquer une bibliothèque de 100 Ko. */
export class Supabase implements Remote {
  constructor(private url: string, private key: string, public session: Session | null, private onSession: (s: Session | null) => Promise<void>) {}
  private async req(path: string, init: RequestInit & { auth?: boolean } = {}) {
    let r: Response
    try { r = await fetch(this.url + path, { ...init, cache: 'no-store', signal: AbortSignal.timeout(20000), headers: { apikey: this.key, 'Content-Type': 'application/json', ...(init.auth ? { Authorization: `Bearer ${await this.token()}` } : {}) } }) } catch (e) { if (e instanceof AuthExpired) throw e; throw new Error('Connexion impossible. Tes données restent enregistrées ici et partiront plus tard.') }
    const body = await r.json().catch(() => null)
    if (r.status === 401 && init.auth) throw new AuthExpired()
    if (!r.ok) throw new Error(fr(String(body?.msg ?? body?.message ?? body?.error_description ?? '')))
    return body
  }
  private async accept(b: any) { this.session = { access_token: b.access_token, refresh_token: b.refresh_token, expires_at: Date.now() + b.expires_in * 1000 }; await this.onSession(this.session) }
  private async token(): Promise<string> {
    if (!this.session) throw new AuthExpired()
    if (this.session.expires_at < Date.now() + 60_000) {
      const r = await fetch(`${this.url}/auth/v1/token?grant_type=refresh_token`, { method: 'POST', cache: 'no-store', headers: { apikey: this.key, 'Content-Type': 'application/json' }, body: JSON.stringify({ refresh_token: this.session.refresh_token }) })
      if (r.status === 400 || r.status === 401) { this.session = null; await this.onSession(null); throw new AuthExpired() }
      if (!r.ok) throw new Error('réseau')
      await this.accept(await r.json())
    }
    return this.session!.access_token
  }
  async signIn(email: string, password: string) { await this.accept(await this.req('/auth/v1/token?grant_type=password', { method: 'POST', body: JSON.stringify({ email, password }) })) }
  /** Renvoie faux si une confirmation par e-mail est nécessaire. */
  async signUp(email: string, password: string) { const b = await this.req('/auth/v1/signup', { method: 'POST', body: JSON.stringify({ email, password }) }); if (!b.access_token) return false; await this.accept(b); return true }
  async signOut() { try { await this.req('/auth/v1/logout', { method: 'POST', auth: true }) } catch { /* hors ligne : la session locale est effacée quand même */ } this.session = null; await this.onSession(null) }
  private rpc(fn: string, args: object) { return this.req(`/rest/v1/rpc/${fn}`, { method: 'POST', auth: true, body: JSON.stringify(args) }) }
  push(items: { id: string; base_rev: number; data: string }[]): Promise<PushResult[]> { return this.rpc('push_records', { items }) }
  pull(after: number, max_rows: number): Promise<RemoteRow[]> { return this.rpc('pull_records', { after, max_rows }) }
  async getEnvelope(): Promise<{ rev: number; data: Envelope } | null> { return (await this.rpc('get_envelope', {})) ?? null }
  putEnvelope(data: Envelope, base_rev: number): Promise<{ ok: boolean; rev: number }> { return this.rpc('put_envelope', { new_data: data, base_rev }) }
}
