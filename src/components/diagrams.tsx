// 図解ライブラリ。すべて本サイトで自作したSVG（外部画像の転載なし）。
// 図解はシーン内で完結した配色を持つため、ライト／ダークどちらのテーマでも同じ見た目になる。
import { useId, type ReactNode } from 'react'
import { Avatar, PoseFigure, neutralPose, type Pose } from './figure'

const W = 300
const H = 200

function Frame({ children, bg = '#cfd8e6', ratio }: { children: ReactNode; bg?: string; ratio?: [number, number] }) {
  const [w, h] = ratio ?? [W, H]
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="diagram-svg" role="img">
      <rect width={w} height={h} fill={bg} />
      {children}
    </svg>
  )
}

const Thirds = ({ color = 'rgba(255,255,255,.75)' }) => (
  <g stroke={color} strokeWidth="1" strokeDasharray="4 3">
    <line x1={100} y1={0} x2={100} y2={200} /><line x1={200} y1={0} x2={200} y2={200} />
    <line x1={0} y1={66.7} x2={300} y2={66.7} /><line x1={0} y1={133.3} x2={300} y2={133.3} />
  </g>
)

const Label = ({ x, y, children, color = '#1d2433', size = 11, anchor = 'middle' }: { x: number; y: number; children: ReactNode; color?: string; size?: number; anchor?: 'start' | 'middle' | 'end' }) => (
  <text x={x} y={y} fontSize={size} fill={color} textAnchor={anchor} fontWeight={600} style={{ paintOrder: 'stroke' }} stroke="rgba(255,255,255,.6)" strokeWidth={2.5}>{children}</text>
)
const DarkLabel = (p: { x: number; y: number; children: ReactNode; size?: number; anchor?: 'start' | 'middle' | 'end' }) => (
  <text x={p.x} y={p.y} fontSize={p.size ?? 11} fill="#fff" textAnchor={p.anchor ?? 'middle'} fontWeight={600} style={{ paintOrder: 'stroke' }} stroke="rgba(0,0,0,.55)" strokeWidth={2.5}>{p.children}</text>
)

const Ground = ({ y = 150, color = '#8aa07a' }) => <rect x={0} y={y} width={W} height={H - y} fill={color} />
function Sky({ top = '#9fc3e8', bottom = '#e6eef7' }) {
  const id = 'sky' + useId().replace(/:/g, '')
  return (
    <>
      <defs><linearGradient id={id} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={top} /><stop offset="1" stopColor={bottom} /></linearGradient></defs>
      <rect width={W} height={H} fill={`url(#${id})`} />
    </>
  )
}

/** 光の方向で陰影の変わる球。az: 水平角（0=正面, 90=右, 180=背後）, el: 仰角 */
export function ShadedSphere({ cx, cy, r, az, soft = 0.5, id }: { cx: number; cy: number; r: number; az: number; soft?: number; id: string }) {
  const a = (az * Math.PI) / 180
  const fx = 0.5 + Math.sin(a) * 0.42 * (Math.abs(az) > 120 ? -0.2 : 1)
  const back = Math.abs(az) > 120
  const front = Math.cos(a) // 1=正面
  const lit = back ? '#3d3d4a' : '#f3e6d8'
  const dark = '#2a2a33'
  const mid = Math.max(0.05, 0.35 + front * 0.45)
  return (
    <g>
      <defs>
        <radialGradient id={id} cx={fx} cy={0.4} r={0.75} fx={fx} fy={0.35}>
          <stop offset="0" stopColor={lit} />
          <stop offset={Math.min(0.95, mid)} stopColor={back ? '#30303c' : '#d9c2ae'} />
          <stop offset={Math.min(0.99, mid + (1 - soft) * 0.05 + soft * 0.4)} stopColor={dark} />
        </radialGradient>
      </defs>
      <circle cx={cx} cy={cy} r={r} fill={`url(#${id})`} />
      {back && <circle cx={cx} cy={cy} r={r} fill="none" stroke="#ffe9b8" strokeWidth={2.5} />}
    </g>
  )
}

// ---- 比較用シーン ----
const portraitScene = (eyeX: number, facing: -1 | 1, key: string) => (
  <Frame key={key}>
    <Sky top="#a9c7e6" bottom="#f1e7da" />
    <Ground y={160} color="#9db08c" />
    <Avatar x={eyeX} y={66.7 + 0.9 * 180} h={180} facing={facing} />
    <Thirds />
    <defs><marker id={`gz${key}`} markerWidth="8" markerHeight="8" refX="6" refY="4" orient="auto"><path d="M0,0 L8,4 L0,8 Z" fill="#c03030" /></marker></defs>
    <line x1={eyeX + facing * 18} y1={66.7} x2={eyeX + facing * 70} y2={66.7} stroke="#c03030" strokeWidth={2} strokeDasharray="5 3" markerEnd={`url(#gz${key})`} />
    <Label x={eyeX + facing * 60} y={58} size={10} color="#8a1f1f">視線</Label>
  </Frame>
)

const vPose = (p: Partial<Pose>): Pose => ({ ...neutralPose, ...p })

/** 視線の流れを示す矢印 */
const FlowArrow = ({ x1, y1, x2, y2, color = '#ff5a5a' }: { x1: number; y1: number; x2: number; y2: number; color?: string }) => {
  const id = 'fa' + useId().replace(/:/g, '')
  return (
    <g>
      <defs><marker id={id} markerWidth="8" markerHeight="8" refX="6" refY="4" orient="auto"><path d="M0,0 L8,4 L0,8 Z" fill={color} /></marker></defs>
      <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={color} strokeWidth={2.2} strokeDasharray="6 3" markerEnd={`url(#${id})`} />
    </g>
  )
}
/** 比較図の「よくある失敗」の注記（赤い札） */
const Note = ({ x, y, children, anchor = 'middle' }: { x: number; y: number; children: ReactNode; anchor?: 'start' | 'middle' | 'end' }) => (
  <text x={x} y={y} fontSize={10} fill="#b3261e" textAnchor={anchor} fontWeight={700} style={{ paintOrder: 'stroke' }} stroke="rgba(255,255,255,.85)" strokeWidth={3}>{children}</text>
)

// ---- 構図の比較用シーン（◯ 使ったとき／△ よくある失敗） ----
const centerScene = (cluttered: boolean) => (
  <Frame bg="#1d1f2a">
    {!cluttered && <><circle cx={150} cy={95} r={80} fill="#2b2f45" /><circle cx={150} cy={95} r={55} fill="#363b58" /></>}
    {cluttered && [[30, 40, '#c96'], [250, 30, '#6ac'], [60, 120, '#a6c'], [230, 110, '#cc6'], [270, 160, '#6c9'], [20, 170, '#c66'], [200, 60, '#9cf'], [95, 60, '#fc9']].map(([x, y, c], i) => <rect key={i} x={x as number} y={y as number} width={26} height={22} rx={3} fill={c as string} transform={`rotate(${i * 23 - 40} ${(x as number) + 13} ${(y as number) + 11})`} />)}
    <Avatar x={150} y={240} h={210} />
    {cluttered ? <Note x={150} y={16}>周りが散らかって主役が埋もれる</Note> : <DarkLabel x={150} y={16} size={10}>周りが整理され、主役だけが残る</DarkLabel>}
  </Frame>
)
const lyingScene = (diag: boolean) => (
  <Frame bg="#b9d3a0">
    {diag && <line x1={0} y1={200} x2={300} y2={0} stroke="#ff5a5a" strokeWidth={1.5} strokeDasharray="5 4" />}
    <g transform={diag ? 'rotate(-56 150 100)' : 'rotate(-90 150 100)'}><PoseFigure pose={vPose({ lUpper: -150, lLower: -170, rUpper: 30, rLower: 20 })} x={150} y={110} h={diag ? 150 : 120} /></g>
    {diag ? <Label x={232} y={185} size={10}>斜めの軸＝動き・奥行き</Label> : <Note x={150} y={20}>水平に置くと静かで動きが出にくい</Note>}
  </Frame>
)
const groupScene = (tri: boolean) => {
  const sit = vPose({ lThigh: -80, lShin: 5, rThigh: 80, rShin: -5, lUpper: -20, rUpper: 20 })
  return (
    <Frame bg="#e8dfd2">
      <Ground y={170} color="#c7b8a3" />
      {tri ? <>
        <Avatar x={150} y={185} h={150} />
        <PoseFigure pose={sit} x={75} y={150} h={110} cloth="#a86a5a" />
        <PoseFigure pose={sit} x={225} y={150} h={110} cloth="#5a8a6a" />
        <polygon points="150,50 75,107 225,107" fill="none" stroke="#ff5a5a" strokeWidth={2} strokeDasharray="5 4" />
      </> : <>
        <Avatar x={70} y={185} h={130} cloth="#a86a5a" />
        <Avatar x={150} y={185} h={130} />
        <Avatar x={230} y={185} h={130} cloth="#5a8a6a" />
        <line x1={50} y1={68} x2={250} y2={68} stroke="#ff5a5a" strokeWidth={2} strokeDasharray="5 4" />
        <Note x={150} y={18}>顔が横一列：単調で、誰が中心か分からない</Note>
      </>}
    </Frame>
  )
}
const spiralPaths = () => {
  const phi = 1.618
  let x = 0, y = 0, w = 300, h = 300 / phi
  const arcs: string[] = []
  for (let i = 0; i < 7; i++) {
    const s = Math.min(w, h), d = i % 4
    if (d === 0) { arcs.push(`M${x},${y + s} A${s},${s} 0 0 1 ${x + s},${y}`); x += s; w -= s }
    else if (d === 1) { arcs.push(`M${x},${y} A${s},${s} 0 0 1 ${x + s},${y + s}`); y += s; h -= s }
    else if (d === 2) { arcs.push(`M${x + w},${y} A${s},${s} 0 0 1 ${x + w - s},${y + s}`); w -= s }
    else { arcs.push(`M${x + s},${y + h} A${s},${s} 0 0 1 ${x},${y + h - s}`); h -= s }
  }
  return arcs.join(' ')
}
const spiralScene = (good: boolean) => (
  <Frame ratio={[300, 185]} bg="#2a3550">
    <defs><linearGradient id={good ? 'gsk1' : 'gsk2'} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#40507a" /><stop offset="1" stopColor="#d79a7a" /></linearGradient></defs>
    <rect width={300} height={185} fill={`url(#${good ? 'gsk1' : 'gsk2'})`} />
    {good ? <Avatar x={224} y={250} h={150} facing={-1} /> : <Avatar x={40} y={250} h={150} facing={1} />}
    <path d={spiralPaths()} fill="none" stroke="#ffd36a" strokeWidth={2} />
    {good ? <DarkLabel x={110} y={170} size={10}>渦をたどると目に行き着く</DarkLabel> : <Note x={170} y={175}>渦の外側に主役：視線が渦の中心で迷う</Note>}
  </Frame>
)
const corridorScene = (exact: boolean) => (
  <Frame bg="#d9d2c5">
    <g transform={exact ? undefined : 'rotate(3 150 100)'}>
      <polygon points="-20,-10 320,-10 190,90 110,90" fill="#bfb6a6" />
      <polygon points="110,140 190,140 320,210 -20,210" fill="#a59c8c" />
      {[0, 1, 2, 3].map((i) => {
        const t = i / 4, x = 10 + t * 95, w = 26 - t * 18
        return <g key={i}><rect x={x} y={10 + t * 75} width={w} height={180 - t * 140} fill="#efe9dd" /><rect x={300 - x - w} y={10 + t * 75} width={w} height={180 - t * 140} fill="#efe9dd" /></g>
      })}
      <rect x={110} y={90} width={80} height={50} fill="#fff4d8" />
    </g>
    <Avatar x={exact ? 150 : 172} y={152} h={70} />
    <line x1={150} y1={0} x2={150} y2={200} stroke="#ff5a5a" strokeDasharray="4 3" />
    {!exact && <Note x={150} y={192}>少しのズレ・傾きが「失敗」に見える</Note>}
  </Frame>
)
const railScene = (onLine: boolean) => (
  <Frame>
    <Sky top="#f3b07a" bottom="#ffe0b0" />
    <rect x={0} y={95} width={300} height={105} fill="#7a6a5a" />
    <polygon points="40,200 260,200 156,95 144,95" fill="#9a8a78" />
    <line x1={40} y1={200} x2={150} y2={95} stroke="#ccc" strokeWidth={3} /><line x1={260} y1={200} x2={150} y2={95} stroke="#ccc" strokeWidth={3} />
    {onLine ? <Avatar x={150} y={124} h={48} silhouette /> : <Avatar x={262} y={150} h={60} silhouette />}
    <FlowArrow x1={70} y1={185} x2={132} y2={118} /><FlowArrow x1={230} y1={185} x2={168} y2={118} />
    {onLine ? <Label x={238} y={84} size={10}>線の先に主役</Label> : <Note x={150} y={80}>線の先に何もなく、主役は線の外</Note>}
  </Frame>
)
const archScene = (inside: boolean) => (
  <Frame bg="#1a1715">
    <Sky top="#8cc1e3" bottom="#e9f2d6" />
    <Ground y={150} color="#90b070" />
    <Avatar x={inside ? 160 : 236} y={170} h={90} facing={-1} />
    <path d="M0,0 H300 V200 H0 Z M70,200 V80 A80,80 0 0 1 230,80 V200 Z" fill="#2a2420" fillRule="evenodd" />
    {inside ? <DarkLabel x={150} y={20} size={10}>額縁の内側に主役</DarkLabel> : <Note x={150} y={20}>主役が額縁の柱に隠れて窮屈</Note>}
  </Frame>
)
const layerScene = (layered: boolean) => (
  <Frame>
    {layered ? <>
      <Sky top="#9cc0e0" bottom="#e8eef2" />
      <polygon points="0,120 60,70 120,110 180,60 240,100 300,75 300,140 0,140" fill="#b7c6d6" />
      <rect x={0} y={135} width={300} height={65} fill="#93ad7e" />
      <Avatar x={170} y={185} h={110} facing={-1} />
      <defs><filter id="fgblur2"><feGaussianBlur stdDeviation="4" /></filter></defs>
      <g filter="url(#fgblur2)">{[[20, 170], [50, 190], [5, 140], [70, 160]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r={22} fill={['#e87aa0', '#f3a6bf', '#d9668e', '#f6c0d0'][i]} />)}</g>
      <Label x={150} y={20} size={10}>手前・主役・奥の3層で奥行き</Label>
    </> : <>
      <rect width={300} height={200} fill="#c9c2b6" />
      <rect x={0} y={170} width={300} height={30} fill="#b3ab9e" />
      <Avatar x={170} y={185} h={110} facing={-1} />
      <Note x={150} y={20}>壁を背に1層だけ：平面的で場所が伝わらない</Note>
    </>}
  </Frame>
)
const balanceScene = (balanced: boolean) => (
  <Frame bg="#1b2238">
    <circle cx={balanced ? 250 : 125} cy={45} r={9} fill="#fff6c8" />
    <circle cx={balanced ? 250 : 125} cy={45} r={18} fill="#fff6c8" opacity={0.15} />
    <rect x={0} y={160} width={300} height={40} fill="#121729" />
    <Avatar x={80} y={250} h={230} facing={1} cloth="#6b7fc0" />
    <polygon points="150,190 140,200 160,200" fill="#ff5a5a" />
    <line x1={50} y1={balanced ? 188 : 198} x2={250} y2={balanced ? 188 : 178} stroke="#ff5a5a" strokeWidth={2} />
    {balanced ? <DarkLabel x={225} y={150} size={10}>左右の重さが釣り合う</DarkLabel> : <Note x={215} y={120}>重さが左に集まり、右が空っぽ</Note>}
  </Frame>
)
const poseGood = vPose({ torso: 6, head: -10, shoulderTilt: -8, hipTilt: 10, lUpper: -35, lLower: -150, rUpper: 25, rLower: 50, lThigh: -2, lShin: 2, rThigh: 18, rShin: 4 })
const poseStiff = vPose({ lUpper: -3, lLower: -2, rUpper: 3, rLower: 2, lThigh: -3, lShin: -2, rThigh: 3, rShin: 2 })

const diagrams: Record<string, () => ReactNode> = {
  // ---------- 写真の基礎 ----------
  'exposure-triangle': () => (
    <Frame bg="#f4f1ea">
      <polygon points="150,20 40,180 260,180" fill="#fff" stroke="#2b3a55" strokeWidth={2} />
      <text x={150} y={118} textAnchor="middle" fontSize={16} fontWeight={700} fill="#2b3a55">露出</text>
      <text x={150} y={136} textAnchor="middle" fontSize={10} fill="#556">（写真の明るさ）</text>
      <Label x={150} y={14}>絞り（F値）→ ボケの量</Label>
      <Label x={40} y={196} anchor="start">シャッター → ブレ</Label>
      <Label x={262} y={196} anchor="end">ISO → ノイズ</Label>
      <circle cx={150} cy={20} r={6} fill="#e0a040" /><circle cx={40} cy={180} r={6} fill="#4a90c8" /><circle cx={260} cy={180} r={6} fill="#c05a5a" />
    </Frame>
  ),
  'white-balance': () => (
    <Frame bg="#222">
      {[['#f2a65a', '暖色寄り'], ['#e9e4dc', '中立'], ['#8fb1d9', '寒色寄り']].map(([c, l], i) => (
        <g key={i} transform={`translate(${i * 100},0)`}>
          <rect x={4} y={4} width={92} height={192} fill={c} opacity={0.9} />
          <Avatar x={50} y={196} h={150} />
          <rect x={4} y={4} width={92} height={192} fill={c} opacity={0.25} />
          <DarkLabel x={50} y={22} size={10}>{i === 0 ? '暖かい・郷愁' : i === 1 ? '自然・正確' : '冷たい・静寂'}</DarkLabel>
          <DarkLabel x={50} y={36} size={9}>{l}</DarkLabel>
        </g>
      ))}
    </Frame>
  ),
  dof: () => (
    <Frame bg="#f4f1ea">
      <line x1={20} y1={100} x2={290} y2={100} stroke="#889" strokeWidth={1} />
      <rect x={20} y={88} width={24} height={24} rx={4} fill="#2b3a55" /><Label x={32} y={128}>カメラ</Label>
      <rect x={120} y={40} width={70} height={120} fill="#7fb37f" opacity={0.25} />
      <Label x={155} y={34}>ピントが合う範囲（被写界深度）</Label>
      <line x1={150} y1={40} x2={150} y2={160} stroke="#c05a5a" strokeWidth={2} /><Label x={150} y={176}>ピント面</Label>
      <Avatar x={150} y={150} h={90} />
      <g opacity={0.5} filter="url(#blur3)"><rect x={240} y={60} width={30} height={90} fill="#557" /></g>
      <defs><filter id="blur3"><feGaussianBlur stdDeviation="3" /></filter></defs>
      <Label x={255} y={176}>背景（ボケる）</Label>
    </Frame>
  ),
  'dof-shallow': () => (
    <Frame>
      <defs><filter id="bgblur"><feGaussianBlur stdDeviation="5" /></filter></defs>
      <g filter="url(#bgblur)">
        <Sky top="#7fa6cf" bottom="#e9dcc8" />
        {[30, 70, 230, 270].map((x, i) => <rect key={i} x={x} y={40 + (i % 2) * 20} width={22} height={120} fill={['#c55', '#5a5', '#55c', '#cc5'][i]} />)}
        {[50, 120, 190, 250].map((x, i) => <circle key={i} cx={x} cy={30 + i * 8} r={9} fill="#fff6cc" opacity={0.8} />)}
      </g>
      <Avatar x={150} y={215} h={190} facing={-1} />
    </Frame>
  ),
  'dof-deep': () => (
    <Frame>
      <Sky top="#7fa6cf" bottom="#e9dcc8" />
      {[30, 70, 230, 270].map((x, i) => <rect key={i} x={x} y={40 + (i % 2) * 20} width={22} height={120} fill={['#c55', '#5a5', '#55c', '#cc5'][i]} />)}
      {[50, 120, 190, 250].map((x, i) => <circle key={i} cx={x} cy={30 + i * 8} r={9} fill="#fff6cc" />)}
      <Avatar x={150} y={215} h={190} facing={-1} />
    </Frame>
  ),
  'time-of-day': () => (
    <Frame bg="#000">
      {[['#5b8fd0', '#cfe3f5', '昼', 30], ['#f08a4b', '#ffd38a', 'ゴールデンアワー', 140], ['#253a73', '#6f7fbf', 'ブルーアワー', 175]].map(([top, bot, l, sunY], i) => (
        <g key={i} transform={`translate(${i * 100},0)`}>
          <defs><linearGradient id={`tod${i}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={top as string} /><stop offset="1" stopColor={bot as string} /></linearGradient></defs>
          <rect x={0} y={0} width={100} height={200} fill={`url(#tod${i})`} />
          {i < 2 && <circle cx={70} cy={sunY as number} r={10} fill={i === 0 ? '#fff' : '#ffef9a'} />}
          <rect x={0} y={160} width={100} height={40} fill={i === 2 ? '#1a2246' : '#3d3a35'} />
          <Avatar x={40} y={190} h={70} silhouette={i !== 0} />
          {i === 1 && <line x1={40} y1={190} x2={2} y2={196} stroke="#1c1712" strokeWidth={8} opacity={0.6} />}
          <DarkLabel x={50} y={16} size={10}>{l as string}</DarkLabel>
        </g>
      ))}
    </Frame>
  ),

  // ---------- 構図 ----------
  thirds: () => (
    <Frame>
      <Sky top="#8eb8e0" bottom="#f3e4cf" />
      <Ground y={133} color="#6d93b8" />
      <Avatar x={100} y={240} h={200} facing={1} />
      <Thirds color="#ff5a5a" />
      {[[100, 66.7], [200, 66.7], [100, 133.3], [200, 133.3]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r={4} fill="#ff5a5a" />)}
      <Label x={250} y={40}>視線の先に余白</Label>
      <path d="M140,62 L230,62" stroke="#1d2433" strokeWidth={1.5} markerEnd="url(#arr)" />
      <defs><marker id="arr" markerWidth="8" markerHeight="8" refX="6" refY="4" orient="auto"><path d="M0,0 L8,4 L0,8 Z" fill="#1d2433" /></marker></defs>
    </Frame>
  ),
  'thirds-good': () => portraitScene(100, 1, 'tg'),
  'thirds-bad': () => portraitScene(225, 1, 'tb'),
  'looking-good': () => portraitScene(90, 1, 'lg'),
  'looking-bad': () => portraitScene(90, -1, 'lb'),
  center: () => (
    <Frame bg="#1d1f2a">
      <circle cx={150} cy={95} r={80} fill="#2b2f45" />
      <circle cx={150} cy={95} r={55} fill="#363b58" />
      <Avatar x={150} y={240} h={210} />
      <line x1={150} y1={0} x2={150} y2={200} stroke="rgba(255,255,255,.3)" strokeDasharray="3 3" />
      <line x1={0} y1={100} x2={300} y2={100} stroke="rgba(255,255,255,.3)" strokeDasharray="3 3" />
    </Frame>
  ),
  diagonal: () => (
    <Frame bg="#b9d3a0">
      <line x1={0} y1={200} x2={300} y2={0} stroke="#ff5a5a" strokeWidth={1.5} strokeDasharray="5 4" />
      <g transform="rotate(-56 150 100)"><PoseFigure pose={vPose({ lUpper: -150, lLower: -170, rUpper: 30, rLower: 20 })} x={150} y={110} h={150} /></g>
    </Frame>
  ),
  triangle: () => (
    <Frame bg="#e8dfd2">
      <Ground y={170} color="#c7b8a3" />
      <Avatar x={150} y={185} h={150} />
      <PoseFigure pose={vPose({ lThigh: -80, lShin: 5, rThigh: 80, rShin: -5, lUpper: -20, rUpper: 20 })} x={75} y={150} h={110} cloth="#a86a5a" />
      <PoseFigure pose={vPose({ lThigh: -80, lShin: 5, rThigh: 80, rShin: -5, lUpper: -20, rUpper: 20 })} x={225} y={150} h={110} cloth="#5a8a6a" />
      <polygon points="150,50 75,107 225,107" fill="none" stroke="#ff5a5a" strokeWidth={2} strokeDasharray="5 4" />
    </Frame>
  ),
  golden: () => {
    // 黄金螺旋の近似（四分円の連結）
    const phi = 1.618
    let x = 0, y = 0, w = 300, h = 300 / phi
    const arcs: string[] = []
    const rects: string[] = []
    for (let i = 0; i < 7; i++) {
      const s = Math.min(w, h)
      const d = i % 4
      if (d === 0) { rects.push(`M${x},${y}h${s}v${s}h${-s}z`); arcs.push(`M${x},${y + s} A${s},${s} 0 0 1 ${x + s},${y}`); x += s; w -= s }
      else if (d === 1) { rects.push(`M${x + w - s},${y}h${s}v${s}h${-s}z`); arcs.push(`M${x},${y} A${s},${s} 0 0 1 ${x + s},${y + s}`); y += s; h -= s }
      else if (d === 2) { rects.push(`M${x + w - s},${y + h - s}h${s}v${s}h${-s}z`); arcs.push(`M${x + w},${y} A${s},${s} 0 0 1 ${x + w - s},${y + s}`); w -= s }
      else { rects.push(`M${x},${y + h - s}h${s}v${s}h${-s}z`); arcs.push(`M${x + s},${y + h} A${s},${s} 0 0 1 ${x},${y + h - s}`); h -= s }
    }
    return (
      <Frame ratio={[300, 185]} bg="#2a3550">
        <defs><linearGradient id="gsky" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#40507a" /><stop offset="1" stopColor="#d79a7a" /></linearGradient></defs>
        <rect width={300} height={185} fill="url(#gsky)" />
        <Avatar x={226} y={300} h={220} facing={-1} />
        <path d={rects.join(' ')} fill="none" stroke="rgba(255,255,255,.35)" />
        <path d={arcs.join(' ')} fill="none" stroke="#ffd36a" strokeWidth={2} />
      </Frame>
    )
  },
  symmetry: () => (
    <Frame bg="#d9d2c5">
      <polygon points="0,0 300,0 190,90 110,90" fill="#bfb6a6" />
      <polygon points="110,140 190,140 300,200 0,200" fill="#a59c8c" />
      {[0, 1, 2, 3].map((i) => {
        const t = i / 4
        const x = 10 + t * 95, w = 26 - t * 18
        return <g key={i}><rect x={x} y={10 + t * 75} width={w} height={180 - t * 140} fill="#efe9dd" /><rect x={300 - x - w} y={10 + t * 75} width={w} height={180 - t * 140} fill="#efe9dd" /></g>
      })}
      <rect x={110} y={90} width={80} height={50} fill="#fff4d8" />
      <Avatar x={150} y={150} h={60} />
      <line x1={150} y1={0} x2={150} y2={200} stroke="#ff5a5a" strokeDasharray="4 3" />
    </Frame>
  ),
  'leading-lines': () => (
    <Frame>
      <Sky top="#f3b07a" bottom="#ffe0b0" />
      <rect x={0} y={95} width={300} height={105} fill="#7a6a5a" />
      <polygon points="40,200 260,200 156,95 144,95" fill="#9a8a78" />
      {[0, 1, 2, 3, 4].map((i) => { const y = 200 - i * 18 - i * i * 1.2; const s = 1 - i * 0.15; return <rect key={i} x={150 - 100 * s} y={y - 4 * s} width={200 * s} height={4 * s} fill="#5a4a3a" /> })}
      <line x1={40} y1={200} x2={150} y2={95} stroke="#ccc" strokeWidth={3} /><line x1={260} y1={200} x2={150} y2={95} stroke="#ccc" strokeWidth={3} />
      <Avatar x={150} y={124} h={48} silhouette />
      <FlowArrow x1={70} y1={185} x2={132} y2={118} /><FlowArrow x1={230} y1={185} x2={168} y2={118} />
      <Label x={238} y={84} size={10}>線の集まる先＝主役</Label>
    </Frame>
  ),
  'frame-in-frame': () => (
    <Frame bg="#1a1715">
      <Sky top="#8cc1e3" bottom="#e9f2d6" />
      <Ground y={150} color="#90b070" />
      <Avatar x={160} y={170} h={90} facing={-1} />
      <path d="M0,0 H300 V200 H0 Z M70,200 V80 A80,80 0 0 1 230,80 V200 Z" fill="#2a2420" fillRule="evenodd" />
      <DarkLabel x={8} y={190} size={10} anchor="start">額縁（アーチ）</DarkLabel>
    </Frame>
  ),
  'negative-space': () => (
    <Frame>
      <defs><linearGradient id="fog" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#c7d3de" /><stop offset="1" stopColor="#eef2f5" /></linearGradient></defs>
      <rect width={W} height={H} fill="url(#fog)" />
      <rect x={0} y={165} width={300} height={35} fill="#cfd8de" />
      <Avatar x={240} y={175} h={50} facing={-1} />
      <Label x={110} y={95} color="#6b7a88">ネガティブスペース（余白）</Label>
    </Frame>
  ),
  'fg-mg-bg': () => (
    <Frame>
      <Sky top="#9cc0e0" bottom="#e8eef2" />
      <polygon points="0,120 60,70 120,110 180,60 240,100 300,75 300,140 0,140" fill="#b7c6d6" />
      <Label x={250} y={64} color="#4a5a6a" size={10}>背景（霞む）</Label>
      <rect x={0} y={135} width={300} height={65} fill="#93ad7e" />
      <Avatar x={170} y={185} h={110} facing={-1} />
      <Label x={205} y={98} size={10}>中景（主役）</Label>
      <defs><filter id="fgblur"><feGaussianBlur stdDeviation="4" /></filter></defs>
      <g filter="url(#fgblur)">
        {[[20, 170], [50, 190], [5, 140], [70, 160]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r={22} fill={['#e87aa0', '#f3a6bf', '#d9668e', '#f6c0d0'][i]} />)}
      </g>
      <Label x={45} y={120} size={10}>前景（ボケ）</Label>
    </Frame>
  ),
  'visual-weight': () => (
    <Frame bg="#1b2238">
      <circle cx={250} cy={45} r={9} fill="#fff6c8" />
      <circle cx={250} cy={45} r={18} fill="#fff6c8" opacity={0.15} />
      <rect x={0} y={160} width={300} height={40} fill="#121729" />
      <Avatar x={80} y={250} h={230} facing={1} cloth="#6b7fc0" />
      <polygon points="150,190 140,200 160,200" fill="#ff5a5a" />
      <line x1={50} y1={188} x2={250} y2={188} stroke="#ff5a5a" strokeWidth={2} />
      <DarkLabel x={80} y={182} size={9}>大きく重い主役</DarkLabel>
      <DarkLabel x={250} y={74} size={9}>小さいが明るい月</DarkLabel>
    </Frame>
  ),

  'center-good': () => centerScene(false),
  'center-bad': () => centerScene(true),
  'diagonal-good': () => lyingScene(true),
  'diagonal-bad': () => lyingScene(false),
  'triangle-good': () => groupScene(true),
  'triangle-bad': () => groupScene(false),
  'golden-good': () => spiralScene(true),
  'golden-bad': () => spiralScene(false),
  'symmetry-good': () => corridorScene(true),
  'symmetry-bad': () => corridorScene(false),
  'leading-good': () => railScene(true),
  'leading-bad': () => railScene(false),
  'frame-good': () => archScene(true),
  'frame-bad': () => archScene(false),
  'layers-good': () => layerScene(true),
  'layers-bad': () => layerScene(false),
  'weight-good': () => balanceScene(true),
  'weight-bad': () => balanceScene(false),

  // ---------- イラスト構図 ----------
  thumbnail: () => (
    <Frame bg="#f4f1ea">
      {[0, 1, 2, 3].map((i) => {
        const x = 12 + (i % 2) * 145, y = 10 + Math.floor(i / 2) * 95
        return (
          <g key={i} transform={`translate(${x},${y})`}>
            <rect width={130} height={85} fill={i % 2 ? '#bbb' : '#ddd'} stroke="#333" />
            {i === 0 && <><rect y={55} width={130} height={30} fill="#888" /><ellipse cx={45} cy={50} rx={8} ry={20} fill="#222" /></>}
            {i === 1 && <><rect width={130} height={85} fill="#444" /><ellipse cx={65} cy={50} rx={14} ry={30} fill="#eee" /></>}
            {i === 2 && <><polygon points="0,85 130,20 130,85" fill="#777" /><ellipse cx={100} cy={45} rx={6} ry={14} fill="#111" /></>}
            {i === 3 && <><rect x={30} y={0} width={70} height={85} fill="#555" /><ellipse cx={65} cy={60} rx={9} ry={22} fill="#fff" /></>}
            <text x={6} y={14} fontSize={10} fill={i === 1 ? '#fff' : '#222'}>案{i + 1}</text>
          </g>
        )
      })}
    </Frame>
  ),
  hierarchy: () => (
    <Frame bg="#141820">
      <defs><radialGradient id="spot" cx="0.45" cy="0.4" r="0.45"><stop offset="0" stopColor="#5c6478" /><stop offset="1" stopColor="#141820" /></radialGradient></defs>
      <rect width={W} height={H} fill="url(#spot)" />
      {[30, 60, 240, 270].map((x, i) => <rect key={i} x={x} y={30 + i * 5} width={14} height={130} fill="#232836" />)}
      <Avatar x={135} y={250} h={230} cloth="#3a4a72" />
      <circle cx={175} cy={150} r={7} fill="#ffd27a" /><circle cx={175} cy={150} r={14} fill="#ffd27a" opacity={0.25} />
      <DarkLabel x={135} y={22} size={10}>①顔（最大の明暗差）</DarkLabel>
      <DarkLabel x={225} y={170} size={10}>②手元の光</DarkLabel>
      <DarkLabel x={45} y={185} size={10}>③背景</DarkLabel>
    </Frame>
  ),
  'focal-contrast': () => (
    <Frame bg="#0f1116">
      <defs><radialGradient id="fc" cx="0.5" cy="0.38" r="0.35"><stop offset="0" stopColor="#f6e3c8" /><stop offset="0.5" stopColor="#6a5a4a" /><stop offset="1" stopColor="#0f1116" /></radialGradient></defs>
      <rect width={W} height={H} fill="url(#fc)" />
      <Avatar x={150} y={250} h={230} cloth="#2a2a38" hair="#1a1520" />
    </Frame>
  ),
  'value-good': () => (
    <Frame bg="#23262f"><rect x={0} y={150} width={300} height={50} fill="#1a1c22" /><Avatar x={150} y={230} h={200} fill="#f2e2d2" cloth="#e8e8f0" hair="#f0d79a" /></Frame>
  ),
  'value-bad': () => (
    <Frame bg="#e3dfd5"><rect x={0} y={150} width={300} height={50} fill="#d8d3c8" /><Avatar x={150} y={230} h={200} fill="#f2e2d2" cloth="#e8e8f0" hair="#f0d79a" /></Frame>
  ),
  'shape-language': () => (
    <Frame bg="#f4f1ea">
      <circle cx={55} cy={90} r={40} fill="#f3a6bf" /><rect x={115} y={50} width={80} height={80} fill="#7fa6cf" /><polygon points="250,45 295,130 205,130" fill="#e06a4a" />
      <Label x={55} y={160}>丸：優しさ</Label><Label x={155} y={160}>四角：安定</Label><Label x={250} y={160}>三角：緊張・動き</Label>
      <circle cx={30} cy={185} r={9} fill="#bbb" /><circle cx={55} cy={188} r={5} fill="#bbb" /><circle cx={72} cy={190} r={3} fill="#bbb" />
      <Label x={150} y={192} size={10}>大・中・小で変化をつける →</Label>
    </Frame>
  ),

  // ---------- カメラ ----------
  'focal-length': () => (
    <Frame bg="#f4f1ea">
      <rect x={18} y={88} width={22} height={24} rx={3} fill="#2b3a55" />
      <polygon points="40,100 290,15 290,185" fill="#e0a040" opacity={0.18} />
      <polygon points="40,100 290,70 290,130" fill="#4a90c8" opacity={0.35} />
      <Avatar x={200} y={122} h={50} />
      <Label x={250} y={30}>広角（FOV大）</Label>
      <Label x={250} y={64} color="#1d3a66">望遠（FOV小）</Label>
      <Label x={110} y={190} size={10}>写る範囲＝画角。FOVが大きいほど広く写る</Label>
    </Frame>
  ),
  compression: () => (
    <Frame bg="#111">
      {[0, 1].map((i) => (
        <g key={i} transform={`translate(${i * 150},0)`}>
          <rect x={2} y={2} width={146} height={196} fill="#cfdbe8" />
          <circle cx={75} cy={70} r={i === 0 ? 10 : 42} fill="#fff6d8" />
          <rect x={2} y={150} width={146} height={48} fill="#7b8f6a" />
          <Avatar x={75} y={210} h={150} silhouette />
          <Label x={75} y={16} size={9}>{i === 0 ? '広角・近距離' : '望遠・遠距離'}</Label><Label x={75} y={30} size={9}>{i === 0 ? '背景は小さく遠い' : '背景が大きく迫る'}</Label>
        </g>
      ))}
    </Frame>
  ),
  'camera-angle': () => (
    <Frame bg="#f4f1ea">
      <rect x={0} y={170} width={300} height={30} fill="#d8d0c2" />
      <Avatar x={180} y={170} h={120} />
      {[[40, 25, 'ハイアングル', '#c05a5a'], [40, 72, 'アイレベル', '#2b3a55'], [40, 160, 'ローアングル', '#4a90c8']].map(([x, y, l, c], i) => (
        <g key={i}>
          <rect x={(x as number) - 12} y={(y as number) - 9} width={22} height={18} rx={3} fill={c as string} />
          <line x1={(x as number) + 10} y1={y as number} x2={170} y2={75} stroke={c as string} strokeWidth={1.5} strokeDasharray="4 3" />
          <Label x={(x as number) + 20} y={(y as number) + (i === 2 ? 22 : -12)} anchor="start" size={10}>{l as string}</Label>
        </g>
      ))}
      <Label x={250} y={30} size={9}>見下ろす→小さく可愛く</Label>
      <Label x={250} y={195} size={9}>見上げる→大きく強く</Label>
    </Frame>
  ),
  perspective: () => (
    <Frame bg="#ece6da">
      <polygon points="0,0 300,0 180,80 120,80" fill="#d8cfbf" />
      <polygon points="0,200 300,200 180,120 120,120" fill="#c4b8a4" />
      <polygon points="0,0 120,80 120,120 0,200" fill="#e2d9ca" />
      <polygon points="300,0 180,80 180,120 300,200" fill="#d0c6b4" />
      <rect x={120} y={80} width={60} height={40} fill="#fff9ea" />
      {[[0, 0], [300, 0], [0, 200], [300, 200]].map(([x, y], i) => <line key={i} x1={x} y1={y} x2={150} y2={100} stroke="#c05a5a" strokeWidth={1} strokeDasharray="4 3" />)}
      <line x1={0} y1={100} x2={300} y2={100} stroke="#4a90c8" strokeWidth={1.5} />
      <circle cx={150} cy={100} r={4} fill="#c05a5a" />
      <Label x={60} y={95} size={10} color="#1d3a66">アイレベル</Label>
      <Label x={150} y={142} size={10}>消失点</Label>
    </Frame>
  ),

  // ---------- ポーズ ----------
  'line-of-action': () => (
    <Frame bg="#f4f1ea">
      <PoseFigure pose={poseStiff} x={80} y={100} h={170} showLine />
      <PoseFigure pose={poseGood} x={215} y={100} h={170} showLine />
      <Label x={80} y={195} size={10}>直線：硬い</Label>
      <Label x={215} y={195} size={10}>S字：生き生き</Label>
    </Frame>
  ),
  'loa-good': () => <Frame bg="#e9e4f0"><PoseFigure pose={poseGood} x={150} y={100} h={175} showLine /></Frame>,
  'loa-bad': () => <Frame bg="#e9e4f0"><PoseFigure pose={poseStiff} x={150} y={100} h={175} showLine /></Frame>,
  silhouette: () => (
    <Frame bg="#f4f1ea">
      <PoseFigure pose={poseGood} x={80} y={100} h={170} />
      <PoseFigure pose={poseGood} x={215} y={100} h={170} silhouette />
      <Label x={80} y={195} size={10}>通常</Label><Label x={215} y={195} size={10}>シルエット</Label>
    </Frame>
  ),
  'sil-good': () => <Frame bg="#f0c890"><PoseFigure pose={vPose({ lUpper: -60, lLower: -150, rUpper: 40, rLower: 20, rThigh: 14 })} x={150} y={100} h={175} silhouette /></Frame>,
  'sil-bad': () => <Frame bg="#f0c890"><PoseFigure pose={vPose({ lUpper: 8, lLower: 20, rUpper: -8, rLower: -20 })} x={150} y={100} h={175} silhouette /></Frame>,
  'weight-balance': () => (
    <Frame bg="#f4f1ea">
      <PoseFigure pose={vPose({ torso: -3, shoulderTilt: 10, hipTilt: -12, rThigh: 2, rShin: 0, lThigh: -14, lShin: 4, lUpper: -14, rUpper: 30, rLower: 70 })} x={150} y={98} h={175} />
      <line x1={95} y1={36} x2={205} y2={50} stroke="#4a90c8" strokeWidth={2} /><Label x={240} y={48} size={10} color="#1d3a66">肩の傾き</Label>
      <line x1={110} y1={104} x2={190} y2={90} stroke="#c05a5a" strokeWidth={2} /><Label x={235} y={92} size={10} color="#8a2a2a">腰の傾き</Label>
      <line x1={150} y1={10} x2={150} y2={190} stroke="#999" strokeDasharray="3 3" />
    </Frame>
  ),
  'contra-good': () => <Frame bg="#e6efe6"><PoseFigure pose={vPose({ torso: -3, shoulderTilt: 10, hipTilt: -12, lThigh: -14, lShin: 4, rThigh: 2, lUpper: -14, rUpper: 30, rLower: 70 })} x={150} y={98} h={175} /></Frame>,
  'contra-bad': () => <Frame bg="#e6efe6"><PoseFigure pose={poseStiff} x={150} y={98} h={175} /></Frame>,
  gaze: () => (
    <Frame bg="#efe6dc">
      <PoseFigure pose={vPose({ torso: 4, head: -22, rUpper: 20, lUpper: -15 })} x={150} y={110} h={170} />
      <path d="M150,30 L80,20" stroke="#c05a5a" strokeWidth={2} markerEnd="url(#arr2)" />
      <defs><marker id="arr2" markerWidth="8" markerHeight="8" refX="6" refY="4" orient="auto"><path d="M0,0 L8,4 L0,8 Z" fill="#c05a5a" /></marker></defs>
      <Label x={60} y={14} size={10}>視線</Label>
      <Label x={230} y={60} size={10}>顔：斜め</Label>
      <Label x={230} y={130} size={10}>体：やや横</Label>
    </Frame>
  ),
  hands: () => (
    <Frame bg="#f4f1ea">
      {[0, 1].map((i) => (
        <g key={i} transform={`translate(${i * 150 + 75},100)`}>
          {i === 0
            ? <><ellipse cx={0} cy={10} rx={30} ry={36} fill="#e8d3c4" />{[-20, -7, 7, 20].map((x) => <rect key={x} x={x - 5} y={-50} width={10} height={40} rx={5} fill="#e8d3c4" />)}<rect x={26} y={0} width={10} height={30} rx={5} fill="#e8d3c4" transform="rotate(-40 30 10)" /></>
            : <><path d="M-10,50 C-14,10 -6,-20 4,-46 C10,-56 16,-50 14,-40 L6,-10 C12,-20 22,-30 26,-24 C30,-18 20,0 14,10 C10,30 8,44 6,50 Z" fill="#e8d3c4" /></>}
          <Label x={0} y={72} size={10}>{i === 0 ? '△ 手のひらが正面' : '◯ 側面＋指を少し曲げる'}</Label><Label x={0} y={86} size={9}>{i === 0 ? '大きく平面的に見える' : '細くしなやかに見える'}</Label>
        </g>
      ))}
    </Frame>
  ),

  // ---------- 光 ----------
  'light-direction': () => (
    <Frame bg="#1b1d24">
      {[[0, '順光'], [45, '斜光'], [90, 'サイド光'], [170, '逆光']].map(([az, l], i) => (
        <g key={i}>
          <ShadedSphere cx={38 + i * 75} cy={95} r={30} az={az as number} id={`ld${i}`} />
          <DarkLabel x={38 + i * 75} y={160} size={11}>{l as string}</DarkLabel>
          <circle cx={38 + i * 75 + Math.sin(((az as number) * Math.PI) / 180) * 42} cy={45} r={5} fill="#ffe38a" />
        </g>
      ))}
      <DarkLabel x={150} y={190} size={10}>黄色い点：光源の方向（上から見た左右位置）</DarkLabel>
    </Frame>
  ),
  'key-fill-rim': () => (
    <Frame bg="#f4f1ea">
      <circle cx={150} cy={100} r={22} fill="#e8d3c4" stroke="#333" />
      <Label x={150} y={104} size={10}>被写体</Label>
      <rect x={140} y={170} width={20} height={16} rx={3} fill="#2b3a55" /><Label x={150} y={198} size={10}>カメラ</Label>
      {[[60, 150, 'キー（強）', '#e0a040', 18], [245, 145, 'フィル（弱）', '#4a90c8', 12], [215, 35, 'リム（後方）', '#c05a5a', 10]].map(([x, y, l, c, r], i) => (
        <g key={i}>
          <circle cx={x as number} cy={y as number} r={r as number} fill={c as string} opacity={0.85} />
          <line x1={x as number} y1={y as number} x2={150} y2={100} stroke={c as string} strokeWidth={2} strokeDasharray="5 3" />
          <Label x={x as number} y={(y as number) - (r as number) - 6} size={10}>{l as string}</Label>
        </g>
      ))}
      <Label x={60} y={20} size={9} anchor="start">上から見た配置図</Label>
    </Frame>
  ),
  'hard-soft': () => (
    <Frame bg="#e8e4dc">
      {[0, 1].map((i) => (
        <g key={i} transform={`translate(${i * 150},0)`}>
          <defs>
            <radialGradient id={`hs${i}`} cx="0.35" cy="0.35" r="0.7">
              <stop offset="0" stopColor="#f6eee4" />
              <stop offset={i === 0 ? 0.55 : 0.2} stopColor="#e2d2c0" />
              <stop offset={i === 0 ? 0.57 : 0.95} stopColor="#3a3a44" />
            </radialGradient>
          </defs>
          <ellipse cx={95} cy={160} rx={45} ry={10} fill="#000" opacity={i === 0 ? 0.55 : 0.18} filter={i === 0 ? undefined : 'url(#shblur)'} />
          <circle cx={75} cy={100} r={45} fill={`url(#hs${i})`} />
          {i === 0 ? <circle cx={20} cy={30} r={5} fill="#ffe38a" /> : <rect x={5} y={10} width={50} height={40} rx={8} fill="#ffe38a" opacity={0.8} />}
          <Label x={75} y={190} size={10}>{i === 0 ? '小さい光源 → 硬い光' : '大きい光源 → 柔らかい光'}</Label>
        </g>
      ))}
      <defs><filter id="shblur"><feGaussianBlur stdDeviation="5" /></filter></defs>
    </Frame>
  ),
  'value-structure': () => (
    <Frame bg="#777">
      <rect width={300} height={200} fill="#2a2a2a" />
      <rect x={0} y={0} width={300} height={90} fill="#6a6a6a" />
      <polygon points="0,90 300,90 300,200 0,200" fill="#454545" />
      <Avatar x={180} y={240} h={210} fill="#e8e8e8" cloth="#9a9a9a" hair="#222" />
      {[['#e8e8e8', '白'], ['#9a9a9a', '明るい灰'], ['#6a6a6a', '暗い灰'], ['#2a2a2a', '黒']].map(([c, l], i) => (
        <g key={i}><rect x={8} y={10 + i * 26} width={22} height={20} fill={c} stroke="#fff" /><DarkLabel x={36} y={24 + i * 26} anchor="start" size={10}>{l}</DarkLabel></g>
      ))}
    </Frame>
  ),
  backlight: () => (
    <Frame bg="#1a1420">
      <defs><radialGradient id="sun" cx="0.6" cy="0.42" r="0.6"><stop offset="0" stopColor="#fff4c8" /><stop offset="0.25" stopColor="#f3a05a" /><stop offset="1" stopColor="#2a1a30" /></radialGradient></defs>
      <rect width={W} height={H} fill="url(#sun)" />
      {[-20, -8, 4, 16].map((a, i) => <polygon key={i} points={`180,84 ${180 + Math.sin((a * Math.PI) / 180) * 260},300 ${180 + Math.sin(((a + 4) * Math.PI) / 180) * 260},300`} fill="#fff1c0" opacity={0.08} />)}
      <Avatar x={130} y={240} h={220} silhouette />
      <g transform="translate(130,240)"><path d="M-17,-190 Q0,-215 17,-190" stroke="#ffd890" strokeWidth={3} fill="none" /></g>
      <DarkLabel x={70} y={30} size={10}>輪郭が光る（リム）</DarkLabel>
    </Frame>
  ),

  // ---------- 色 ----------
  'color-attributes': () => (
    <Frame bg="#f4f1ea">
      <defs>
        <linearGradient id="hueG"><stop offset="0" stopColor="#f00" /><stop offset=".17" stopColor="#ff0" /><stop offset=".33" stopColor="#0f0" /><stop offset=".5" stopColor="#0ff" /><stop offset=".67" stopColor="#00f" /><stop offset=".83" stopColor="#f0f" /><stop offset="1" stopColor="#f00" /></linearGradient>
        <linearGradient id="valG"><stop offset="0" stopColor="#000" /><stop offset=".5" stopColor="#3a7ad0" /><stop offset="1" stopColor="#fff" /></linearGradient>
        <linearGradient id="satG"><stop offset="0" stopColor="#8a8a8a" /><stop offset="1" stopColor="#1f6fe0" /></linearGradient>
      </defs>
      {[['hueG', '色相（色の種類）'], ['valG', '明度（明るさ）'], ['satG', '彩度（鮮やかさ）']].map(([g, l], i) => (
        <g key={i}><rect x={20} y={25 + i * 58} width={260} height={26} rx={4} fill={`url(#${g})`} /><Label x={20} y={20 + i * 58} anchor="start">{l}</Label></g>
      ))}
    </Frame>
  ),
  'color-harmony': () => {
    const seg = 12
    const cx = 150, cy = 100, r = 80
    return (
      <Frame bg="#f4f1ea">
        {Array.from({ length: seg }).map((_, i) => {
          const a0 = (i / seg) * Math.PI * 2 - Math.PI / 2, a1 = ((i + 1) / seg) * Math.PI * 2 - Math.PI / 2
          return <path key={i} d={`M${cx},${cy} L${cx + Math.cos(a0) * r},${cy + Math.sin(a0) * r} A${r},${r} 0 0 1 ${cx + Math.cos(a1) * r},${cy + Math.sin(a1) * r} Z`} fill={`hsl(${(i / seg) * 360},70%,55%)`} />
        })}
        <circle cx={cx} cy={cy} r={30} fill="#f4f1ea" />
        {(() => { const p = (deg: number) => [cx + Math.cos(((deg - 90 + 15) * Math.PI) / 180) * 60, cy + Math.sin(((deg - 90 + 15) * Math.PI) / 180) * 60]; const [a, b] = [p(210), p(30)]; const t = [p(0), p(120), p(240)]; return (<>
          <line x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} stroke="#111" strokeWidth={2.5} />
          <polygon points={t.map((q) => q.join(',')).join(' ')} fill="none" stroke="#fff" strokeWidth={2} strokeDasharray="4 3" />
        </>) })()}
        <Label x={36} y={30} anchor="start" size={10}>━ 補色（反対）</Label>
        <Label x={36} y={46} anchor="start" size={10}>┅ トライアド</Label>
        <Label x={264} y={30} anchor="end" size={10}>隣同士＝類似色</Label>
      </Frame>
    )
  },
  'color-ratio': () => (
    <Frame bg="#f4f1ea">
      <rect x={20} y={40} width={182} height={60} fill="#2f4b7c" /><rect x={202} y={40} width={65} height={60} fill="#a9b7d0" /><rect x={267} y={40} width={13} height={60} fill="#e8553f" />
      <Label x={111} y={32}>ドミナント 70%</Label><Label x={234} y={32}>サブ 25%</Label><Label x={274} y={118} size={10}>アクセント 5%</Label>
      <Label x={150} y={160} size={10}>アクセントは主役の近くに少量だけ置く</Label>
    </Frame>
  ),
  'ratio-good': () => (
    <Frame bg="#2f4b7c">
      <rect x={0} y={150} width={300} height={50} fill="#23395f" />
      <Avatar x={150} y={240} h={220} cloth="#a9b7d0" hair="#2a2a40" />
      <circle cx={170} cy={47} r={6} fill="#e8553f" />
    </Frame>
  ),
  'ratio-bad': () => (
    <Frame bg="#2f4b7c">
      {[['#e8553f', 0, 0], ['#3fae6a', 150, 0], ['#e8c23f', 0, 100], ['#a04fd0', 150, 100]].map(([c, x, y], i) => <rect key={i} x={x as number} y={y as number} width={150} height={100} fill={c as string} />)}
      <Avatar x={150} y={240} h={220} cloth="#3f8fe8" hair="#e85fa0" />
    </Frame>
  ),
  'color-temp-mood': () => (
    <Frame bg="#000">
      {[['#f0a060', '#5a3020', '暖色：温かい・親しみ'], ['#5a86c0', '#1a2440', '寒色：静か・寂しさ']].map(([a, b, l], i) => (
        <g key={i} transform={`translate(${i * 150},0)`}>
          <defs><linearGradient id={`ctm${i}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={a} /><stop offset="1" stopColor={b} /></linearGradient></defs>
          <rect x={1} width={148} height={200} fill={`url(#ctm${i})`} />
          <Avatar x={75} y={230} h={190} silhouette />
          <DarkLabel x={75} y={20} size={10}>{l}</DarkLabel>
        </g>
      ))}
    </Frame>
  ),
  'color-key': () => (
    <Frame bg="#1a1a1a">
      {[['#f3c58a', '#c96a4a', '#3a2a40'], ['#9ac0d8', '#4a6a8a', '#1a2030'], ['#f0e0a0', '#8ab070', '#2a3a2a'], ['#d090c0', '#6a4a8a', '#1a1028']].map((cs, i) => (
        <g key={i} transform={`translate(${8 + i * 73},30)`}>
          <rect width={66} height={44} fill={cs[1]} /><rect y={30} width={66} height={14} fill={cs[2]} /><circle cx={44} cy={14} r={7} fill={cs[0]} />
          <rect x={20} y={20} width={8} height={16} fill={cs[2]} />
          {cs.map((c, j) => <rect key={j} x={j * 22} y={52} width={22} height={16} fill={c} />)}
          <DarkLabel x={33} y={-8} size={9}>{['夕方', '雨の朝', '昼の森', '夜祭り'][i]}</DarkLabel>
        </g>
      ))}
      <DarkLabel x={150} y={150} size={10}>シーンごとの「光の色・影の色・主な色」を小さく設計する</DarkLabel>
    </Frame>
  ),

  // ---------- 背景 ----------
  atmospheric: () => (
    <Frame>
      <Sky top="#b8cde0" bottom="#eef3f6" />
      {[['#d6e0ea', 70], ['#b3c3d4', 95], ['#8a9db3', 120], ['#5d6f86', 145], ['#33404f', 170]].map(([c, y], i) => (
        <path key={i} d={`M0,${y} ${Array.from({ length: 7 }).map((_, k) => `L${k * 50 + 25},${(y as number) - 18 - ((k + i) % 3) * 12} L${k * 50 + 50},${y}`).join(' ')} L300,200 L0,200 Z`} fill={c as string} />
      ))}
      <Label x={250} y={50} size={10}>遠い：淡い・青い</Label>
      <DarkLabel x={8} y={192} size={10} anchor="start">近い：濃い・高コントラスト</DarkLabel>
    </Frame>
  ),
  scale: () => (
    <Frame>
      <Sky top="#7a8fb0" bottom="#d8d0c0" />
      <rect x={0} y={170} width={300} height={30} fill="#8a8070" />
      <path d="M80,170 V60 Q150,-10 220,60 V170 Z" fill="#c8bca6" />
      <path d="M125,170 V110 Q150,80 175,110 V170 Z" fill="#3a3430" />
      {[95, 205].map((x) => <rect key={x} x={x - 6} y={70} width={12} height={100} fill="#b0a48e" />)}
      <Avatar x={150} y={172} h={22} />
      <Label x={150} y={196} size={10} color="#fff">人物が「ものさし」になる</Label>
    </Frame>
  ),
  'env-story': () => (
    <Frame bg="#3a3236">
      <rect x={0} y={120} width={300} height={80} fill="#5a4a40" />
      <rect x={30} y={115} width={240} height={10} fill="#7a6250" />
      <rect x={100} y={96} width={14} height={20} rx={2} fill="#e8e0d8" /><path d="M114,100 q8,0 8,7 q0,7 -8,7" fill="none" stroke="#e8e0d8" strokeWidth={2} />
      <rect x={190} y={96} width={14} height={20} rx={2} fill="#e8e0d8" />
      <path d="M100,96 q4,-10 0,-18 M104,96 q4,-10 0,-18" stroke="#ccc" fill="none" opacity={0.6} />
      <rect x={210} y={60} width={60} height={55} fill="#2a2228" stroke="#5a4a50" />
      <DarkLabel x={240} y={50} size={10}>空いた椅子</DarkLabel>
      <PoseFigure pose={vPose({ torso: -6, head: 20, lThigh: -88, lShin: -5, rThigh: -84, rShin: -2, lUpper: -60, lLower: -100, rUpper: -50, rLower: -95 })} x={70} y={120} h={95} />
      <DarkLabel x={150} y={30} size={10}>2つのカップ、1つの空席――誰を待っている？</DarkLabel>
    </Frame>
  ),

  // ---------- 演出 ----------
  moodboard: () => (
    <Frame bg="#f4f1ea">
      {[[8, 8, 110, 80, '#e9a87a'], [124, 8, 80, 110, '#405880'], [210, 8, 82, 60, '#d8c0a0'], [8, 94, 70, 98, '#2a3048'], [84, 124, 120, 68, '#f0d8b8'], [210, 74, 82, 118, '#8aa0c0']].map(([x, y, w, h, c], i) => (
        <rect key={i} x={x as number} y={y as number} width={w as number} height={h as number} fill={c as string} />
      ))}
      <Avatar x={60} y={190} h={60} silhouette />
      <circle cx={245} cy={40} r={12} fill="#fff6d8" />
      <text x={92} y={150} fontSize={11} fill="#3a2a20" fontWeight={700}>#逆光 #切ない #青と橙</text>
      {['#e9a87a', '#405880', '#2a3048', '#f0d8b8'].map((c, i) => <rect key={i} x={92 + i * 26} y={160} width={22} height={22} fill={c} stroke="#fff" />)}
    </Frame>
  ),
  cinematic: () => (
    <Frame bg="#000">
      <rect x={0} y={37} width={300} height={126} fill="#0e1a24" />
      <defs><linearGradient id="cin" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#0e2a34" /><stop offset="1" stopColor="#3a2a20" /></linearGradient></defs>
      <rect x={0} y={37} width={300} height={126} fill="url(#cin)" />
      <rect x={230} y={50} width={30} height={40} fill="#f0a050" opacity={0.9} />
      <polygon points="230,90 260,90 290,163 190,163" fill="#f0a050" opacity={0.12} />
      <Avatar x={240} y={170} h={100} silhouette />
      <DarkLabel x={80} y={30} size={10}>2.39:1</DarkLabel>
      <DarkLabel x={90} y={110} size={10}>大きな余白</DarkLabel>
      <DarkLabel x={245} y={186} size={10}>窓＝動機のある光</DarkLabel>
    </Frame>
  ),
  'shot-list': () => (
    <Frame bg="#f4f1ea">
      {['引き（場所）', 'ミドル（人物）', '寄り（表情）'].map((l, i) => (
        <g key={i} transform={`translate(${8 + i * 98},40)`}>
          <rect width={88} height={60} fill="#cfd8e6" stroke="#333" />
          <svg x={0} y={0} width={88} height={60} viewBox="0 0 88 60">
            <rect y={42} width={88} height={18} fill="#9db08c" />
            <Avatar x={44} y={i === 0 ? 50 : i === 1 ? 80 : 150} h={i === 0 ? 20 : i === 1 ? 70 : 160} />
          </svg>
          <Label x={44} y={80} size={10}>{`${i + 1}. ${l}`}</Label>
          {i < 2 && <text x={92} y={34} fontSize={14} fill="#333">→</text>}
        </g>
      ))}
      <Label x={150} y={160} size={10}>カメラワーク例：3カット目でゆっくりドリーイン</Label>
    </Frame>
  ),

  // ---------- VRChat ----------
  'vrc-workflow': () => (
    <Frame bg="#f4f1ea">
      {['ワールド・光', 'アバター・ポーズ', 'カメラ配置', '構図・画角', '撮影・確認', '編集'].map((l, i) => {
        const x = 20 + (i % 3) * 95, y = 40 + Math.floor(i / 3) * 80
        return (
          <g key={i}>
            <rect x={x} y={y} width={80} height={40} rx={8} fill={i < 3 ? '#2b3a55' : '#5a6fa8'} />
            <text x={x + 40} y={y + 24} textAnchor="middle" fontSize={9} fill="#fff" fontWeight={600}>{`${i + 1}. ${l}`}</text>
            {i % 3 !== 2 && <text x={x + 84} y={y + 25} fontSize={13} fill="#333">→</text>}
          </g>
        )
      })}
      <path d="M260,82 Q275,100 260,118 L60,118 Q40,118 40,118" fill="none" stroke="#333" strokeDasharray="3 3" />
    </Frame>
  ),
  'vrc-focus': () => diagrams.dof(),
  'vrc-drone': () => (
    <Frame bg="#e7efe2">
      <circle cx={150} cy={110} r={14} fill="#e8d3c4" stroke="#333" /><Label x={150} y={140} size={10}>アバター</Label>
      <rect x={60} y={150} width={20} height={14} rx={3} fill="#2b3a55" /><Label x={70} y={180} size={10}>空間に固定</Label>
      <path d="M220,40 l10,-6 l10,6 l-10,6 z" fill="#c05a5a" /><Label x={230} y={28} size={10}>ドローン（自由移動）</Label>
      <path d="M30,60 C90,20 210,20 270,90" fill="none" stroke="#4a90c8" strokeWidth={2.5} strokeDasharray="6 4" />
      <circle cx={30} cy={60} r={5} fill="#4a90c8" /><circle cx={270} cy={90} r={5} fill="#4a90c8" />
      <Label x={75} y={50} size={10} color="#1d3a66">ドリー経路</Label>
      <Label x={150} y={196} size={9}>上から見た図（機能の詳細は公式Wikiで確認）</Label>
    </Frame>
  ),
  'vrc-save': () => (
    <Frame bg="#f4f1ea">
      {[['SNS投稿', '標準解像度で十分'], ['壁紙・トリミング', '高めの解像度'], ['印刷・グッズ', '高解像度＋確認']].map(([a, b], i) => (
        <g key={i} transform={`translate(${12 + i * 96},30)`}>
          <rect width={84} height={34 + i * 18} rx={6} fill={['#a9b7d0', '#5a6fa8', '#2b3a55'][i]} />
          <text x={42} y={20} textAnchor="middle" fontSize={9.5} fill="#fff" fontWeight={700}>{a}</text>
          <Label x={42} y={60 + i * 18 + 14} size={9}>{b}</Label>
        </g>
      ))}
      <rect x={30} y={150} width={240} height={32} rx={6} fill="#fff" stroke="#999" />
      <text x={150} y={170} textAnchor="middle" fontSize={10} fill="#333">保存先フォルダ → テーマ・日付で整理</text>
    </Frame>
  ),

  // ---------- 編集 ----------
  histogram: () => {
    const pts = Array.from({ length: 61 }).map((_, i) => {
      const x = i / 60
      const v = Math.exp(-Math.pow((x - 0.35) / 0.15, 2)) * 0.8 + Math.exp(-Math.pow((x - 0.75) / 0.1, 2)) * 0.5 + (i > 57 ? 0.9 : 0)
      return `${20 + x * 260},${170 - v * 130}`
    })
    return (
      <Frame bg="#1d2029">
        <defs><linearGradient id="hg"><stop offset="0" stopColor="#000" /><stop offset="1" stopColor="#fff" /></linearGradient></defs>
        <rect x={20} y={176} width={260} height={10} fill="url(#hg)" />
        <polygon points={`20,170 ${pts.join(' ')} 280,170`} fill="#8ab0e0" opacity={0.8} />
        <DarkLabel x={40} y={20} size={10} anchor="start">暗部</DarkLabel><DarkLabel x={262} y={20} size={10} anchor="end">明部</DarkLabel>
        <DarkLabel x={250} y={50} size={10}>右端の山＝白飛びの可能性</DarkLabel>
      </Frame>
    )
  },
  'tone-curve': () => (
    <Frame bg="#1d2029">
      {[0, 1].map((i) => (
        <g key={i} transform={`translate(${15 + i * 145},20)`}>
          <rect width={125} height={125} fill="#2a2e3a" stroke="#555" />
          <line x1={0} y1={125} x2={125} y2={0} stroke="#666" strokeDasharray="3 3" />
          <path d={i === 0 ? 'M0,125 C40,125 50,95 62,62 S85,0 125,0' : 'M0,100 C30,90 60,65 90,35 S115,10 125,8'} fill="none" stroke="#fff" strokeWidth={2.5} />
          <DarkLabel x={62} y={150} size={10}>{i === 0 ? 'S字：メリハリ' : '黒を浮かせる：フィルム風'}</DarkLabel>
        </g>
      ))}
    </Frame>
  ),
  grading: () => (
    <Frame bg="#000">
      {[0, 1].map((i) => (
        <g key={i} transform={`translate(${i * 150},0)`}>
          <defs><linearGradient id={`gr${i}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={i ? '#1f4a5a' : '#6a7480'} /><stop offset="1" stopColor={i ? '#0d2028' : '#3a3e44'} /></linearGradient></defs>
          <rect x={1} width={148} height={200} fill={`url(#gr${i})`} />
          <circle cx={110} cy={50} r={14} fill={i ? '#f0a050' : '#d8d0c0'} />
          <Avatar x={70} y={240} h={200} fill={i ? '#f0c8a0' : '#d8ccc0'} cloth={i ? '#2a4a58' : '#555a66'} hair="#222" />
          <DarkLabel x={75} y={190} size={10}>{i ? 'グレーディング後' : '補正後（中立）'}</DarkLabel>
        </g>
      ))}
    </Frame>
  ),
  finishing: () => (
    <Frame bg="#30384a">
      <Avatar x={150} y={250} h={230} />
      <defs><radialGradient id="vig" cx="0.5" cy="0.45" r="0.7"><stop offset="0.55" stopColor="#000" stopOpacity="0" /><stop offset="1" stopColor="#000" stopOpacity="0.7" /></radialGradient></defs>
      <rect width={W} height={H} fill="url(#vig)" />
      <circle cx={150} cy={45} r={40} fill="#fff" opacity={0.08} />
      <DarkLabel x={50} y={20} size={10}>ビネット</DarkLabel><DarkLabel x={235} y={50} size={10}>顔を少し明るく</DarkLabel>
    </Frame>
  ),
  workflow: () => (
    <Frame bg="#f4f1ea">
      {['テーマ', 'リサーチ', '設計', '撮影', '選別', '編集', '振り返り'].map((l, i) => {
        const a = (i / 7) * Math.PI * 2 - Math.PI / 2
        const x = 150 + Math.cos(a) * 78, y = 100 + Math.sin(a) * 78
        return <g key={i}><circle cx={x} cy={y} r={22} fill={i === 0 ? '#e0a040' : '#2b3a55'} /><text x={x} y={y + 4} textAnchor="middle" fontSize={10} fill="#fff" fontWeight={700}>{l}</text></g>
      })}
      <circle cx={150} cy={100} r={50} fill="none" stroke="#aaa" strokeDasharray="4 4" />
      <text x={150} y={104} textAnchor="middle" fontSize={11} fill="#555">7段階</text>
    </Frame>
  ),
}

export const diagramIds = Object.keys(diagrams)

export function Diagram({ id, caption }: { id: string; caption?: string }) {
  const render = diagrams[id]
  return (
    <figure className="diagram">
      {render ? render() : <div className="diagram-missing">図解「{id}」は準備中です</div>}
      {caption && <figcaption>{caption}</figcaption>}
    </figure>
  )
}
