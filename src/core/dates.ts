let TZ = 'Africa/Algiers', WEEK = 1
export const setCalendar = (tz: string, weekStart: number) => { TZ = tz; WEEK = weekStart }
export const tz = () => TZ
export const weekStartDay = () => WEEK
const cache = new Map<string, Intl.DateTimeFormat>()
const fmt = (loc: string, o: Intl.DateTimeFormatOptions) => { const k = loc + JSON.stringify(o); let f = cache.get(k); if (!f) cache.set(k, (f = new Intl.DateTimeFormat(loc, o))); return f }
/** Jour civil (AAAA-MM-JJ) dans le fuseau choisi, indépendamment du fuseau de l'appareil. */
export const dayOf = (d: Date | number, zone = TZ) => fmt('en-CA', { timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(d)
export const today = () => dayOf(Date.now())
export const timeOf = (d: Date | number, zone = TZ) => fmt('fr-FR', { timeZone: zone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(d)
const utc = (d: string) => new Date(d + 'T00:00:00Z')
export const isDay = (s: unknown): s is string => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && !isNaN(+utc(s)) && utc(s).toISOString().slice(0, 10) === s
export const addDays = (d: string, n: number) => { const x = utc(d); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10) }
export const diffDays = (a: string, b: string) => Math.round((+utc(b) - +utc(a)) / 864e5)
export const weekday = (d: string) => utc(d).getUTCDay()
export const weekOf = (d: string, start = WEEK) => addDays(d, -((weekday(d) - start + 7) % 7))
export const monthOf = (d: string) => d.slice(0, 7) + '-01'
export const monthEnd = (d: string) => { const x = utc(monthOf(d)); x.setUTCMonth(x.getUTCMonth() + 1); x.setUTCDate(0); return x.toISOString().slice(0, 10) }
export const addMonths = (d: string, n: number) => { const x = utc(monthOf(d)); x.setUTCMonth(x.getUTCMonth() + n); return x.toISOString().slice(0, 10) }
export const range = (from: string, to: string) => { const o: string[] = []; for (let d = from; d <= to; d = addDays(d, 1)) o.push(d); return o }
export const fDay = (d: string, o: Intl.DateTimeFormatOptions = { weekday: 'long', day: 'numeric', month: 'long' }) => fmt('fr-FR', { timeZone: 'UTC', ...o }).format(utc(d))
export const fShort = (d: string) => fDay(d, { day: 'numeric', month: 'short' })
export const fFull = (d: string) => fDay(d, { day: 'numeric', month: 'long', year: 'numeric' })
export const fMonth = (d: string) => fDay(d, { month: 'long', year: 'numeric' })
export const fStamp = (iso: string) => `${fShort(dayOf(new Date(iso)))} à ${timeOf(new Date(iso))}`
export const toMin = (hm: string) => { const [h, m] = hm.split(':').map(Number); return h * 60 + m }
export const toHM = (min: number) => { const m = ((Math.round(min) % 1440) + 1440) % 1440; return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}` }
export const fDur = (min: number) => { const m = Math.round(min); return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? ' ' + String(m % 60).padStart(2, '0') : ''}` }
/** Date hégirienne (calendrier Umm al-Qura), avec correction manuelle en jours. */
export function hijri(d: string, offset = 0): { day: number; month: number; year: number; text: string } {
  const x = utc(addDays(d, offset))
  const p = Object.fromEntries(fmt('en-u-ca-islamic-umalqura-nu-latn', { timeZone: 'UTC', day: 'numeric', month: 'numeric', year: 'numeric' }).formatToParts(x).map(q => [q.type, q.value]))
  const day = +p.day, month = +p.month, year = parseInt(p.year)
  return { day, month, year, text: `${day} ${HIJRI[month - 1]} ${year}` }
}
export const HIJRI = ['Mouharram', 'Safar', 'Rabi al-awwal', 'Rabi ath-thani', 'Joumada al-oula', 'Joumada ath-thania', 'Rajab', 'Chaabane', 'Ramadan', 'Chawwal', 'Dhou al-qi’da', 'Dhou al-hijja']
export const WEEKDAYS = [['1', 'Lundi'], ['2', 'Mardi'], ['3', 'Mercredi'], ['4', 'Jeudi'], ['5', 'Vendredi'], ['6', 'Samedi'], ['0', 'Dimanche']] as const
