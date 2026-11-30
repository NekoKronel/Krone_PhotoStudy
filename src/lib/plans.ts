import { getState, logEvent, uid, update, type Review, type ShootPlan, type Work } from './store'
import { deleteImage, isIdb } from './imageStore'
import { challenges } from '../data'
import { palettePresets } from '../data/planner'

/** 計画・振り返りのどこからも参照されていない画像だけを削除する（複製した計画は画像を共有するため） */
export async function gcImages(candidates: (string | undefined)[]) {
  const s = getState()
  const used = new Set<string>()
  s.plans.forEach((p) => [...p.refImages, p.sketch, p.resultImage].forEach((r) => r && used.add(r)))
  s.reviews.forEach((r) => r.image && used.add(r.image))
  s.works.forEach((w) => used.add(w.image))
  s.analyses.forEach((a) => { used.add(a.image); if (a.after) used.add(a.after.image) })
  for (const c of candidates) if (c && isIdb(c) && !used.has(c)) await deleteImage(c)
}

export function createPlan(opts: { challengeId?: string } = {}): string {
  const ch = challenges.find((c) => c.id === opts.challengeId)
  const p = palettePresets[0]
  const plan: ShootPlan = {
    id: uid(), title: ch ? `課題：${ch.title}` : '新しい撮影計画', createdAt: Date.now(), updatedAt: Date.now(),
    fields: ch ? { theme: ch.title, vision: `ヒント：${ch.hint}` } : {},
    colors: { main: p.main, sub: p.sub, accent: p.accent }, refImages: [], techniques: ch ? [...ch.techniques] : [],
    status: 'planning', challengeId: ch?.id,
  }
  update((s) => ({ ...s, plans: [plan, ...s.plans] }))
  logEvent('plan', plan.id)
  return plan.id
}

export function updatePlan(id: string, patch: Partial<ShootPlan> | ((p: ShootPlan) => Partial<ShootPlan>)) {
  update((s) => ({ ...s, plans: s.plans.map((p) => (p.id === id ? { ...p, ...(typeof patch === 'function' ? patch(p) : patch), updatedAt: Date.now() } : p)) }))
}

export function duplicatePlan(id: string): string | undefined {
  const src = getState().plans.find((p) => p.id === id)
  if (!src) return
  const copy: ShootPlan = { ...src, id: uid(), title: `${src.title}（コピー）`, createdAt: Date.now(), updatedAt: Date.now(), status: 'planning', resultImage: undefined, reviewId: undefined, fields: { ...src.fields }, refImages: [...src.refImages], techniques: [...src.techniques], colors: { ...src.colors } }
  update((s) => ({ ...s, plans: [copy, ...s.plans] }))
  return copy.id
}

export async function deletePlan(id: string) {
  const p = getState().plans.find((x) => x.id === id)
  if (!p) return
  update((s) => ({ ...s, plans: s.plans.filter((x) => x.id !== id), reviews: s.reviews.map((r) => (r.planId === id ? { ...r, planId: undefined } : r)) }))
  await gcImages([...p.refImages, p.sketch, p.resultImage])
}

export async function replacePlanImage(id: string, key: 'sketch' | 'resultImage', ref: string | undefined) {
  const old = getState().plans.find((p) => p.id === id)?.[key]
  updatePlan(id, (p) => ({ [key]: ref, ...(key === 'resultImage' && ref && p.status === 'planning' ? { status: 'shot' as const } : {}) }))
  if (old && old !== ref) await gcImages([old])
}

export async function removeRefImage(id: string, ref: string) {
  updatePlan(id, (p) => ({ refImages: p.refImages.filter((r) => r !== ref) }))
  await gcImages([ref])
}

// ---- 振り返り ----
export function createReview(planId?: string, workId?: string): string {
  const work = getState().works.find((w) => w.id === workId)
  const plan = getState().plans.find((p) => p.id === (planId ?? work?.planId))
  const r: Review = { id: uid(), at: Date.now(), title: work ? `${work.title} の振り返り` : plan ? `${plan.title} の振り返り` : '作品の振り返り', planId: plan?.id, image: work?.image ?? plan?.resultImage, checks: {}, notes: { good: '', improve: '', next: '' }, workId: work?.id }
  update((s) => ({ ...s, reviews: [r, ...s.reviews], plans: s.plans.map((p) => (p.id === plan?.id ? { ...p, reviewId: r.id, status: 'reviewed' } : p)), works: s.works.map((w) => (w.id === work?.id ? { ...w, reviewId: r.id } : w)) }))
  logEvent('review', r.id)
  return r.id
}

export function updateReview(id: string, patch: Partial<Review> | ((r: Review) => Partial<Review>)) {
  update((s) => ({ ...s, reviews: s.reviews.map((r) => (r.id === id ? { ...r, ...(typeof patch === 'function' ? patch(r) : patch) } : r)) }))
}

export async function setReviewImage(id: string, ref: string | undefined) {
  const old = getState().reviews.find((r) => r.id === id)?.image
  updateReview(id, { image: ref })
  if (old && old !== ref) await gcImages([old])
}

export async function deleteReview(id: string) {
  const r = getState().reviews.find((x) => x.id === id)
  if (!r) return
  update((s) => ({ ...s, works: s.works.map((w) => (w.reviewId === id ? { ...w, reviewId: undefined } : w)), reviews: s.reviews.filter((x) => x.id !== id), plans: s.plans.map((p) => (p.reviewId === id ? { ...p, reviewId: undefined, status: p.resultImage ? 'shot' : 'planning' } : p)) }))
  await gcImages([r.image])
}

// ---- 作品（ギャラリー） ----
export function createWork(image: string, init: Partial<Work> = {}): string {
  const w: Work = { id: uid(), title: '無題の作品', image, createdAt: Date.now(), shotAt: new Date().toISOString().slice(0, 10), tags: [], note: '', ...init }
  update((s) => ({ ...s, works: [w, ...s.works] }))
  logEvent('work', w.id)
  return w.id
}
export function updateWork(id: string, patch: Partial<Work>) {
  update((s) => ({ ...s, works: s.works.map((w) => (w.id === id ? { ...w, ...patch } : w)) }))
}
export async function replaceWorkImage(id: string, ref: string) {
  const old = getState().works.find((w) => w.id === id)?.image
  updateWork(id, { image: ref })
  if (old && old !== ref) await gcImages([old])
}
export async function deleteWork(id: string) {
  const w = getState().works.find((x) => x.id === id)
  if (!w) return
  update((s) => ({ ...s, works: s.works.filter((x) => x.id !== id), reviews: s.reviews.map((r) => (r.workId === id ? { ...r, workId: undefined } : r)) }))
  await gcImages([w.image])
}
