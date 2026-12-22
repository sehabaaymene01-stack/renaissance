import { useState } from 'react'
import { Pencil } from 'lucide-react'
import type { Row, TableName } from '../core/schema'
import { optLabel } from '../core/schema'
import { repo } from '../ui/app'
import { act, Btn, Check, Dialog, Icon, ui } from '../ui/kit'
import { edit } from '../ui/form'
import { fDur, fShort, today } from '../core/dates'
export const setDone = (t: Row<'tasks'>, on: boolean) => act(() => repo.save('tasks', { status: on ? 'fait' : 'a_faire', done_at: on ? new Date().toISOString() : null }, t.id))
export function TaskLine({ t, showDate }: { t: Row<'tasks'>; showDate?: boolean }) {
  const bits = [t.start_time, t.duration_min && fDur(t.duration_min), showDate && t.date && fShort(t.date), t.status === 'manque' && 'Manquée', t.status === 'abandonnee' && 'Retirée'].filter(Boolean)
  return <div className="row" style={{ flexWrap: 'nowrap', gap: 0 }}><div className="grow" style={{ minWidth: 0 }}><Check strike on={t.status === 'fait'} label={t.title} note={bits.join(', ')} onChange={v => void setDone(t, v)} /></div><Icon label={`Modifier ${t.title}`} onClick={() => edit('tasks', { id: t.id, title: 'Modifier la tâche' })}><Pencil size={15} /></Icon></div>
}
/** Un jour manqué : on note ce qui a empêché, puis une seule action réaliste. */
function Close({ t, close }: { t: Row<'tasks'>; close: () => void }) {
  const [why, setWhy] = useState(''), [next, setNext] = useState('')
  const save = (status: 'manque' | 'abandonnee') => act(async () => { const b = repo.batch(); await b.save('tasks', { status, missed_reason: why || null }, t.id); if (next.trim()) await b.save('tasks', { title: next.trim(), date: today(), category: t.category, goal_id: t.goal_id }); await b.commit(); close() }, next.trim() ? 'Noté. Ta prochaine action est prête.' : 'Noté.')
  return <Dialog title={t.title} onClose={close}><div className="fields"><div className="field wide"><label htmlFor="why">Qu’est-ce qui t’a empêché de la faire ?</label><textarea id="why" rows={2} value={why} onChange={e => setWhy(e.target.value)} /></div><div className="field wide"><label htmlFor="nx">Une seule action réaliste pour repartir aujourd’hui</label><input id="nx" value={next} onChange={e => setNext(e.target.value)} /></div></div><p className="note">Une tâche manquée n’est pas un objectif raté. « Retirer » veut dire que tu as choisi de ne plus la faire.</p><footer className="form-foot"><Btn onClick={() => void save('abandonnee')}>Retirer</Btn><Btn kind="main" onClick={() => void save('manque')}>Noter comme manquée</Btn></footer></Dialog>
}
export const closeTask = (t: Row<'tasks'>) => ui.show(c => <Close t={t} close={c} />)
export const quickExpense = () => edit('personal_expenses', { title: 'Noter une dépense', quick: ['amount', 'category_id', 'method', 'note'], defaults: { date: today() } })
export const Tag = ({ t, col, v, tone }: { t: TableName; col: string; v: any; tone?: string }) => <span className={'tag ' + (tone ?? '')}>{optLabel(t, col, v)}</span>
