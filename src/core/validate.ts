import { def, type TableName } from './schema'
import { isDay } from './dates'
/** Règles communes aux deux applications. Renvoie les erreurs par colonne, en français. */
export function validate(t: TableName, row: Record<string, any>): Record<string, string> {
  const e: Record<string, string> = {}
  for (const [k, c] of Object.entries(def(t).cols)) {
    const v = row[k]
    if (v == null || v === '') { if (c.req) e[k] = 'Ce champ est obligatoire.'; continue }
    switch (c.kind) {
      case 'int': case 'money': case 'bool': case 'real': {
        if (typeof v !== 'number' || !isFinite(v)) { e[k] = 'Écris un nombre valide.'; break }
        if (c.kind !== 'real' && !Number.isSafeInteger(v)) { e[k] = 'Écris un nombre entier.'; break }
        if (c.kind === 'bool' && v !== 0 && v !== 1) e[k] = 'Valeur invalide.'
        const s = c.kind === 'money' ? 100 : 1
        if (c.min != null && v < c.min) e[k] = `Le minimum est ${c.min / s}.`
        if (c.max != null && v > c.max) e[k] = `Le maximum est ${c.max / s}.`
        break
      }
      case 'date': if (!isDay(v)) e[k] = 'Date invalide.'; break
      case 'time': if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(v)) e[k] = 'Heure invalide.'; break
      case 'enum': if (!c.options!.some(o => o[0] === v)) e[k] = 'Choisis une option de la liste.'; break
      case 'tags': if (!Array.isArray(v) || v.some(x => typeof x !== 'string')) e[k] = 'Liste invalide.'; break
      case 'blob': if (typeof v !== 'string') e[k] = 'Fichier invalide.'; break
      default: if (typeof v !== 'string') e[k] = 'Texte invalide.'; else if (v.length > 20000) e[k] = 'Texte trop long.'
    }
  }
  if (t === 'quran_memorization' && row.ayah_to < row.ayah_from) e.ayah_to = 'Le dernier verset doit suivre le premier.'
  if (t === 'fasting_goals' && row.end_date < row.start_date) e.end_date = 'La fin doit suivre le début.'
  return e
}
export class ValidationError extends Error { constructor(public fields: Record<string, string>, t: TableName) { super(Object.entries(fields).map(([k, m]) => `${def(t).cols[k]?.label ?? k} : ${m}`).join(' ')) } }
