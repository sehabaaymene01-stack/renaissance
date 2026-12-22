import type { TableName } from '../schema'
/** Ligne telle qu'enregistrée : colonnes claires + `sealed` (texte chiffré). */
export type Raw = { id: string; created_at: string; updated_at: string; deleted: 0 | 1; rev: number; device: string; sealed: string | null } & Record<string, any>
export type LocalName = 'meta' | 'synchronization_queue' | 'synchronization_conflicts' | 'backup_history'
export type AnyTable = TableName | LocalName
export type Op = { t: AnyTable; put: Record<string, any> } | { t: AnyTable; del: string }
export interface Query { eq?: Record<string, string | number>; range?: { col: string; from?: string; to?: string }; order?: string; desc?: boolean; limit?: number; offset?: number; withDeleted?: boolean }
export interface Store {
  get(t: AnyTable, id: string): Promise<any | undefined>
  select(t: AnyTable, q?: Query): Promise<any[]>
  count(t: AnyTable, q?: Query): Promise<number>
  /** Écriture atomique : tout passe, ou rien. */
  commit(ops: Op[]): Promise<void>
  wipe(): Promise<void>
}
export const pk = (t: AnyTable) => (t === 'meta' ? 'key' : 'id')
export const isLocal = (t: AnyTable): t is LocalName => t === 'meta' || t === 'synchronization_queue' || t === 'synchronization_conflicts' || t === 'backup_history'
