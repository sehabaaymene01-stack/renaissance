import { createRoot } from 'react-dom/client'
import { Component, type ReactNode } from 'react'
import '@fontsource/marcellus/latin.css'
import '@fontsource/marcellus/latin-ext.css'
import '@fontsource-variable/figtree/wght.css'
import '@fontsource/amiri/arabic-400.css'
import './styles/app.css'
import { boot } from './ui/app'
import { App } from './App'
import { isDesktop } from './platform'
const root = createRoot(document.getElementById('root')!)
class Guard extends Component<{ children: ReactNode }, { e: Error | null }> {
  state = { e: null as Error | null }
  static getDerivedStateFromError(e: Error) { return { e } }
  render() { return this.state.e ? <Fail e={this.state.e} /> : this.props.children }
}
const Fail = ({ e }: { e: Error }) => <div className="gate"><div className="gate-box"><h1>L’application s’est arrêtée</h1><p>Tes données sont toujours enregistrées. Recharge la page pour continuer.</p><p className="note">Détail technique : {e.name}</p><button className="btn btn-main" onClick={() => location.reload()}>Recharger</button></div></div>
boot().then(() => root.render(<Guard><App /></Guard>), e => root.render(<Fail e={e} />))
if (!isDesktop && import.meta.env.PROD && 'serviceWorker' in navigator) void navigator.serviceWorker.register('./sw.js', { scope: './', updateViaCache: 'none' }).then(r => { const tell = () => r.waiting && navigator.serviceWorker.controller && dispatchEvent(new CustomEvent('renaissance-maj', { detail: r.waiting })); tell(); r.addEventListener('updatefound', () => r.installing?.addEventListener('statechange', tell)) }).catch(() => {})
