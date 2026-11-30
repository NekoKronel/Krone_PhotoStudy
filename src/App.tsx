import { useEffect, useState } from 'react'
import { NavLink, Route, Routes, useLocation } from 'react-router-dom'
import { categories } from './data'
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
import Analyze from './pages/Analyze'
import Sync from './pages/Sync'
import NotFound from './pages/NotFound'

const mainNav: { to: string; label: string; end?: boolean; soon?: boolean }[] = [
  { to: '/', label: 'ホーム', end: true },
  { to: '/learn', label: '学習カリキュラム' },
  { to: '/techniques', label: '技法図鑑' },
  { to: '/games', label: 'ミニゲーム・練習室' },
  { to: '/glossary', label: '用語辞典' },
  { to: '/planner', label: 'ビジュアルプランナー' },
  { to: '/review', label: '作品分析・振り返り' },
  { to: '/works', label: '作品ギャラリー' },
  { to: '/analyze', label: '写真分析' },
  { to: '/progress', label: '学習進捗' },
  { to: '/references', label: '参考資料' },
  { to: '/sync', label: 'アカウント・同期' },
]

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
          <ul>
            {mainNav.map((n) => (
              <li key={n.to}>
                <NavLink to={n.to} end={n.end}>
                  {n.label}{n.soon && <span className="chip small soon">準備中</span>}
                </NavLink>
              </li>
            ))}
          </ul>
          <p className="nav-head">カテゴリ</p>
          <ul className="nav-cats">
            {categories.map((c) => (
              <li key={c.id}>
                <NavLink to={`/learn/${c.id}`}><span className="cat-icon" aria-hidden>{c.icon}</span>{c.order}. {c.title}</NavLink>
              </li>
            ))}
          </ul>
        </nav>
        {menuOpen && <div className="scrim" onClick={() => setMenuOpen(false)} />}
        <main className="main" id="main">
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
            <Route path="/references" element={<References />} />
            <Route path="/progress" element={<ProgressPage />} />
            <Route path="/planner" element={<Planner />} />
            <Route path="/planner/:id" element={<PlanView />} />
            <Route path="/planner/:id/edit" element={<PlanEdit />} />
            <Route path="/review" element={<Reviews />} />
            <Route path="/review/:id" element={<ReviewEdit />} />
            <Route path="/works" element={<Works />} />
            <Route path="/works/:id" element={<WorkView />} />
            <Route path="/analyze" element={<Analyze />} />
            <Route path="/sync" element={<Sync />} />
            <Route path="*" element={<NotFound />} />
          </Routes>
          <footer className="footer">
            <p>VRChat Visual Academy — 本サイトの図解はすべて自作です。作例写真は外部サイトへのリンクで紹介しています。</p>
            <p className="muted">VRChatは VRChat Inc. の商標です。本サイトは非公式の学習サイトで、VRChat Inc. とは関係ありません。VRChatの仕様は公式情報を優先してください。</p>
          </footer>
        </main>
      </div>
    </div>
  )
}
