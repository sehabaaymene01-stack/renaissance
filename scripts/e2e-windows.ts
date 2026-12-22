/**
 * Teste la vraie application Windows (Tauri + SQLite) : création du coffre, écriture, sauvegarde, fermeture, réouverture.
 * Utilise une copie d'essai avec son propre dossier de données : l'application installée n'est jamais touchée.
 * Préparer la copie : npx tauri build --no-bundle --config scripts/essai.tauri.json, puis copier l'exe vers test-results/renaissance-essai.exe.
 * Efface seulement ce que ce test a créé.
 */
import { chromium, type Page } from 'playwright-core'
import { spawn, type ChildProcess } from 'node:child_process'
import { existsSync, readFileSync, readdirSync, rmSync } from 'node:fs'
import { join, resolve } from 'node:path'
const ID = 'dz.renaissance.essai', dirs = [join(process.env.APPDATA!, ID), join(process.env.LOCALAPPDATA!, ID)]
if (dirs.some(existsSync)) { console.log('Arrêt : des données existent déjà dans ' + dirs.filter(existsSync).join(' et ') + '. Rien n’a été touché.'); process.exit(2) }
const exe = resolve('test-results/renaissance-essai.exe'), PASS = 'phrase de test 2027', PORT = 9337, wait = (ms: number) => new Promise(r => setTimeout(r, ms))
let child: ChildProcess | null = null
const btn = (p: Page, n: string, s = '') => (s ? p.locator(s) : p.locator('body')).getByRole('button', { name: n, exact: true }).first()
async function start() {
  child = spawn(exe, [], { env: { ...process.env, WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS: `--remote-debugging-port=${PORT}` } })
  for (let i = 0; i < 40; i++) { try { const b = await chromium.connectOverCDP(`http://127.0.0.1:${PORT}`), p = b.contexts()[0].pages()[0]; if (p) { p.setDefaultTimeout(10000); return { b, p } } } catch { /* la fenêtre démarre */ } await wait(500) }
  throw new Error('La fenêtre ne s’est pas ouverte.')
}
async function stop() { const c = child; child = null; if (!c || c.exitCode != null) return; const end = new Promise(r => c.once('exit', r)); c.kill(); await end; await wait(1500) }
let bad = 0; const errors: string[] = []
try {
  let { p } = await start(); p.on('pageerror', e => errors.push(e.message)); p.on('console', m => { if (m.type() === 'error') errors.push(m.text()) })
  await btn(p, 'Commencer ma Renaissance').click(); await p.getByLabel('Prénom ou surnom').fill('Test'); await btn(p, 'Continuer').click(); await p.getByLabel('Ville').selectOption({ label: 'Alger' }); for (let i = 0; i < 2; i++) await btn(p, 'Continuer').click()
  await p.getByLabel('Mot de passe principal').fill(PASS); await p.getByLabel('Répète le mot de passe').fill(PASS); await btn(p, 'Créer mon coffre').click(); await p.getByTestId('code').waitFor()
  await p.getByText('J’ai noté ce code').click(); await btn(p, 'Continuer').click(); await p.getByLabel('PIN privé').fill('246810'); await p.getByLabel('Répète le PIN').fill('246810'); await btn(p, 'Protéger cette section').click(); await p.getByTestId('code').waitFor(); await p.getByText('J’ai noté ce code').click(); await btn(p, 'Entrer dans mon espace').click(); await p.locator('.shell').waitFor()
  console.log('OK  coffre créé')
  await p.evaluate(() => { location.hash = '#/finances/depenses' }); await btn(p, 'Noter une dépense').click(); await p.locator('dialog').getByLabel('Montant (DA)').fill('1234'); await p.locator('dialog').getByLabel('Catégorie').selectOption({ label: 'Transport' }); await p.locator('dialog').getByLabel('Note').fill('SECRETTEST'); await btn(p, 'Enregistrer', 'dialog').click(); await p.getByText('SECRETTEST').first().waitFor()
  console.log('OK  dépense écrite'); await p.evaluate(() => { location.hash = '#/reglages/sauvegardes' }); await btn(p, 'Sauvegarder maintenant').click(); await p.getByText(/Manuelle/).first().waitFor()
  const saves = readdirSync(join(dirs[0], 'sauvegardes')); if (!saves.length) throw new Error('Aucun fichier de sauvegarde.'); console.log(`OK  ${saves.length} sauvegarde(s) sur le disque`)
  await stop()
  for (const f of readdirSync(dirs[0]).filter(f => f.startsWith('renaissance.db'))) if (readFileSync(join(dirs[0], f)).includes('SECRETTEST')) throw new Error('Texte lisible dans ' + f)
  console.log('OK  la note est illisible dans la base')
  ;({ p } = await start()); await p.getByLabel('Mot de passe principal').fill(PASS); await btn(p, 'Ouvrir').click(); await p.locator('.shell').waitFor(); await p.evaluate(() => { location.hash = '#/finances/depenses' }); await p.getByText('SECRETTEST').first().waitFor()
  const cut = await p.evaluate(() => { const s = document.querySelector('.side')!; return s.scrollHeight - s.clientHeight }); if (cut > 1) throw new Error('Menu coupé de ' + cut + ' px'); console.log('OK  données présentes après fermeture et réouverture'); await p.evaluate(() => { location.hash = '' }); await wait(1200); await p.screenshot({ path: 'test-results/captures/windows.png' })
  if (errors.length) throw new Error('Erreurs de console : ' + [...new Set(errors)].join(' | '))
} catch (e) { bad = 1; console.log('ÉCHEC  ' + (e as Error).message) } finally { await stop(); for (const d of dirs) rmSync(d, { recursive: true, force: true, maxRetries: 10, retryDelay: 500 }) }
process.exit(bad)
