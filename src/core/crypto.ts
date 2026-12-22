import { argon2id } from 'hash-wasm'
const te = new TextEncoder(), td = new TextDecoder()
type Bytes = Uint8Array<ArrayBuffer>
export const rand = (n: number): Bytes => crypto.getRandomValues(new Uint8Array(n))
export const b64 = (b: Uint8Array): string => { let s = ''; for (let i = 0; i < b.length; i += 32768) s += String.fromCharCode(...b.subarray(i, i + 32768)); return btoa(s) }
export const unb64 = (s: string): Bytes => { const x = atob(s), o = new Uint8Array(x.length); for (let i = 0; i < x.length; i++) o[i] = x.charCodeAt(i); return o }

/** Paramètres Argon2id : 64 Mio, 3 passes. Enregistrés dans l'enveloppe pour pouvoir être renforcés plus tard. */
export const KDF = { m: 65536, t: 3, p: 1 }
export type Kdf = typeof KDF
export async function derive(secret: string, salt: Uint8Array, k: Kdf = KDF): Promise<CryptoKey> {
  if (k.m < 19456 || k.m > 1048576 || k.t < 1 || k.t > 20 || k.p !== 1) throw new Error('Paramètres de protection invalides')
  const raw = await argon2id({ password: secret.normalize('NFKC'), salt, memorySize: k.m, iterations: k.t, parallelism: k.p, hashLength: 32, outputType: 'binary' })
  return aesKey(raw as Bytes)
}
export const aesKey = (raw: Bytes) => crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['encrypt', 'decrypt'])
export async function encBytes(key: CryptoKey, data: Bytes, aad: string): Promise<Bytes> {
  const iv = rand(12), ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: te.encode(aad) }, key, data))
  const out = new Uint8Array(12 + ct.length); out.set(iv); out.set(ct, 12); return out
}
export async function decBytes(key: CryptoKey, data: Bytes, aad: string): Promise<Bytes> {
  return new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: data.subarray(0, 12), additionalData: te.encode(aad) }, key, data.subarray(12)))
}
export const encText = async (k: CryptoKey, s: string, aad: string) => b64(await encBytes(k, te.encode(s), aad))
export const decText = async (k: CryptoKey, s: string, aad: string) => td.decode(await decBytes(k, unb64(s), aad))
export async function sha256(data: string | Bytes): Promise<string> {
  const h = new Uint8Array(await crypto.subtle.digest('SHA-256', typeof data === 'string' ? te.encode(data) : data))
  return [...h].map(x => x.toString(16).padStart(2, '0')).join('')
}
/** Clé servant à calculer les identifiants stables, pour qu'un identifiant ne révèle ni la table ni la date. */
export async function idKeyFrom(raw: Bytes): Promise<CryptoKey> {
  const base = await crypto.subtle.importKey('raw', raw, 'HKDF', false, ['deriveKey'])
  return crypto.subtle.deriveKey({ name: 'HKDF', hash: 'SHA-256', salt: new Uint8Array(32), info: te.encode('renaissance-ids') }, base, { name: 'HMAC', hash: 'SHA-256', length: 256 }, false, ['sign'])
}
export async function stableId(k: CryptoKey, name: string): Promise<string> {
  const h = new Uint8Array(await crypto.subtle.sign('HMAC', k, te.encode(name))).slice(0, 16)
  h[6] = (h[6] & 0x0f) | 0x80; h[8] = (h[8] & 0x3f) | 0x80
  const s = [...h].map(x => x.toString(16).padStart(2, '0')).join('')
  return `${s.slice(0, 8)}-${s.slice(8, 12)}-${s.slice(12, 16)}-${s.slice(16, 20)}-${s.slice(20)}`
}
const ALPHA = 'ABCDEFGHJKMNPQRSTVWXYZ23456789' // sans caractères ambigus
/** Code de secours aléatoire (28 caractères, environ 137 bits). */
export function recoveryCode(): string {
  let s = ''; while (s.length < 28) for (const x of rand(40)) if (x < 240 && s.length < 28) s += ALPHA[x % 30]
  return s.match(/.{4}/g)!.join('-')
}
export const normCode = (s: string) => s.toUpperCase().replace(/[^A-Z0-9]/g, '')
export async function gzip(s: string): Promise<Bytes> { return new Uint8Array(await new Response(new Blob([s]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer()) }
export async function gunzip(b: Bytes): Promise<string> { return new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).text() }
