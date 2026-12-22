import * as Warsh from 'quran-meta/warsh'
import * as Hafs from 'quran-meta/hafs'
import { surahNamesFr } from 'quran-meta/i18n'
import type { Row } from '../schema'
export type Riwaya = 'warsh' | 'hafs'
const mod = (r: Riwaya) => (r === 'hafs' ? Hafs : Warsh) as typeof Warsh
export interface Block { n: number; start: number; end: number; count: number }
export interface Structure { ayahs: number; surahs: { n: number; name: string; ar: string; count: number; first: number }[]; hizb: Block[]; juz: Block[]; pages: Block[]; quarters: Block[] }
const cache: Partial<Record<Riwaya, Structure>> = {}
const blocks = (starts: number[], total: number): Block[] => starts.map((s, i) => { const end = (starts[i + 1] ?? total + 1) - 1; return { n: i + 1, start: s, end, count: end - s + 1 } })
/** Structure réelle du Coran pour la lecture choisie : les Hizb n'ont ni le même nombre de versets ni de pages. */
export function structure(r: Riwaya): Structure {
  if (cache[r]) return cache[r]
  const m = mod(r), total = m.meta.numAyahs
  const from = (type: 'juz' | 'page' | 'rubAlHizb') => m.getListNormalised(type).map(b => b.startAyahId as number)
  const q = from('rubAlHizb')
  return (cache[r] = { ayahs: total, quarters: blocks(q, total), hizb: blocks(q.filter((_, i) => i % 4 === 0), total), juz: blocks(from('juz'), total), pages: blocks(from('page'), total),
    surahs: Array.from({ length: 114 }, (_, i) => { const s = m.getSurahMeta((i + 1) as any); return { n: i + 1, name: (surahNamesFr as any)[i + 1][0], ar: s.name, count: s.ayahCount, first: s.firstAyahId as number } }) })
}
export const ayahId = (r: Riwaya, surah: number, ayah: number) => structure(r).surahs[surah - 1].first + ayah - 1
/** Repère d'un verset à partir de son rang. */
export function locate(r: Riwaya, id: number) { const s = structure(r).surahs; let i = s.length - 1; while (s[i].first > id) i--; return { surah: i + 1, ayah: id - s[i].first + 1 } }
type Mem = Pick<Row<'quran_memorization'>, 'surah' | 'ayah_from' | 'ayah_to' | 'riwaya' | 'status'>
export const KNOWN = new Set(['memorise', 'a_revoir', 'solide'])
/** Convertit un passage vers la lecture demandée (le découpage des versets diffère entre Warsh et Hafs). */
export function span(p: Mem, to: Riwaya): [number, number] {
  const from = p.riwaya as Riwaya, max = structure(from).surahs[p.surah - 1].count, a = Math.min(p.ayah_from, max), b = Math.min(p.ayah_to, max)
  if (from === to) return [ayahId(to, p.surah, a), ayahId(to, p.surah, b)]
  const name = to === 'hafs' ? 'Hafs' : 'Warsh', edge = (ay: number, last: boolean) => { const [s, x] = mod(from).convertAyahSpanTo(p.surah as any, ay as any, name as any) as any; return ayahId(to, s, Array.isArray(x) ? x[last ? 1 : 0] : x) }
  return [edge(a, false), edge(b, true)]
}
export interface Coverage { known: Uint8Array; ayahs: number; hizb: { n: number; done: number; count: number; part: number }[]; hizbDone: number; hizbTotal: number; pagesDone: number; quartersDone: number; juzDone: number }
/** Chaque verset compte une seule fois, même si deux passages se recouvrent. */
export function coverage(rows: Mem[], r: Riwaya): Coverage {
  const s = structure(r), known = new Uint8Array(s.ayahs + 1)
  for (const p of rows) if (KNOWN.has(p.status)) { const [a, b] = span(p, r); known.fill(1, a, b + 1) }
  const pre = new Uint32Array(s.ayahs + 2); for (let i = 1; i <= s.ayahs; i++) pre[i] = pre[i - 1] + known[i]
  const inn = (b: Block) => pre[b.end] - pre[b.start - 1], full = (l: Block[]) => l.filter(b => inn(b) === b.count).length
  const hizb = s.hizb.map(b => ({ n: b.n, done: inn(b), count: b.count, part: inn(b) / b.count }))
  return { known, ayahs: pre[s.ayahs], hizb, hizbDone: full(s.hizb), hizbTotal: hizb.reduce((x, h) => x + h.part, 0), pagesDone: full(s.pages), quartersDone: full(s.quarters), juzDone: full(s.juz) }
}
/** Nombre de pages d'un passage, au prorata des versets de chaque page. */
export function pagesOf(p: Mem): number { const r = p.riwaya as Riwaya, [a, b] = span(p, r); return structure(r).pages.reduce((n, g) => n + Math.max(0, Math.min(b, g.end) - Math.max(a, g.start) + 1) / g.count, 0) }
export const passage = (p: Pick<Mem, 'surah' | 'ayah_from' | 'ayah_to' | 'riwaya'>) => { const s = structure(p.riwaya as Riwaya).surahs[p.surah - 1]; return `${s.name}, ${p.ayah_from === p.ayah_to ? `verset ${p.ayah_from}` : `versets ${p.ayah_from} à ${p.ayah_to}`}` }
export const checkPassage = (r: Riwaya, surah: number, from: number, to: number): string | null => { const s = structure(r).surahs[surah - 1]; return !s ? 'Choisis une sourate.' : from < 1 || to > s.count ? `${s.name} compte ${s.count} versets.` : to < from ? 'Le dernier verset doit suivre le premier.' : null }
