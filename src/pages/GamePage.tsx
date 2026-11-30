import { lazy, Suspense, type ComponentType, type LazyExoticComponent } from 'react'
import { useParams } from 'react-router-dom'
import { gameById } from '../data'
import NotFound from './NotFound'
import NotYet from './NotYet'

// 新しいゲームはここに登録し、data/games.ts の implemented を true にする
const registry: Record<string, LazyExoticComponent<ComponentType>> = {
  g01: lazy(() => import('../games/G01Composition')),
  g02: lazy(() => import('../games/G02CameraAngle')),
  g03: lazy(() => import('../games/G03Lighting')),
  g04: lazy(() => import('../games/G04Color')),
  g05: lazy(() => import('../games/G05Posing')),
  g06: lazy(() => import('../games/G06Depth')),
  g07: lazy(() => import('../games/G07Critique')),
  g08: lazy(() => import('../games/G08Challenge')),
  g09: lazy(() => import('../games/G09Silhouette')),
  g10: lazy(() => import('../games/G10ColorKey')),
  g11: lazy(() => import('../games/G11Value')),
  g12: lazy(() => import('../games/G12LineOfAction')),
  g13: lazy(() => import('../games/G13BackgroundDirector')),
}

export default function GamePage() {
  const { gid = '' } = useParams()
  const meta = gameById[gid]
  if (!meta) return <NotFound />
  const Comp = registry[gid]
  if (!meta.implemented || !Comp) return <NotYet title={meta.title} phase={meta.phase} desc={meta.summary} />
  return (
    <div className="page">
      <Suspense fallback={<p>読み込み中…</p>}><Comp /></Suspense>
    </div>
  )
}
