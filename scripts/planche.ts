/** Assemble les captures d'écran en planches pour une relecture visuelle : node scripts/planche.ts pc 3 640 440 */
import { chromium } from 'playwright-core'
import { readdirSync, mkdirSync } from 'node:fs'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
const [pre = 'pc', cols = '3', w = '640', h = '440'] = process.argv.slice(2), dir = resolve('test-results/captures'), files = readdirSync(dir).filter(f => f.startsWith(pre)).sort(), n = +cols * 3
mkdirSync('test-results/planches', { recursive: true })
const b = await chromium.launch({ channel: 'msedge' }), p = await b.newPage({ viewport: { width: +cols * (+w + 8), height: 800 } }); await p.goto(pathToFileURL(resolve(dir, files[0])).href)
const { writeFileSync } = await import('node:fs')
for (let i = 0; i * n < files.length; i++) { const f = resolve('test-results/planches/x.html'); writeFileSync(f, `<body style="margin:0;display:grid;grid-template-columns:repeat(${cols},${w}px);gap:8px;font:12px Arial">${files.slice(i * n, i * n + n).map(x => `<div>${x}<div style="height:${h}px;overflow:hidden"><img src="../captures/${x}" style="width:100%"></div></div>`).join('')}`); await p.goto(pathToFileURL(f).href); await p.screenshot({ path: `test-results/planches/${pre}${i}.png`, fullPage: true }) }
await b.close()
