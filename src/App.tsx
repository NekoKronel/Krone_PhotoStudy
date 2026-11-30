import { lazy, Suspense, useEffect, useState } from 'react'
import { Navigate, NavLink, Route, Routes, useLocation } from 'react-router-dom'
import { categories } from './data'
import { navGroups, groupForPath } from './lib/nav'
import { Icon } from './components/Icon'
import { useSaveError } from './lib/store'
import Home from './pages/Home'
import Curriculum from './pages/Curriculum'
import CategoryPage from './pages/CategoryPage'
import TechniquePage from './pages/TechniquePage'
import Encyclopedia from './pages/Encyclopedia'
import Glossary from './pages/Glossary'
import GlossaryTerm from './pages/GlossaryTerm'
import Games from './pages/Games'
import GamePage from './pages/GamePage'
import References from './pages/References'
import ProgressPage from './pages/ProgressPage'
import Planner from './pages/Planner'
import PlanEdit from './pages/PlanEdit'
import PlanView from './pages/PlanView'
import Reviews from './pages/Reviews'
import ReviewEdit from './pages/ReviewEdit'
import Works from './pages/Works'
import WorkView from './pages/WorkView'
import Sync from './pages/Sync'
import NotFound from './pages/NotFound'
import Changelog from './pages/Changelog'

// 写真分解スタジオ・撮影レシピ・ギミック図鑑は、初回の読み込みを軽くするため遅延読み込みにする
const Studio = lazy(() => import('./pages/Studio'))
const StudioView = lazy(() => import('./pages/StudioView'))
const Recipes = lazy(() => import('./pages/Recipes'))
const LensSimulator = lazy(() => import('./pages/LensSimulator'))
const RecipeView = lazy(() => import('./pages/RecipeView'))
const Gimmicks = lazy(() => import('./pages/Gimmicks'))
const GimmickView = lazy(() => import('./pages/Gimmicks').then((m) => ({ default: m.GimmickView })))

export default function App() {
  const [menuOpen, setMenuOpen] = useState(false)
  const loc = useLocation()
  useEffect(() => {
    setMenuOpen(false)
    window.scrollTo(0, 0)
  }, [loc.pathname])

  return (
    <div className="app">
      <header className="topbar">
        <button className="menu-btn" aria-label="メニューを開く" aria-expanded={menuOpen} onClick={() => setMenuOpen((o) => !o)}>
          <span /><span /><span />
        </button>
        <NavLink to="/" className="brand">
          <svg viewBox="0 0 32 32" width="26" height="26" aria-hidden><rect width="32" height="32" rx="7" fill="var(--brand)" /><circle cx="16" cy="16" r="8" fill="none" stroke="var(--accent)" strokeWidth="3" /><circle cx="16" cy="16" r="3" fill="var(--accent)" /></svg>
          <span>VRChat Visual Academy</span>
        </NavLink>
      </header>
      <div className="shell">
        <nav className={`sidebar ${menuOpen ? 'open' : ''}`} aria-label="メインナビゲーション">
          <NavLink to="/" end className="nav-home"><Icon name="home" />ホーム</NavLink>
          {navGroups.map((g) => (
            <div key={g.id} className="nav-group" style={{ '--g': g.color } as React.CSSProperties}>
              <p className="nav-head"><span className="nav-dot" />{g.title}</p>
              <ul>
                {g.items.map((n) => (
                  <li key={n.to}><NavLink to={n.to} end={n.end}><Icon name={n.icon} />{n.label}</NavLink></li>
                ))}
              </ul>
            </div>
          ))}
          <details className="nav-group nav-cat-group" open={loc.pathname.startsWith('/learn') || loc.pathname.startsWith('/technique')}>
            <summary className="nav-head">カテゴリ一覧（12）</summary>
            <ul className="nav-cats">
              {categories.map((c) => (
                <li key={c.id}>
                  <NavLink to={`/learn/${c.id}`} style={{ '--c': c.color } as React.CSSProperties}><span className="cat-badge sm"><Icon name={c.icon} size={14} /></span>{c.order}. {c.title}</NavLink>
                </li>
              ))}
            </ul>
          </details>
        </nav>
        {menuOpen && <div className="scrim" onClick={() => setMenuOpen(false)} />}
        <main className="main" id="main" style={{ '--g': groupForPath(loc.pathname)?.color ?? 'var(--brand-2)' } as React.CSSProperties}>
          <SaveErrorBanner />
          <Suspense fallback={<div className="page"><p className="muted">読み込み中…</p></div>}>
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/learn" element={<Curriculum />} />
            <Route path="/learn/:cid" element={<CategoryPage />} />
            <Route path="/technique/:tid" element={<TechniquePage />} />
            <Route path="/techniques" element={<Encyclopedia />} />
            <Route path="/glossary" element={<Glossary />} />
            <Route path="/glossary/:id" element={<GlossaryTerm />} />
            <Route path="/games" element={<Games />} />
            <Route path="/games/:gid" element={<GamePage />} />
            <Route path="/simulator/lens" element={<LensSimulator />} />
            <Route path="/references" element={<References />} />
            <Route path="/progress" element={<ProgressPage />} />
            <Route path="/planner" element={<Planner />} />
            <Route path="/planner/:id" element={<PlanView />} />
            <Route path="/planner/:id/edit" element={<PlanEdit />} />
            <Route path="/review" element={<Reviews />} />
            <Route path="/review/:id" element={<ReviewEdit />} />
            <Route path="/works" element={<Works />} />
            <Route path="/works/:id" element={<WorkView />} />
            <Route path="/analyze" element={<Navigate to="/studio" replace />} />
            <Route path="/studio" element={<Studio />} />
            <Route path="/studio/:id" element={<StudioView />} />
            <Route path="/recipes" element={<Recipes />} />
            <Route path="/recipes/:id" element={<RecipeView />} />
            <Route path="/gimmicks" element={<Gimmicks />} />
            <Route path="/gimmicks/:id" element={<GimmickView />} />
            <Route path="/sync" element={<Sync />} />
            <Route path="/changelog" element={<Changelog />} />
            <Route path="*" element={<NotFound />} />
          </Routes>
          </Suspense>
          <footer className="footer">
            <p>VRChat Visual Academy — 本サイトの図解はすべて自作です。作例写真は外部サイトへのリンクで紹介しています。</p>
            <p className="muted">VRChatは VRChat Inc. の商標です。本サイトは非公式の学習サイトで、VRChat Inc. とは関係ありません。VRChatの仕様は公式情報を優先してください。</p>
          </footer>
        </main>
      </div>
    </div>
  )
}

/** ブラウザへの保存に失敗しているときの警告（容量不足・プライベートモードなど） */
function SaveErrorBanner() {
  const err = useSaveError()
  if (!err) return null
  return (
    <div className="save-error" role="alert">
      <strong>学習データを保存できていません。</strong>
      {err === 'quota'
        ? 'このブラウザの保存容量が足りません。このままページを閉じると、最近の変更が失われます。「学習進捗」→「進捗をファイルに保存」でバックアップし、不要な撮影計画・写真分析を削除してください。'
        : 'このブラウザでは保存が許可されていない可能性があります（プライベートモードなど）。ページを閉じると学習の記録は消えます。「学習進捗」→「進捗をファイルに保存」でバックアップできます。'}
      <NavLink to="/progress">学習進捗へ</NavLink>
    </div>
  )
}
