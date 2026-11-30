// 線画アイコン（24×24、currentColor）。すべて自作のシンプルなパス。
const paths: Record<string, string> = {
  home: 'M3 11l9-7 9 7M5 10v10h5v-6h4v6h5V10',
  learn: 'M4 5h7a2 2 0 012 2v12a2 2 0 00-2-2H4zM20 5h-7a2 2 0 00-2 2v12a2 2 0 012-2h7z',
  search: 'M11 4a7 7 0 100 14 7 7 0 000-14zM16 16l5 5',
  game: 'M6 9h12a4 4 0 014 4v1a3 3 0 01-5.2 2L15 14H9l-1.8 2A3 3 0 012 14v-1a4 4 0 014-4zM8 11v4M6 13h4M15.5 12.5h.01M18 14h.01',
  dict: 'M5 4h11a3 3 0 013 3v13H8a3 3 0 01-3-3zM5 17a3 3 0 013-3h11M9 8h6',
  plan: 'M8 4h8v3H8zM6 5H5v16h14V5h-1M8 11h8M8 15h5',
  review: 'M9 11l2 2 4-4M5 4h14v16H5zM8 17h8',
  gallery: 'M4 5h16v14H4zM4 16l5-5 4 4 2-2 5 5M15 9.5h.01',
  analyze: 'M4 8V5h3M17 5h3v3M20 16v3h-3M7 19H4v-3M8 15l3-4 2 2 3-4',
  progress: 'M4 20V10M10 20V4M16 20v-7M22 20H2',
  sync: 'M7 18a5 5 0 01-.6-9.96A6 6 0 0118 9a4 4 0 011 7.9M12 12v8M9 17l3 3 3-3',
  refs: 'M10 14a4 4 0 005.66 0l3-3a4 4 0 00-5.66-5.66l-1 1M14 10a4 4 0 00-5.66 0l-3 3a4 4 0 005.66 5.66l1-1',
  // カテゴリ
  camera: 'M4 8h3l2-3h6l2 3h3v11H4zM12 10a3.5 3.5 0 100 7 3.5 3.5 0 000-7z',
  thirds: 'M4 4h16v16H4zM9.33 4v16M14.67 4v16M4 9.33h16M4 14.67h16',
  pen: 'M4 20l4-1 11-11-3-3L5 16zM14 7l3 3',
  lens: 'M12 3a9 9 0 100 18 9 9 0 000-18zM12 8a4 4 0 100 8 4 4 0 000-8zM12 3l3 5M21 12l-5 0',
  person: 'M12 3a3 3 0 100 6 3 3 0 000-6zM12 9v6M12 11l-5 3M12 11l4-4M12 15l-3 6M12 15l4 6',
  sun: 'M12 8a4 4 0 100 8 4 4 0 000-8zM12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4',
  palette: 'M12 3a9 9 0 000 18c1.5 0 2-1 2-2s-1-1.5-1-2.5S14 15 15 15h2a4 4 0 004-4c0-4.5-4-8-9-8zM7.5 11h.01M10 7h.01M15 7.5h.01',
  mountain: 'M3 19l6-9 4 5 3-4 5 8zM15 6a2 2 0 100 4 2 2 0 000-4z',
  film: 'M4 5h16v14H4zM8 5v14M16 5v14M4 9h4M4 13h4M16 9h4M16 13h4',
  vr: 'M3 9a2 2 0 012-2h14a2 2 0 012 2v5a2 2 0 01-2 2h-4l-2-2h-2l-2 2H5a2 2 0 01-2-2zM7.5 11.5h.01M16.5 11.5h.01',
  sliders: 'M5 4v6M5 14v6M12 4v3M12 11v9M19 4v9M19 17v3M3 12h4M10 9h4M17 15h4',
  star: 'M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z',
  dice: 'M5 5h14v14H5zM9 9h.01M15 9h.01M12 12h.01M9 15h.01M15 15h.01',
  arrow: 'M5 12h14M13 6l6 6-6 6',
  history: 'M3 12a9 9 0 103-6.7M3 4v5h5M12 7v5l3 2',
  recipe: 'M6 3h9l3 3v15H6zM15 3v3h3M9 10h6M9 14h6M9 18h4',
}

export function Icon({ name, size = 20, className, strokeWidth = 1.8 }: { name: string; size?: number; className?: string; strokeWidth?: number }) {
  const d = paths[name] ?? paths.star
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} className={`icon ${className ?? ''}`} fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d={d} />
    </svg>
  )
}
