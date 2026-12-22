import { clearCols, def, SCHEMA_VERSION, TABLES, upgradeRow, type TableName } from './schema'
import { b64, decBytes, encBytes, gunzip, gzip, sha256, unb64 } from './crypto'
import type { Repo } from './repo'
import type { Op, Raw } from './store/types'
import type { Envelope } from './vault'
/** Fichier .renaissance : en-tête lisible (enveloppe de clés, empreinte) + données compressées et chiffrées. */
export interface BackupFile { format: 'renaissance-backup'; v: 1; schema: number; created_at: string; envelope: Envelope; counts: number; checksum: string; data: string }
export interface Payload { tables: Record<string, Raw[]>; queue: any[] }

export async function createBackup(repo: Repo): Promise<{ text: string; file: BackupFile }> {
  const p: Payload = { tables: {}, queue: [] }; let counts = 0
  await repo.mutex.run(async () => { for (const t of TABLES) { const r = await repo.store.select(t, { withDeleted: true }); if (r.length) { p.tables[t] = r; counts += r.filter(x => !x.deleted).length } } p.queue = await repo.store.select('synchronization_queue') })
  const ct = await encBytes(repo.vault.dek!, await gzip(JSON.stringify(p)), 'backup'), data = b64(ct)
  const file: BackupFile = { format: 'renaissance-backup', v: 1, schema: SCHEMA_VERSION, created_at: new Date().toISOString(), envelope: repo.vault.envelope!, counts, checksum: await sha256(ct), data }
  return { text: JSON.stringify(file), file }
}
export async function parseBackup(text: string): Promise<BackupFile> {
  let f: BackupFile; try { f = JSON.parse(text) } catch { throw new Error('Ce fichier n’est pas une sauvegarde Renaissance.') }
  if (f?.format !== 'renaissance-backup' || !f.envelope || !f.data) throw new Error('Ce fichier n’est pas une sauvegarde Renaissance.')
  if (f.schema > SCHEMA_VERSION) throw new Error('Cette sauvegarde vient d’une version plus récente. Mets d’abord l’application à jour.')
  if ((await sha256(unb64(f.data))) !== f.checksum) throw new Error('Cette sauvegarde est abîmée : son empreinte ne correspond pas.')
  return f
}
/** Vérifie réellement la sauvegarde : empreinte, déchiffrement et lecture complète. */
export async function openBackup(repo: Repo, f: BackupFile): Promise<Payload> {
  try { const p: Payload = JSON.parse(await gunzip(await decBytes(repo.vault.dek!, unb64(f.data), 'backup'))); for (const t of Object.keys(p.tables)) p.tables[t] = p.tables[t].map(r => upgradeRow(t, r)); return p } catch { throw new Error('Cette sauvegarde appartient à un autre coffre ou est abîmée.') }
}
/** Restaure un fichier dans le coffre ouvert, y compris quand le PIN de « Mon Parcours » a été effacé depuis. */
export async function restoreBackup(repo: Repo, f: BackupFile): Promise<{ changed: number; privateKept: boolean }> {
  const p = await openBackup(repo, f), v = repo.vault, cur = v.envelope!.priv, old = f.envelope.priv; let privateKept = false
  if (old && !cur) await v.setEnvelope({ ...v.envelope!, priv: old, changed_at: new Date().toISOString(), dropped: (v.envelope!.dropped ?? []).filter(x => x !== old.id) }, true)
  else if (cur && cur.id !== old?.id) { privateKept = true; for (const t of TABLES) if (def(t).key === 'private') p.tables[t] = await repo.store.select(t, { withDeleted: true }) }
  return { changed: await restoreInto(repo, p), privateKept }
}
const content = (t: TableName, r: Raw) => JSON.stringify([r.deleted, r.sealed, ...clearCols(t).map(c => r[c] ?? null)])
/**
 * Restaure dans le coffre actuel. L'état restauré est écrit comme une modification normale :
 * il se synchronise donc proprement et n'écrase rien en silence sur les autres appareils.
 */
export async function restoreInto(repo: Repo, p: Payload): Promise<number> {
  let n = 0; const now = Date.now()
  await repo.mutex.run(async () => {
    const ops: Op[] = []
    for (const t of TABLES) {
      const old = new Map((p.tables[t] ?? []).map(r => [r.id, r])), cur: Raw[] = await repo.store.select(t, { withDeleted: true }), seen = new Set<string>()
      const put = (r: Raw) => { const at = new Date(now + n++).toISOString(); ops.push({ t, put: { ...r, updated_at: at, device: repo.device } }, { t: 'synchronization_queue', put: { id: `${t}:${r.id}`, table_name: t, record_id: r.id, queued_at: at, attempts: 0, blocked: 0 } }) }
      for (const c of cur) { seen.add(c.id); const o = old.get(c.id); if (o) { if (content(t, o) !== content(t, c)) put({ ...o, rev: c.rev }) } else if (!c.deleted) put({ ...c, deleted: 1, sealed: null }) }
      for (const [id, o] of old) if (!seen.has(id)) put({ ...o, rev: 0 })
    }
    for (const c of await repo.store.select('synchronization_conflicts')) ops.push({ t: 'synchronization_conflicts', del: c.id })
    await repo.store.commit(ops)
  })
  repo.notify(TABLES); repo.onLocalChange(); return n
}
/** Restaure sur une installation vierge : reprend le coffre d'origine et sa file d'attente. */
export async function restoreFresh(repo: Repo, f: BackupFile, password: string) {
  await repo.vault.adopt(f.envelope, password)
  const p = await openBackup(repo, f), ops: Op[] = []
  for (const t of TABLES) for (const r of p.tables[t] ?? []) ops.push({ t, put: r })
  for (const q of p.queue) ops.push({ t: 'synchronization_queue', put: { ...q, blocked: 0 } })
  await repo.store.commit(ops); repo.notify(TABLES)
}

// ── Exports lisibles
export async function exportJson(repo: Repo): Promise<string> {
  const out: Record<string, any> = { application: '2027 – RENAISSANCE', exporte_le: new Date().toISOString(), montants: 'en centimes', section_privee_incluse: repo.vault.isPrivateOpen, tables: {} }
  for (const t of TABLES) { if (def(t).key === 'private' && !repo.vault.isPrivateOpen) continue; out.tables[t] = await repo.list(t) }
  return JSON.stringify(out, null, 2)
}
export function toCsv(t: TableName, rows: Record<string, any>[], refs: (table: string, id: string) => string = (_, i) => i): string {
  const cols = Object.entries(def(t).cols).filter(([, c]) => c.kind !== 'blob')
  // Une cellule commençant par = + - @ serait exécutée comme une formule par un tableur : on la neutralise.
  const esc = (v: string, numeric: boolean) => { const s = !numeric && /^[=+\-@\t\r]/.test(v) ? `'${v}` : v; return /[";\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s }
  const cell = (c: (typeof cols)[number][1], v: any): string => v == null ? '' : c.kind === 'money' ? esc((v / 100).toFixed(2).replace('.', ','), true) : c.kind === 'real' || c.kind === 'int' ? esc(String(v).replace('.', ','), true) : c.kind === 'bool' ? (v ? 'Oui' : 'Non') : c.kind === 'enum' ? esc(c.options!.find(o => o[0] === v)?.[1] ?? v, false) : c.kind === 'tags' ? esc(v.join(', '), false) : c.kind === 'ref' ? esc(refs(c.ref!, v), false) : esc(String(v), false)
  return '\ufeff' + [cols.map(([, c]) => esc(c.label + (c.kind === 'money' ? ' (DA)' : c.unit ? ` (${c.unit})` : ''), false)).join(';'), ...rows.map(r => cols.map(([k, c]) => cell(c, r[k])).join(';'))].join('\r\n')
}
