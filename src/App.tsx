import { Component, lazy, Suspense, type ReactNode, useEffect, useRef, useState } from 'react'
import { BookOpen, BriefcaseBusiness, CalendarDays, ChartNoAxesCombined, Dumbbell, FileText, Goal, HeartHandshake, House, Languages, LockKeyhole, Menu, MoonStar, NotebookPen, Rocket, Settings2, ShieldCheck, Store, Wallet } from 'lucide-react'
import { autoBackup, applySettings, go, repo, rowDefaults, syncNow, useBizName, useRoute, useSync, useVault } from './ui/app'
import { Btn, Dialog, Loading, Star, ui, UiHost } from './ui/kit'
import { fStamp } from './core/dates'
import { LockScreen, Onboarding } from './pages/Entry'
import Dashboard from './pages/Dashboard'
const P = { planning: lazy(() => import('./pages/Planning')), objectifs: lazy(() => import('./pages/Goals')), deen: lazy(() => import('./pages/Deen')), corps: lazy(() => import('./pages/Body')), activite: lazy(() => import('./pages/Business')), projet: lazy(() => import('./pages/Second')), finances: lazy(() => import('./pages/Finance')), espagnol: lazy(() => import('./pages/Spanish')), progres: lazy(() => import('./pages/Growth')), famille: lazy(() => import('./pages/Family')), sommeil: lazy(() => import('./pages/Sleep')), dossier: lazy(() => import('./pages/Military')), parcours: lazy(() => import('./pages/Private')), bilans: lazy(() => import('./pages/Reports')), reglages: lazy(() => import('./pages/Settings')) }
const NAV = [[['', 'Tableau de bord', House], ['planning', 'Planning', CalendarDays], ['objectifs', 'Objectifs', Goal]],
  [['deen', 'Deen', BookOpen], ['corps', 'Corps et genou', Dumbbell], ['parcours', 'Mon Parcours', ShieldCheck], ['sommeil', 'Sommeil et temps', MoonStar]],
  [['activite', 'Mon activité', Store], ['projet', 'Second projet', Rocket], ['finances', 'Finances', Wallet]],
  [['espagnol', 'Espagnol', Languages], ['progres', 'Développement', NotebookPen], ['famille', 'Famille et vie', HeartHandshake], ['dossier', 'Dossier militaire', FileText]],
  [['bilans', 'Bilans', ChartNoAxesCombined], ['reglages', 'Réglages', Settings2]]] as const
const SYNC = { off: 'Données sur cet appareil', idle: 'Synchronisé', running: 'Synchronisation…', offline: 'Hors ligne', error: 'Synchronisation à vérifier', auth: 'Reconnexion nécessaire' }
export function App() {
  const v = useVault(), [setup, setSetup] = useState(!v.envelope)
  return <>{setup ? <Onboarding onDone={() => setSetup(false)} /> : !v.isOpen ? <LockScreen /> : <Shell />}<UiHost /></>
}
function Shell() {
  const [path = '', ...rest] = useRoute(), sync = useSync(), v = useVault(), [menu, setMenu] = useState(false), [update, setUpdate] = useState<ServiceWorker | null>(null), idle = useRef(Date.now())
  useEffect(() => { void rowDefaults('settings').then(applySettings); void autoBackup().catch(() => ui.toast('La sauvegarde automatique a échoué. Fais-en une dans Réglages.', true)); void syncNow(true)
    const f = (e: Event) => setUpdate((e as CustomEvent).detail); addEventListener('renaissance-maj', f); return () => removeEventListener('renaissance-maj', f) }, [])
  // Verrouillage après inactivité ; la section privée se ferme plus vite, dès qu'on la quitte ou qu'on masque l'application.
  useEffect(() => {
    let mins = 15; void repo.getMeta<number>('autolock').then(m => { mins = m ?? 15 }); const seen = () => { idle.current = Date.now() }, ev = ['pointerdown', 'keydown', 'scroll'] as const; ev.forEach(e => addEventListener(e, seen, { capture: true, passive: true }))
    const refresh = () => void repo.getMeta<number>('autolock').then(m => { mins = m ?? 15 }), off = repo.subscribe(t => { if (t.has('meta')) refresh() })
    const i = setInterval(() => { const d = (Date.now() - idle.current) / 60000; if (d > 5) v.lockPrivate(); if (mins && d > mins) v.lock() }, 5000), hide = () => { if (document.hidden) v.lockPrivate() }
    document.addEventListener('visibilitychange', hide); return () => { ev.forEach(e => removeEventListener(e, seen, { capture: true })); off(); clearInterval(i); document.removeEventListener('visibilitychange', hide) }
  }, [])
  useEffect(() => { setMenu(false); if (path !== 'parcours' && !(path === 'bilans' && rest[0] === 'annee') && !(path === 'reglages')) v.lockPrivate() }, [path, rest[0]])
  const biz = useBizName(), label = (k: string, l: string) => (k === 'activite' ? <span className="clip" title={biz}>{biz}</span> : l), Pg = P[path as keyof typeof P], items = (wrap?: 'drawer') => NAV.flatMap((g, i) => wrap ? g.map(([k, l, I]) => <a key={k} href={'#/' + k} aria-current={k === path ? 'page' : undefined}><I size={18} />{label(k, l)}</a>) : [<ul key={i}>{g.map(([k, l, I]) => <li key={k}><a href={'#/' + k} aria-current={k === path ? 'page' : undefined}><I size={18} />{label(k, l)}</a></li>)}</ul>])
  return <div className="shell"><aside className="side"><a className="brand" href="#/"><Star size={34} /><div><b>Renaissance</b><span>2027</span></div></a><nav aria-label="Navigation principale">{items()}</nav>
    <div className="side-foot"><button type="button" onClick={() => go('reglages/synchro')} title={sync.message}><i className={'dot ' + sync.status} />{SYNC[sync.status]}{sync.status === 'idle' && sync.last ? `, ${fStamp(sync.last)}` : ''}</button><button type="button" onClick={() => v.lock()}><LockKeyhole size={15} />Verrouiller</button></div></aside>
    <main>{update && <div className="callout row" style={{ marginBottom: '1rem' }}><span className="grow">Une nouvelle version est prête.</span><Btn onClick={() => { navigator.serviceWorker.addEventListener('controllerchange', () => location.reload()); update.postMessage('activer') }}>Mettre à jour</Btn></div>}
      <Suspense fallback={<div className="page"><Loading /></div>}><PageGuard key={path}>{Pg ? <Pg /> : <Dashboard />}</PageGuard></Suspense></main>
    <nav className="bottom" aria-label="Navigation principale">{([['', 'Accueil', House], ['planning', 'Planning', CalendarDays], ['deen', 'Deen', BookOpen], ['activite', 'Activité', BriefcaseBusiness]] as const).map(([k, l, I]) => <a key={k} href={'#/' + k} aria-current={k === path ? 'page' : undefined}><I size={21} />{l}</a>)}<button type="button" onClick={() => setMenu(true)} aria-haspopup="dialog"><Menu size={21} />Menu</button></nav>
    {menu && <Dialog title="Menu" onClose={() => setMenu(false)}><nav className="drawer" onClick={() => setMenu(false)}>{items('drawer')}</nav><footer className="form-foot"><Btn onClick={() => go('reglages/synchro')}><i className={'dot ' + sync.status} />{SYNC[sync.status]}</Btn><Btn onClick={() => v.lock()}><LockKeyhole size={16} />Verrouiller</Btn></footer></Dialog>}</div>
}

/** Une erreur sur un écran n'empêche pas d'utiliser les autres. */
class PageGuard extends Component<{ children: ReactNode }, { e: Error | null }> {
  state = { e: null as Error | null }
  static getDerivedStateFromError(e: Error) { return { e } }
  render() { return this.state.e ? <div className="page"><h1>Cet écran ne s’affiche pas</h1><p>Tes données sont intactes et les autres écrans fonctionnent.</p><p className="note">Détail technique : {this.state.e.name}</p><div className="row"><Btn kind="main" onClick={() => this.setState({ e: null })}>Réessayer</Btn></div></div> : this.props.children }
}
