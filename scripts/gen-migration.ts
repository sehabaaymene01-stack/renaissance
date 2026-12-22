// Génère la migration SQLite initiale depuis src/core/schema.ts.
// Une migration publiée ne doit plus changer : pour une évolution, ajouter un fichier 0002_*.sql à la main.
import { writeFileSync, mkdirSync } from 'node:fs'
import { TABLES, clearCols, def, indexes, LOCAL } from '../src/core/schema.ts'
const TYPE: Record<string, string> = { int: 'INTEGER', real: 'REAL', money: 'INTEGER', bool: 'INTEGER' }
export function sql() {
  let s = '-- Fichier généré par `npm run gen`. Montants en centimes de dinar. Les colonnes sensibles sont chiffrées dans `sealed`.\n-- Les liens sont documentés par REFERENCES ; la suppression est logique (deleted = 1), donc un parent existe toujours.\n\n'
  for (const t of TABLES) {
    const d = def(t), sealed = Object.keys(d.cols).filter(c => !clearCols(t).includes(c))
    s += `-- ${d.label}${sealed.length ? ` | chiffré (${d.key === 'private' ? 'clé Mon Parcours' : 'clé du coffre'}) : ${sealed.join(', ')}` : ''}\nCREATE TABLE "${t}" (\n  id TEXT PRIMARY KEY NOT NULL,\n  created_at TEXT NOT NULL,\n  updated_at TEXT NOT NULL,\n  deleted INTEGER NOT NULL DEFAULT 0 CHECK (deleted IN (0,1)),\n  rev INTEGER NOT NULL DEFAULT 0,\n  device TEXT NOT NULL,\n  sealed TEXT`
    for (const c of clearCols(t)) {
      const k = d.cols[c]
      s += `,\n  "${c}" ${TYPE[k.kind] ?? 'TEXT'}${k.req ? ' NOT NULL' : ''}`
      if (k.kind === 'enum') s += ` CHECK ("${c}" IN (${k.options!.map(o => `'${o[0]}'`).join(',')}))`
      if (k.kind === 'bool') s += ` CHECK ("${c}" IN (0,1))`
      if (k.kind === 'ref') s += ` REFERENCES "${k.ref}"(id)`
    }
    s += '\n);\n' + indexes(t).map(i => `CREATE INDEX "ix_${t}_${i}" ON "${t}" ("${i}");\n`).join('') + '\n'
  }
  s += `-- Tables internes à l'appareil\nCREATE TABLE meta (key TEXT PRIMARY KEY NOT NULL, value TEXT);\n`
  s += `CREATE TABLE synchronization_queue (id TEXT PRIMARY KEY NOT NULL, table_name TEXT NOT NULL, record_id TEXT NOT NULL, queued_at TEXT NOT NULL, attempts INTEGER NOT NULL DEFAULT 0, blocked INTEGER NOT NULL DEFAULT 0);\n`
  s += `CREATE TABLE synchronization_conflicts (id TEXT PRIMARY KEY NOT NULL, table_name TEXT NOT NULL, record_id TEXT NOT NULL, remote_row TEXT NOT NULL, remote_rev INTEGER NOT NULL, detected_at TEXT NOT NULL);\n`
  s += `CREATE TABLE backup_history (id TEXT PRIMARY KEY NOT NULL, created_at TEXT NOT NULL, kind TEXT NOT NULL, location TEXT NOT NULL, size INTEGER NOT NULL, checksum TEXT NOT NULL, verified INTEGER NOT NULL DEFAULT 0);\n`
  void LOCAL
  return s
}
if (process.argv[1]?.endsWith('gen-migration.ts')) { mkdirSync('src-tauri/migrations', { recursive: true }); writeFileSync('src-tauri/migrations/0001_initial.sql', sql()); console.log('src-tauri/migrations/0001_initial.sql', TABLES.length, 'tables') }
