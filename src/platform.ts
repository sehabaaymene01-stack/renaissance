import { invoke } from '@tauri-apps/api/core'
import type { Store } from './core/store/types'
export const isDesktop = '__TAURI_INTERNALS__' in window
export const isStandalone = isDesktop || matchMedia('(display-mode: standalone)').matches || (navigator as any).standalone === true
export async function openStore(): Promise<Store> {
  if (isDesktop) { const { SqliteStore } = await import('./core/store/sqlite'); return new SqliteStore({ query: (sql, params) => invoke('db_query', { sql, params }), batch: statements => invoke('db_batch', { statements }) }) }
  const { openIdb } = await import('./core/store/idb'); const s = await openIdb(); void navigator.storage?.persist?.().catch(() => {}); return s
}
/** Enregistre un fichier. Renvoie une phrase indiquant où il se trouve. */
export async function saveFile(name: string, data: string | Uint8Array<ArrayBuffer>, mime: string): Promise<string> {
  const bytes = typeof data === 'string' ? new TextEncoder().encode(data) : data
  if (isDesktop) return `Fichier enregistré : ${await invoke<string>('save_export', bytes, { headers: { 'x-name': encodeURIComponent(name) } })}`
  const file = new File([bytes], name, { type: mime })
  if (/iPhone|iPad|Android/.test(navigator.userAgent) && navigator.canShare?.({ files: [file] })) { try { await navigator.share({ files: [file] }); return 'Fichier transmis.' } catch (e) { if ((e as Error).name === 'AbortError') return 'Partage annulé. Aucun fichier enregistré.' } }
  const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000)
  return `« ${name} » est dans tes téléchargements.`
}
export function pickFile(accept: string): Promise<File | null> { return new Promise(ok => { const i = document.createElement('input'); i.type = 'file'; i.accept = accept; i.onchange = () => ok(i.files?.[0] ?? null); i.oncancel = () => ok(null); i.click() }) }
/** Réduit une photo : grande version (1280 px) et miniature (240 px). */
export async function shrink(f: File): Promise<{ full: string; thumb: string; mime: string }> {
  let bmp: ImageBitmap; try { bmp = await createImageBitmap(f, { imageOrientation: 'from-image' }) } catch { throw new Error('Cette image ne peut pas être lue. Essaie un fichier JPEG ou PNG.') }
  const draw = (max: number, q: number) => { const k = Math.min(1, max / Math.max(bmp.width, bmp.height)), c = document.createElement('canvas'); c.width = Math.max(1, Math.round(bmp.width * k)); c.height = Math.max(1, Math.round(bmp.height * k)); const g = c.getContext('2d')!; g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(bmp, 0, 0, c.width, c.height); return c.toDataURL('image/jpeg', q) }
  const out = { full: draw(1280, 0.8), thumb: draw(240, 0.72), mime: 'image/jpeg' }; bmp.close(); return out
}
export const native = { invoke }
