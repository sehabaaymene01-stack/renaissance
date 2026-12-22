/** Tous les montants sont des entiers en centimes : aucune erreur d'arrondi possible. */
let CUR = 'DZD'
export const setCurrency = (c: string) => { CUR = c }
const nf = (min: number, max: number) => new Intl.NumberFormat('fr-FR', { minimumFractionDigits: min, maximumFractionDigits: max })
const n0 = nf(0, 0), n2 = nf(2, 2), n1 = nf(0, 1), nx = nf(0, 2)
export const num = (v: number) => nx.format(v)
export const num1 = (v: number) => n1.format(v)
export const fMoney = (c: number) => `${(c % 100 ? n2 : n0).format(c / 100)} ${CUR === 'DZD' ? 'DA' : CUR}`
export const pct = (v: number | null | undefined) => (v == null || !isFinite(v) ? '–' : `${Math.round(v)} %`)
export const parseNum = (s: string): number | null => { const t = s.replace(/[\s\u202f\u00a0]/g, '').replace(',', '.'); if (t === '') return null; const v = Number(t); return isFinite(v) ? v : NaN }
export const toCents = (v: number) => Math.round(v * 100)
