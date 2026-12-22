import { CalculationMethod, CalculationParameters, Coordinates, Madhab, PrayerTimes } from 'adhan'
import type { Row } from '../schema'
import { addDays, range } from '../dates'
export type PrayerKey = 'fajr' | 'dhuhr' | 'asr' | 'maghrib' | 'isha'
export const PRAYER_KEYS: PrayerKey[] = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha']
export const METHODS: [string, string][] = [['Algerie', 'Algérie : Fajr 18°, Isha 17°'], ['MuslimWorldLeague', 'Ligue islamique mondiale : 18°, 17°'], ['Egyptian', 'Égypte : 19,5°, 17,5°'], ['UmmAlQura', 'Umm al-Qura (La Mecque)'], ['Karachi', 'Karachi : 18°, 18°'], ['NorthAmerica', 'Amérique du Nord : 15°, 15°'], ['Turkey', 'Turquie'], ['Personnalisee', 'Angles personnalisés']]
type PS = Pick<Row<'prayer_settings'>, 'lat' | 'lng' | 'method' | 'fajr_angle' | 'isha_angle' | 'asr' | 'adj_fajr' | 'adj_dhuhr' | 'adj_asr' | 'adj_maghrib' | 'adj_isha'>
export function prayerTimes(day: string, s: PS): Record<PrayerKey | 'sunrise', Date> {
  const p = s.method === 'Algerie' ? new CalculationParameters('Other', 18, 17) : s.method === 'Personnalisee' ? new CalculationParameters('Other', s.fajr_angle ?? 18, s.isha_angle ?? 17) : (CalculationMethod as any)[s.method]() as CalculationParameters
  p.madhab = s.asr === 'hanafi' ? Madhab.Hanafi : Madhab.Shafi
  p.adjustments = { fajr: s.adj_fajr, sunrise: 0, dhuhr: s.adj_dhuhr, asr: s.adj_asr, maghrib: s.adj_maghrib, isha: s.adj_isha }
  const [y, m, d] = day.split('-').map(Number), t = new PrayerTimes(new Coordinates(s.lat, s.lng), new Date(y, m - 1, d), p)
  return { fajr: t.fajr, sunrise: t.sunrise, dhuhr: t.dhuhr, asr: t.asr, maghrib: t.maghrib, isha: t.isha }
}
export function nextPrayer(now: Date, day: string, s: PS): { key: PrayerKey; at: Date } {
  const t = prayerTimes(day, s)
  for (const k of PRAYER_KEYS) if (t[k] > now) return { key: k, at: t[k] }
  return { key: 'fajr', at: prayerTimes(addDays(day, 1), s).fajr }
}
export interface PrayerStats { recorded: number; performed: number; onTime: number; late: number; missed: number; fajr: number; fajrRecorded: number; days: number; fullDays: number }
export const performed = (s: string) => s === 'a_lheure' || s === 'en_retard'
export function prayerStats(rows: Row<'prayer_records'>[], from: string, to: string): PrayerStats {
  const r = rows.filter(x => x.date >= from && x.date <= to && x.status !== 'non_faite'), by = new Map<string, number>()
  for (const x of r) if (performed(x.status)) by.set(x.date, (by.get(x.date) ?? 0) + 1)
  const c = (f: (x: Row<'prayer_records'>) => boolean) => r.filter(f).length
  return { recorded: r.length, performed: c(x => performed(x.status)), onTime: c(x => x.status === 'a_lheure'), late: c(x => x.status === 'en_retard'), missed: c(x => x.status === 'manquee'), fajr: c(x => x.prayer === 'fajr' && performed(x.status)), fajrRecorded: c(x => x.prayer === 'fajr'), days: range(from, to).length, fullDays: [...by.values()].filter(n => n === 5).length }
}
