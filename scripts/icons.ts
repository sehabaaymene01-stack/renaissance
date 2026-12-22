// Produit les icônes et écrans de démarrage à partir de public/icon.svg, avec Edge déjà présent sur Windows.
import { chromium } from 'playwright-core'
import { mkdirSync, readFileSync } from 'node:fs'
const svg = readFileSync('public/icon.svg', 'utf8'), b = await chromium.launch({ channel: 'msedge' }), p = await b.newPage()
const shot = async (path: string, w: number, h: number, size: number) => { await p.setViewportSize({ width: w, height: h }); await p.setContent(`<body style="margin:0;background:#0f2a20;display:grid;place-items:center;height:100vh"><div style="width:${size}px;height:${size}px">${svg}</div>`); await p.screenshot({ path }) }
mkdirSync('public/splash', { recursive: true })
await shot('public/icon-192.png', 192, 192, 192); await shot('public/icon-512.png', 512, 512, 512); await shot('public/apple-touch-icon.png', 180, 180, 180); await shot('src-tauri/icon-source.png', 1024, 1024, 1024)
for (const [w, h] of [[1290, 2796], [1179, 2556], [1206, 2622], [1320, 2868], [1170, 2532], [1284, 2778], [750, 1334], [828, 1792], [1125, 2436], [1242, 2688]]) await shot(`public/splash/${w}x${h}.png`, w, h, Math.round(w * 0.42))
await b.close()
