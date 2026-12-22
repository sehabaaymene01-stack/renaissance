import type { Repo } from '../repo'
import { Mutex } from '../repo'
import type { Row } from '../schema'
import { range } from '../dates'
const mutex = new Mutex()
export class StockError extends Error { constructor(public product: string, public available: number) { super(`Stock insuffisant pour « ${product} » : ${available} disponible${available > 1 ? 's' : ''}.`) } }
/** Le stock est toujours la somme des mouvements : deux ventes hors ligne sur deux appareils s'additionnent correctement. */
export async function stockOf(repo: Repo, product_id: string) { return (await repo.store.select('inventory_movements', { eq: { product_id } })).reduce((s, m) => s + m.qty, 0) }
export async function stockMap(repo: Repo, business_id: string) { const m = new Map<string, number>(); for (const x of await repo.store.select('inventory_movements', { eq: { business_id } })) m.set(x.product_id, (m.get(x.product_id) ?? 0) + x.qty); return m }

export interface Line { product_id: string; qty: number; unit_price: number; unit_cost: number }
export interface NewSale { business_id: string; date: string; channel: Row<'sales'>['channel']; customer_id?: string | null; lines: Line[]; discount: number; delivery_cost: number; other_cost: number; paid: number; method?: string | null; notes?: string | null; allowBackorder?: boolean }
export function createSale(repo: Repo, s: NewSale) {
  return mutex.run(async () => {
    if (!s.lines.length) throw new Error('Ajoute au moins un produit.')
    const gross = s.lines.reduce((x, l) => x + l.qty * l.unit_price, 0)
    if (s.discount > gross) throw new Error('La remise dépasse le montant de la vente.')
    if (s.paid > gross - s.discount) throw new Error('Le paiement dépasse le montant de la vente.')
    const need = new Map<string, number>(); for (const l of s.lines) { if (!Number.isInteger(l.qty) || l.qty < 1) throw new Error('La quantité doit être au moins 1.'); need.set(l.product_id, (need.get(l.product_id) ?? 0) + l.qty) }
    const names = new Map<string, string>(); let back = false
    for (const [id, q] of need) { const p = await repo.get('products', id); if (!p) throw new Error('Produit introuvable.'); names.set(id, p.name); const a = await stockOf(repo, id); if (a < q) { if (!s.allowBackorder) throw new StockError(p.name, a); back = true } }
    const b = repo.batch(), { business_id, date } = s
    const sale_id = await b.save('sales', { business_id, date, channel: s.channel, customer_id: s.customer_id ?? null, discount: s.discount, delivery_cost: s.delivery_cost, other_cost: s.other_cost, notes: s.notes ?? null, backorder: back ? 1 : 0 })
    for (const l of s.lines) {
      await b.save('sale_items', { business_id, sale_id, date, product_id: l.product_id, product_name: names.get(l.product_id)!, qty: l.qty, unit_price: l.unit_price, unit_cost: l.unit_cost })
      await b.save('inventory_movements', { business_id, product_id: l.product_id, date, kind: 'vente', qty: -l.qty, unit_cost: l.unit_cost, sale_id })
    }
    if (s.paid > 0) await b.save('sale_payments', { business_id, sale_id, date, kind: 'paiement', amount: s.paid, method: s.method ?? null })
    await b.commit(); return sale_id
  })
}
export async function saleDetail(repo: Repo, sale_id: string) {
  const eq = { sale_id }, [sale, items, payments, returns] = await Promise.all([repo.get('sales', sale_id), repo.list('sale_items', { eq }), repo.list('sale_payments', { eq }), repo.list('sale_returns', { eq })])
  if (!sale) return null
  const gross = items.reduce((s, i) => s + i.qty * i.unit_price, 0), returned = returns.reduce((s, r) => s + r.amount, 0), total = gross - sale.discount, due = total - returned
  const paid = payments.reduce((s, p) => s + (p.kind === 'paiement' ? p.amount : -p.amount), 0)
  const cogs = items.reduce((s, i) => s + i.qty * i.unit_cost, 0) - returns.reduce((s, r) => s + r.cost_back, 0)
  return { sale, items, payments, returns, gross, total, returned, due, paid, remaining: due - paid, cogs, profit: due - cogs - sale.delivery_cost - sale.other_cost, status: sale.status === 'annulee' ? 'Annulée' : due - paid < 0 ? 'À rembourser' : due - paid === 0 ? 'Payée' : paid > 0 ? 'Payée en partie' : 'Non payée' }
}
export function addPayment(repo: Repo, sale_id: string, kind: 'paiement' | 'remboursement', amount: number, date: string, method?: string | null) {
  return mutex.run(async () => {
    const d = await saleDetail(repo, sale_id); if (!d) throw new Error('Vente introuvable.')
    if (amount <= 0) throw new Error('Écris un montant supérieur à zéro.')
    if (kind === 'paiement' && amount > d.remaining) throw new Error('Ce paiement dépasse le reste à payer.')
    if (kind === 'remboursement' && amount > d.paid) throw new Error('Ce remboursement dépasse ce que le client a payé.')
    await repo.save('sale_payments', { business_id: d.sale.business_id, sale_id, date, kind, amount, method: method ?? null })
  })
}
export function returnItem(repo: Repo, sale_id: string, item_id: string, qty: number, date: string, restocked: boolean, refund: number, reason?: string) {
  return mutex.run(async () => {
    const d = await saleDetail(repo, sale_id), it = d?.items.find(i => i.id === item_id); if (!d || !it) throw new Error('Vente introuvable.')
    if (d.sale.status === 'annulee') throw new Error('Cette vente est annulée.')
    const left = it.qty - d.returns.filter(r => r.item_id === item_id).reduce((s, r) => s + r.qty, 0)
    if (!Number.isInteger(qty) || qty < 1 || qty > left) throw new Error(`Il reste ${left} article(s) à retourner.`)
    // Un retour rend la valeur réellement facturée : la remise est répartie, et le dernier retour solde l'arrondi.
    const allBack = d.items.every(i => i.qty - d.returns.filter(r => r.item_id === i.id).reduce((s, r) => s + r.qty, 0) - (i.id === item_id ? qty : 0) === 0)
    const amount = allBack ? d.due : d.gross ? Math.round((qty * it.unit_price * d.total) / d.gross) : 0
    if (refund < 0 || refund > d.paid) throw new Error('Ce remboursement dépasse ce que le client a payé.')
    const b = repo.batch(), { business_id } = d.sale
    await b.save('sale_returns', { business_id, sale_id, item_id, date, qty, amount, cost_back: restocked ? qty * it.unit_cost : 0, restocked: restocked ? 1 : 0, reason: reason || null })
    await b.save('inventory_movements', { business_id, product_id: it.product_id, date, kind: 'retour', qty, unit_cost: it.unit_cost, sale_id, note: reason || null })
    if (!restocked) await b.save('inventory_movements', { business_id, product_id: it.product_id, date, kind: 'casse', qty: -qty, unit_cost: it.unit_cost, sale_id, note: 'Retour non revendable' })
    if (refund > 0) await b.save('sale_payments', { business_id, sale_id, date, kind: 'remboursement', amount: refund })
    await b.commit()
  })
}
/** Annule une vente sans rien effacer : le stock revient par un mouvement, les paiements restent visibles. */
export function cancelSale(repo: Repo, sale_id: string, date: string) {
  return mutex.run(async () => {
    const d = await saleDetail(repo, sale_id); if (!d || d.sale.status === 'annulee') return
    if (d.returns.length) throw new Error('Cette vente a déjà un retour. Termine les retours article par article.')
    if (d.paid > 0) throw new Error('Rembourse d’abord ce que le client a payé, puis annule la vente.')
    const b = repo.batch(); await b.save('sales', { status: 'annulee' }, sale_id)
    for (const i of d.items) await b.save('inventory_movements', { business_id: d.sale.business_id, product_id: i.product_id, date, kind: 'retour', qty: i.qty, unit_cost: i.unit_cost, sale_id, note: 'Vente annulée' })
    await b.commit()
  })
}
export async function addPurchase(repo: Repo, p: { business_id: string; date: string; supplier_id?: string | null; product_id: string; qty: number; unit_cost: number; paid: number; notes?: string | null }) {
  if (p.paid > p.qty * p.unit_cost) throw new Error('Le montant payé dépasse le total de l’achat.')
  const b = repo.batch(), id = await b.save('purchases', { ...p, supplier_id: p.supplier_id ?? null, notes: p.notes ?? null })
  await b.save('inventory_movements', { business_id: p.business_id, product_id: p.product_id, date: p.date, kind: 'achat', qty: p.qty, unit_cost: p.unit_cost, purchase_id: id })
  // Le prix d'achat courant suit le dernier achat ; les ventes passées gardent leur coût d'origine.
  await b.save('products', { purchase_price: p.unit_cost }, p.product_id)
  await b.commit()
}
export async function adjustStock(repo: Repo, product: Row<'products'>, kind: 'casse' | 'correction', qty: number, date: string, note: string) {
  if (!note.trim()) throw new Error('Indique le motif : il reste dans l’historique.')
  if (!Number.isInteger(qty) || qty === 0) throw new Error('Écris une quantité.')
  if (kind === 'casse') { qty = -Math.abs(qty); const a = await stockOf(repo, product.id); if (a + qty < 0) throw new StockError(product.name, a) }
  await repo.save('inventory_movements', { business_id: product.business_id, product_id: product.id, date, kind, qty, unit_cost: product.purchase_price, note })
}
export interface Pnl { sales: number; units: number; revenue: number; cogs: number; gross: number; expenses: number; net: number; daily: Map<string, number>; byProduct: Map<string, { name: string; qty: number; revenue: number }>; byChannel: Map<string, number> }
/** Chiffre d'affaires = ventes − remises − retours. Bénéfice brut = CA − coût des articles. Bénéfice net = brut − dépenses et frais de vente. */
export async function pnl(repo: Repo, business_id: string, from: string, to: string): Promise<Pnl> {
  const q = { eq: { business_id }, range: { col: 'date', from, to } }
  const [sales, items, returns, exp] = await Promise.all([repo.list('sales', q), repo.list('sale_items', q), repo.list('sale_returns', q), repo.list('business_expenses', q)])
  const ok = new Map(sales.filter(s => s.status === 'validee').map(s => [s.id, s])), r: Pnl = { sales: ok.size, units: 0, revenue: 0, cogs: 0, gross: 0, expenses: 0, net: 0, daily: new Map(), byProduct: new Map(), byChannel: new Map() }
  const add = (d: string, v: number) => { r.revenue += v; r.daily.set(d, (r.daily.get(d) ?? 0) + v) }
  for (const i of items) { const s = ok.get(i.sale_id); if (!s) continue; const v = i.qty * i.unit_price; r.units += i.qty; r.cogs += i.qty * i.unit_cost; add(s.date, v); r.byChannel.set(s.channel, (r.byChannel.get(s.channel) ?? 0) + v); const p = r.byProduct.get(i.product_id) ?? { name: i.product_name, qty: 0, revenue: 0 }; p.qty += i.qty; p.revenue += v; r.byProduct.set(i.product_id, p) }
  for (const s of ok.values()) { add(s.date, -s.discount); r.byChannel.set(s.channel, (r.byChannel.get(s.channel) ?? 0) - s.discount); r.expenses += s.delivery_cost + s.other_cost }
  for (const x of returns) { add(x.date, -x.amount); r.cogs -= x.cost_back; r.units -= x.qty }
  for (const e of exp) r.expenses += e.amount
  r.gross = r.revenue - r.cogs; r.net = r.gross - r.expenses
  return r
}
export async function inventoryValue(repo: Repo, business_id: string) {
  const st = await stockMap(repo, business_id); let value = 0, products = 0; const low: { p: Row<'products'>; qty: number }[] = []
  await repo.scan('products', { eq: { business_id } }, p => { if (p.archived) return; products++; const q = st.get(p.id) ?? 0; value += Math.max(0, q) * p.purchase_price; if (q <= p.min_stock) low.push({ p: { ...p, thumb: null }, qty: q }) })
  return { value, products, low: low.sort((a, b) => a.qty - b.qty), stock: st }
}
export const dailySeries = (m: Map<string, number>, from: string, to: string) => range(from, to).map(d => ({ x: d, y: m.get(d) ?? 0 }))
