/** Petit générateur PDF sans dépendance : texte, tableaux et barres, police standard Helvetica (alphabet latin). */
const W = '278 278 355 556 556 889 667 191 333 333 389 584 278 333 278 278 556 556 556 556 556 556 556 556 556 556 278 278 584 584 584 556 1015 667 667 722 722 667 611 778 722 278 500 667 556 833 722 778 667 778 722 667 611 722 667 944 667 667 611 278 278 278 469 556 333 556 556 500 556 556 278 556 556 222 222 500 222 833 556 556 556 556 333 500 278 556 500 722 500 500 500 334 260 334 584'.split(' ').map(Number)
const WB = '278 333 474 556 556 889 722 238 333 333 389 584 278 333 278 278 556 556 556 556 556 556 556 556 556 556 333 333 584 584 584 611 975 722 722 722 722 667 611 778 722 278 556 722 611 833 722 778 667 778 722 667 611 722 667 944 667 667 611 333 278 333 584 556 333 556 611 556 611 556 333 611 611 278 278 556 278 889 611 611 611 611 389 556 333 611 556 778 556 556 500 389 280 389 584'.split(' ').map(Number)
const EXTRA: Record<string, number> = { '€': 0x80, '…': 0x85, 'Œ': 0x8c, '‘': 0x91, '’': 0x92, '“': 0x93, '”': 0x94, '•': 0x95, '–': 0x96, '—': 0x97, 'œ': 0x9c, 'Ÿ': 0x9f }
const code = (c: string) => { const n = c.codePointAt(0)!; return EXTRA[c] ?? ((n >= 32 && n < 127) || (n >= 160 && n < 256) ? n : null) }
const width = (s: string, size: number, bold: boolean) => { let w = 0; for (const c of s) { const n = c === '\u00a0' ? 32 : c.normalize('NFD').charCodeAt(0); w += n >= 32 && n < 127 ? (bold ? WB : W)[n - 32] : 'œŒ—…'.includes(c) ? 944 : c === '’' || c === '‘' ? 222 : 556 } return (w * size) / 1000 }
type RGB = [number, number, number]
const INK: RGB = [0.1, 0.16, 0.14], MUTE: RGB = [0.37, 0.43, 0.41], GREEN: RGB = [0.05, 0.42, 0.29], GOLD: RGB = [0.6, 0.44, 0.13], LINE: RGB = [0.86, 0.89, 0.87], DEEP: RGB = [0.03, 0.16, 0.12]
const PW = 595.28, PH = 841.89, M = 48
export class Pdf {
  private pages: string[] = []; private y = 0; /** Vrai si un texte contenait des caractères impossibles à afficher (arabe, émojis). */ lossy = false
  constructor(private title: string, private stamp: string) { this.page() }
  private put(s: string) { this.pages[this.pages.length - 1] += s + '\n' }
  private page() { this.pages.push(''); this.y = PH - M }
  private need(h: number) { if (this.y - h < M + 14) this.page() }
  private clean(s: string) { let o = ''; for (const c of s.replace(/[\u202f\u2009]/g, '\u00a0').replace(/−/g, '-')) { if (c === '\n' || code(c) != null) o += c; else if (!/\p{M}|\u200d|\ufe0f/u.test(c)) { this.lossy = true; o += '?' } } return o }
  private txt(s: string, x: number, y: number, size: number, bold = false, c: RGB = INK) { let e = ''; for (const ch of s) { const n = code(ch)!; e += n === 40 || n === 41 || n === 92 ? '\\' + ch : String.fromCharCode(n) } this.put(`BT /F${bold ? 2 : 1} ${size} Tf ${c.join(' ')} rg ${x.toFixed(2)} ${y.toFixed(2)} Td (${e}) Tj ET`) }
  private rect(x: number, y: number, w: number, h: number, c: RGB) { this.put(`${c.join(' ')} rg ${x.toFixed(2)} ${y.toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)} re f`) }
  private wrap(s: string, max: number, size: number, bold = false) {
    const out: string[] = []
    for (const par of s.split('\n')) { let l = ''; for (let w of par.split(' ')) { while (width(w, size, bold) > max) { let k = w.length; while (k > 1 && width(w.slice(0, k), size, bold) > max) k--; if (l) { out.push(l); l = '' } out.push(w.slice(0, k)); w = w.slice(k) } const t = l ? l + ' ' + w : w; if (width(t, size, bold) > max) { out.push(l); l = w } else l = t } out.push(l) }
    return out
  }
  cover(title: string, sub: string) { const l = this.wrap(this.clean(title), PW - 2 * M, 23, true), h = 74 + l.length * 28; this.rect(0, PH - h, PW, h, DEEP); this.rect(0, PH - h, PW, 3, GOLD); let y = PH - 48; for (const x of l) { this.txt(x, M, y, 23, true, [1, 1, 1]); y -= 28 } this.txt(this.clean(sub), M, y + 4, 11, false, [0.85, 0.9, 0.87]); this.y = PH - h - 22 }
  /** keep : hauteur du contenu qui doit rester sur la même page que le titre. */
  h2(s: string, keep = 70) { this.need(keep); this.y -= 12; this.txt(this.clean(s), M, this.y - 13, 14, true, GREEN); this.y -= 22 }
  p(s: string, o: { mute?: boolean; bold?: boolean } = {}) { for (const l of this.wrap(this.clean(s), PW - 2 * M, 10.5, o.bold)) { this.need(15); this.txt(l, M, this.y - 11, 10.5, o.bold, o.mute ? MUTE : INK); this.y -= 15 } this.y -= 4 }
  /** Tableau : première colonne à gauche, les suivantes alignées à droite. */
  table(head: string[], rows: string[][]) {
    const n = head.length - 1, full = PW - 2 * M, cw = Math.min(120, (full * 0.62) / n), first = full - cw * n, size = n > 4 ? 8 : 10
    const draw = (r: string[], bold: boolean) => { const cells = r.map((c, i) => this.wrap(this.clean(c), (i ? cw : first) - 6, size, bold)), h = Math.max(...cells.map(c => c.length)) * (size + 3.5) + 6; if (this.y - h < M + 14) { this.page(); if (!bold) draw(head, true) } cells.forEach((c, i) => c.forEach((l, k) => { const y = this.y - size - 2 - k * (size + 3.5); this.txt(l, i ? M + first + cw * i - width(l, size, bold) : M, y, size, bold, bold ? MUTE : INK) })); this.y -= h; this.rect(M, this.y, full, 0.6, LINE) }
    this.need(44); draw(head, true); rows.forEach(r => draw(r, false)); this.y -= 8
  }
  bars(title: string, pts: { x: string; y: number | null }[], f: (v: number) => string) {
    const h = 92, full = PW - 2 * M, max = Math.max(0, ...pts.map(p => p.y ?? 0)), slot = full / Math.max(1, pts.length), bw = Math.min(34, slot * 0.66); this.need(h + 44)
    this.txt(this.clean(title), M, this.y - 11, 10.5, true); this.y -= 26; const base = this.y - h
    pts.forEach((p, i) => { const x = M + slot * i + (slot - bw) / 2; if (p.y == null) { if (pts.length <= 14) this.txt('-', x + bw / 2 - 2, base + 4, 8, false, MUTE) } else { const v = max ? (Math.max(0, p.y) / max) * (h - 14) : 0; this.rect(x, base, bw, Math.max(0.8, v), GREEN); if (pts.length <= 14) { const l = this.clean(f(p.y)); if (width(l, 6.5, false) <= slot) this.txt(l, x + bw / 2 - width(l, 6.5, false) / 2, base + v + 3, 6.5, false, MUTE) } } if (pts.length <= 14 || i % 5 === 0) { const l = this.clean(p.x); this.txt(l, x + bw / 2 - width(l, 7, false) / 2, base - 10, 7, false, MUTE) } })
    this.rect(M, base, full, 0.6, LINE); this.y = base - 22
  }
  build(): Uint8Array<ArrayBuffer> {
    const n = this.pages.length, obj: string[] = [], str = (s: string) => '<feff' + [...this.clean(s)].map(c => c.charCodeAt(0).toString(16).padStart(4, '0')).join('') + '>'
    obj.push('<< /Type /Catalog /Pages 2 0 R /Lang (fr) >>', `<< /Type /Pages /Count ${n} /Kids [${this.pages.map((_, i) => `${6 + i * 2} 0 R`).join(' ')}] >>`, '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>', '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>', `<< /Title ${str(this.title)} /Producer (Renaissance 2027) >>`)
    const all = this.pages; this.pages.forEach((_, i) => { const keep = this.pages; this.pages = [all[i]]; const foot = this.clean(`${this.stamp}    Page ${i + 1} sur ${n}`); this.txt(foot, PW - M - width(foot, 8, false), 26, 8, false, MUTE); all[i] = this.pages[0]; this.pages = keep; obj.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PW} ${PH}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${7 + i * 2} 0 R >>`, `<< /Length ${all[i].length} >>\nstream\n${all[i]}endstream`) })
    let s = '%PDF-1.4\n%\xe2\xe3\xcf\xd3\n'; const at: number[] = []; obj.forEach((o, i) => { at.push(s.length); s += `${i + 1} 0 obj\n${o}\nendobj\n` }); const x = s.length
    s += `xref\n0 ${obj.length + 1}\n0000000000 65535 f \n${at.map(a => String(a).padStart(10, '0') + ' 00000 n \n').join('')}trailer\n<< /Size ${obj.length + 1} /Root 1 0 R /Info 5 0 R >>\nstartxref\n${x}\n%%EOF`
    const b = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i); return b
  }
}
