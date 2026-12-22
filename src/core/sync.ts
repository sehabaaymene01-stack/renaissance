import { clearCols, def, SCHEMA_VERSION, upgradeRow, type TableName } from './schema'
import { decText, encText } from './crypto'
import { knownTable, type Repo } from './repo'
import type { AnyTable, Op, Raw } from './store/types'
import type { Envelope } from './vault'

/** Ce que le serveur voit : un identifiant opaque, un numéro de révision et un bloc chiffré. Rien d'autre. */
export interface RemoteRow { id: string; rev: number; data: string }
export interface PushResult { id: string; ok: boolean; rev: number; data?: string }
export interface Remote {
  push(items: { id: string; base_rev: number; data: string }[]): Promise<PushResult[]>
  pull(after: number, limit: number): Promise<RemoteRow[]>
  getEnvelope(): Promise<{ rev: number; data: Envelope } | null>
  putEnvelope(data: Envelope, base_rev: number): Promise<{ ok: boolean; rev: number }>
}
export class SyncError extends Error {}
export interface Conflict { id: string; table_name: TableName; record_id: string; remote_row: string; remote_rev: number; detected_at: string }
const PAGE = 200
const same = (a: Raw, b: Raw) => a.updated_at === b.updated_at && a.device === b.device && a.deleted === b.deleted

export class SyncEngine {
  constructor(private repo: Repo, private remote: Remote) {}
  private encode(t: TableName, r: Raw) { const { rev, ...x } = r; void rev; return encText(this.repo.vault.dek!, JSON.stringify({ s: SCHEMA_VERSION, t, r: x }), `sync|${r.id}`) }
  private async decode(id: string, data: string): Promise<{ t: TableName; r: Raw }> {
    let o: any; try { o = JSON.parse(await decText(this.repo.vault.dek!, data, `sync|${id}`)) } catch { throw new SyncError('Un élément reçu est illisible avec ce coffre. Rien n’a été modifié.') }
    if (o.s > SCHEMA_VERSION || !knownTable(o.t)) throw new SyncError('Un autre appareil utilise une version plus récente. Mets cette application à jour, puis synchronise.')
    if (o.r?.id !== id) throw new SyncError('Un élément reçu est incohérent. Rien n’a été modifié.')
    return { t: o.t, r: upgradeRow(o.t, o.r) }
  }
  /** Compare le contenu réel de deux versions. Renvoie faux si la comparaison est impossible (section privée fermée). */
  private async equal(t: TableName, a: Raw, b: Raw): Promise<boolean> {
    if (same(a, b)) return true
    if (a.deleted !== b.deleted) return false
    if (a.deleted) return true
    if (clearCols(t).some(k => JSON.stringify(a[k] ?? null) !== JSON.stringify(b[k] ?? null))) return false
    if (def(t).key === 'none') return true
    if (def(t).key === 'private' && !this.repo.vault.isPrivateOpen) return false
    const strip = async (r: Raw) => { const { created_at, updated_at, ...x } = await this.repo.open(t, r); void created_at; void updated_at; return JSON.stringify(x, Object.keys(x).sort()) }
    return (await strip(a)) === (await strip(b))
  }

  async run(): Promise<{ sent: number; received: number; conflicts: number }> {
    if (!this.repo.vault.dek) throw new SyncError('Ouvre d’abord l’application avec ton mot de passe.')
    await this.syncEnvelope()
    const sent = await this.pushAll(), received = await this.pullAll()
    // Après réception, un second passage envoie ce qui a pu être débloqué ou modifié entre-temps.
    const more = await this.pushAll()
    await this.repo.setMeta('last_sync', new Date().toISOString())
    this.repo.notify(['meta'])
    return { sent: sent + more, received, conflicts: await this.repo.store.count('synchronization_conflicts') }
  }

  private async syncEnvelope() {
    const { vault } = this.repo, local = vault.envelope!, dirty = await this.repo.getMeta<boolean>('envelope_dirty'), known = (await this.repo.getMeta<number>('envelope_rev')) ?? 0
    const r = await this.remote.getEnvelope()
    if (r && r.data.vault_id !== local.vault_id) throw new SyncError('Ce compte contient déjà un autre coffre. Sur un nouvel appareil, choisis « Rejoindre mon autre appareil » au premier lancement.')
    if (r && r.rev !== known && !dirty) { await vault.setEnvelope(r.data, false); await this.repo.setMeta('envelope_rev', r.rev); return }
    if (r && r.rev !== known && dirty) {
      // Changement des deux côtés : on garde la clé privée existante et le mot de passe changé en dernier.
      const dropped = [...new Set([...(r.data.dropped ?? []), ...(local.dropped ?? [])])], live = (p: typeof local.priv) => (p && !dropped.includes(p.id) ? p : null), rp = live(r.data.priv), lp = live(local.priv)
      if (rp && lp && rp.id !== lp.id) throw new SyncError('Deux sections privées différentes ont été créées. Garde celle de l’autre appareil en restaurant une sauvegarde ici.')
      const newest = r.data.changed_at > local.changed_at ? r.data : local
      await vault.setEnvelope({ ...newest, dropped, priv: live(newest.priv) ?? rp ?? lp }, true)
    }
    if (!r || (await this.repo.getMeta<boolean>('envelope_dirty'))) {
      const p = await this.remote.putEnvelope(vault.envelope!, r?.rev ?? 0)
      if (!p.ok) throw new SyncError('Un autre appareil synchronise en même temps. Réessaie dans un instant.')
      await this.repo.store.commit([{ t: 'meta', put: { key: 'envelope_dirty', value: 'false' } }, { t: 'meta', put: { key: 'envelope_rev', value: JSON.stringify(p.rev) } }])
    }
  }

  private async pushAll(): Promise<number> {
    const { store, mutex } = this.repo; let sent = 0
    const queue = (await store.select('synchronization_queue', { order: 'queued_at' })).filter(q => !q.blocked)
    for (let i = 0; i < queue.length; i += 50) {
      const chunk = queue.slice(i, i + 50), snap = new Map<string, { q: any; raw: Raw }>()
      const items = []
      for (const q of chunk) { const raw: Raw = await store.get(q.table_name, q.record_id); if (!raw) { await store.commit([{ t: 'synchronization_queue', del: q.id }]); continue } snap.set(q.record_id, { q, raw }); items.push({ id: raw.id, base_rev: raw.rev, data: await this.encode(q.table_name, raw) }) }
      if (!items.length) continue
      const res = await this.remote.push(items)
      const touched = new Set<AnyTable>(['synchronization_queue', 'synchronization_conflicts'])
      await mutex.run(async () => {
        const ops: Op[] = []
        for (const r of res) {
          const s = snap.get(r.id); if (!s) continue
          const cur: Raw = await store.get(s.q.table_name, r.id)
          if (r.ok) {
            sent++; ops.push({ t: s.q.table_name, put: { ...cur, rev: r.rev } })
            // Modifié pendant l'envoi : la ligne reste dans la file pour le prochain passage.
            if (same(cur, s.raw)) ops.push({ t: 'synchronization_queue', del: s.q.id })
          } else ops.push(...(await this.onRemote(r.id, r.rev, r.data!, touched)))
        }
        await store.commit(ops)
      })
      this.repo.notify(touched)
    }
    return sent
  }

  private async pullAll(): Promise<number> {
    const { store, mutex } = this.repo; let received = 0
    for (;;) {
      const after = (await this.repo.getMeta<number>('cursor')) ?? 0, rows = await this.remote.pull(after, PAGE)
      if (!rows.length) return received
      const touched = new Set<AnyTable>(['synchronization_queue', 'synchronization_conflicts'])
      await mutex.run(async () => {
        const ops: Op[] = []
        for (const r of rows) { const o = await this.onRemote(r.id, r.rev, r.data, touched); if (o.length) received++; ops.push(...o) }
        // Les données et la position de lecture avancent ensemble : une coupure ne fait rien perdre.
        ops.push({ t: 'meta', put: { key: 'cursor', value: JSON.stringify(Math.max(after, ...rows.map(r => r.rev))) } })
        await store.commit(ops)
      })
      this.repo.notify(touched)
      if (rows.length < PAGE) return received
    }
  }

  /** Règle unique d'arrivée d'une version distante. N'écrase jamais une modification locale en attente. */
  private async onRemote(id: string, rev: number, data: string, touched: Set<AnyTable>): Promise<Op[]> {
    const { store } = this.repo, { t, r } = await this.decode(id, data), cur: Raw | undefined = await store.get(t, id), qid = `${t}:${id}`
    if (cur && cur.rev >= rev) return []
    touched.add(t)
    const pending = await store.get('synchronization_queue', qid)
    if (!cur || !pending) return [{ t, put: { ...r, rev } }]
    if (await this.equal(t, cur, r)) return [{ t, put: { ...r, rev } }, { t: 'synchronization_queue', del: qid }, { t: 'synchronization_conflicts', del: qid }]
    return [
      { t: 'synchronization_conflicts', put: { id: qid, table_name: t, record_id: id, remote_row: JSON.stringify(r), remote_rev: rev, detected_at: new Date().toISOString() } },
      { t: 'synchronization_queue', put: { ...pending, blocked: 1 } },
    ]
  }
}

/** Résolution choisie par l'utilisateur. « both » garde la version locale comme nouvel élément. */
export async function resolveConflict(repo: Repo, c: Conflict, choice: 'local' | 'remote' | 'both') {
  const t = c.table_name, remote: Raw = upgradeRow(t, JSON.parse(c.remote_row))
  await repo.mutex.run(async () => {
    const local: Raw = await repo.store.get(t, c.record_id), q = await repo.store.get('synchronization_queue', c.id), ops: Op[] = [{ t: 'synchronization_conflicts', del: c.id }]
    if (choice === 'local') ops.push({ t, put: { ...local, rev: c.remote_rev } }, { t: 'synchronization_queue', put: { ...q, blocked: 0 } })
    else {
      ops.push({ t, put: { ...remote, rev: c.remote_rev } }, { t: 'synchronization_queue', del: c.id })
      if (choice === 'both') {
        if (def(t).natural) throw new Error('Cet élément est unique : choisis une des deux versions.')
        const id = crypto.randomUUID(), now = new Date().toISOString(), row = await repo.open(t, local)
        ops.push({ t, put: { ...local, ...(await repo.seal(t, id, row)), id, rev: 0, updated_at: now, device: repo.device } }, { t: 'synchronization_queue', put: { id: `${t}:${id}`, table_name: t, record_id: id, queued_at: now, attempts: 0, blocked: 0 } })
      }
    }
    await repo.store.commit(ops)
  })
  repo.notify([t, 'synchronization_conflicts', 'synchronization_queue']); repo.onLocalChange()
}
