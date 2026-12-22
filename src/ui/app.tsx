import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { openStore, isDesktop, native } from '../platform'
import type { Store } from '../core/store/types'
import { Vault } from '../core/vault'
import { Repo } from '../core/repo'
import { def, TABLES, type Row, type TableName } from '../core/schema'
import { setCalendar, today } from '../core/dates'
import { setCurrency } from '../core/money'
import { SyncEngine } from '../core/sync'
import { AuthExpired, cleanUrl, Supabase, type Session } from '../core/supabase'
import { decText, encText } from '../core/crypto'
import { createBackup, openBackup, parseBackup } from '../core/backup'

export let store: Store, vault: Vault, repo: Repo
type SyncState = { status: 'off' | 'idle' | 'running' | 'offline' | 'error' | 'auth'; message?: string; last?: string }
let sync: SyncState = { status: 'off' }; const syncSubs = new Set<() => void>()
const setSync = (s: Partial<SyncState>) => { sync = { ...sync, ...s }; syncSubs.forEach(f => f()) }
export const useSync = () => useSyncExternalStore(f => { syncSubs.add(f); return () => { syncSubs.delete(f) } }, () => sync)

export async function boot() {
  store = await openStore(); vault = new Vault(store); repo = new Repo(store, vault); await vault.load(); await repo.init()
  const s = await rowDefaults('settings'); applySettings(s)
  setSync({ last: await repo.getMeta('last_sync') })
  let timer: any; repo.onLocalChange = () => { clearTimeout(timer); timer = setTimeout(() => void syncNow(true), 4000) }
  addEventListener('online', () => void syncNow(true)); document.addEventListener('visibilitychange', () => { if (!document.hidden) void syncNow(true) })
  setInterval(() => { if (!document.hidden) void syncNow(true) }, 300_000)
}
export const defaultsOf = (t: TableName): any => Object.fromEntries(Object.entries(def(t).cols).map(([k, c]) => [k, c.def ?? null]))
/** Table à ligne unique : valeurs par défaut si elle n'existe pas encore. */
export async function rowDefaults<N extends TableName>(t: N): Promise<Row<N>> { return { ...defaultsOf(t), ...(vault.isOpen ? await repo.single(t) : null) } }
export function applySettings(s: Row<'settings'>) { setCalendar(s.timezone, s.week_start); setCurrency(s.currency); document.documentElement.dataset.theme = s.theme }

// ── Synchronisation
export interface SyncConfig { url: string; key: string; email: string }
export async function makeClient(cfg: SyncConfig, session?: Session | null) {
  const s = session !== undefined ? session : await repo.getMeta<string>('sync_session').then(async x => (x && vault.dek ? (JSON.parse(await decText(vault.dek, x, 'session')) as Session) : null)).catch(() => null)
  return new Supabase(cleanUrl(cfg.url), cfg.key.trim(), s, async n => { if (vault.dek) await repo.setMeta('sync_session', n ? await encText(vault.dek, JSON.stringify(n), 'session') : null) })
}
let running: Promise<void> | null = null
export function syncNow(quiet = false): Promise<void> {
  if (running) return running
  return (running = (async () => {
    try {
      if (!vault.isOpen) return
      const cfg = await repo.getMeta<SyncConfig | null>('sync_config'); if (!cfg) return setSync({ status: 'off' })
      if (!navigator.onLine) return setSync({ status: 'offline', message: 'Hors ligne. Tes changements partiront au retour du réseau.' })
      const c = await makeClient(cfg); if (!c.session) return setSync({ status: 'auth', message: 'Reconnecte-toi dans Réglages, Synchronisation.' })
      setSync({ status: 'running', message: undefined }); await new SyncEngine(repo, c).run()
      setSync({ status: 'idle', last: await repo.getMeta('last_sync') }); applySettings(await rowDefaults('settings'))
    } catch (e) { setSync({ status: e instanceof AuthExpired ? 'auth' : 'error', message: (e as Error).message }); if (!quiet) throw e }
  })().finally(() => { running = null }))
}
/** À appeler quand on change de compte ou de projet : tout sera renvoyé, sans rien effacer ici. */
export async function resetSyncState() {
  const now = new Date().toISOString()
  await repo.mutex.run(async () => {
    for (const t of TABLES) { const rows = await store.select(t, { withDeleted: true }); await store.commit(rows.flatMap(r => [{ t, put: { ...r, rev: 0 } }, { t: 'synchronization_queue' as const, put: { id: `${t}:${r.id}`, table_name: t, record_id: r.id, queued_at: now, attempts: 0, blocked: 0 } }])) }
    for (const c of await store.select('synchronization_conflicts')) await store.commit([{ t: 'synchronization_conflicts', del: c.id }])
    await store.commit([{ t: 'meta', del: 'cursor' }, { t: 'meta', del: 'envelope_rev' }, { t: 'meta', put: { key: 'envelope_dirty', value: 'true' } }])
  })
}

// ── Sauvegardes locales
export interface BackupEntry { id: string; created_at: string; kind: 'auto' | 'manuelle' | 'securite'; location: string; size: number; checksum: string; verified: number }
const KEEP = { auto: isDesktop ? 14 : 3, manuelle: isDesktop ? 30 : 3, securite: 3 }
export async function backupNow(kind: BackupEntry['kind']): Promise<BackupEntry> {
  const { text, file } = await createBackup(repo), id = crypto.randomUUID(), name = `renaissance-${file.created_at.slice(0, 19).replace(/[:T]/g, '-')}-${kind}.renaissance`
  if (isDesktop) await native.invoke('backup_write', new TextEncoder().encode(text), { headers: { 'x-name': name } })
  else await store.commit([{ t: 'meta', put: { key: 'backupfile:' + name, value: text } }])
  // Relecture depuis le support : la sauvegarde n'est dite vérifiée que si elle se rouvre réellement.
  await openBackup(repo, await parseBackup(await readBackup(name)))
  const e: BackupEntry = { id, created_at: file.created_at, kind, location: name, size: text.length, checksum: file.checksum, verified: 1 }
  await store.commit([{ t: 'backup_history', put: e }])
  const old = ((await store.select('backup_history', { order: 'created_at', desc: true })) as BackupEntry[]).filter(b => b.kind === kind).slice(KEEP[kind])
  for (const b of old) await deleteBackup(b)
  repo.notify(['backup_history']); return e
}
export async function readBackup(name: string): Promise<string> { if (isDesktop) return native.invoke<string>('backup_read', { name }); const m = await store.get('meta', 'backupfile:' + name); if (!m) throw new Error('Cette sauvegarde n’existe plus.'); return m.value }
export async function deleteBackup(b: BackupEntry) { if (isDesktop) await native.invoke('backup_delete', { name: b.location }).catch(() => {}); else await store.commit([{ t: 'meta', del: 'backupfile:' + b.location }]); await store.commit([{ t: 'backup_history', del: b.id }]); repo.notify(['backup_history']) }
export async function autoBackup() { const [l] = ((await store.select('backup_history', { order: 'created_at', desc: true })) as BackupEntry[]).filter(b => b.kind === 'auto'); if (!l || Date.now() - Date.parse(l.created_at) > 20 * 3600_000) await backupNow('auto') }

// ── Hooks
export function useVault() { useSyncExternalStore(vault.subscribe, () => vault.version); return vault }
/** Charge des données et les recharge quand une des tables citées change. */
export function useData<T>(tables: (TableName | 'meta' | 'synchronization_queue' | 'synchronization_conflicts' | 'backup_history')[], load: () => Promise<T>, deps: unknown[] = []): T | undefined {
  const [v, set] = useState<T>(), run = useRef(0), fn = useRef(load); fn.current = load
  const go = useCallback(() => { const n = ++run.current; fn.current().then(x => { if (n === run.current) set(() => x) }, e => { if (n === run.current && vault.isOpen && (e as Error).name !== 'PrivateLocked') console.error('Lecture impossible :', (e as Error).name) }) }, [])
  // eslint-disable-next-line
  useEffect(() => { go(); const off = repo.subscribe(t => { if (tables.some(x => t.has(x))) go() }); return () => { off(); run.current++ } }, deps)
  return v
}
export const useSettings = () => useData(['settings'], () => rowDefaults('settings')) 
export const usePrayerSettings = () => useData(['prayer_settings'], () => rowDefaults('prayer_settings'))
/** Le nom de l'activité vient des données de l'utilisateur, jamais du code. */
export const useBizName = () => useData(['businesses'], async () => (await repo.list('businesses', { eq: { kind: 'principal' }, order: 'created_at' }))[0]?.name) ?? 'Mon activité'
/** Jour courant, mis à jour à minuit même si l'application reste ouverte. */
export function useToday() { const [d, set] = useState(today()); useEffect(() => { const i = setInterval(() => set(today()), 20_000); return () => clearInterval(i) }, []); return d }
export function useNow(ms = 1000) { const [n, set] = useState(Date.now()); useEffect(() => { const i = setInterval(() => set(Date.now()), ms); return () => clearInterval(i) }, [ms]); return n }
export const go = (path: string) => { location.hash = '#/' + path }
export function useRoute(): string[] { const h = useSyncExternalStore(f => { addEventListener('hashchange', f); return () => removeEventListener('hashchange', f) }, () => location.hash); return h.replace(/^#\/?/, '').split('/').filter(Boolean) }
