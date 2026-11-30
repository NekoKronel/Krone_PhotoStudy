import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Avatar } from '../components/figure'
import { TechLinks, TermLinks } from '../components/ui'

// 焦点距離・画角シミュレーター。
// 「画角（焦点距離）が変えるのは写る範囲」「遠近感・圧縮効果を変えるのはカメラと被写体の距離」を、
// 2つのモード（主役の大きさをそろえる／カメラの位置を固定する）で切り分けて体験する。
// 場面は単位メートルの簡易3D。カメラは高さ1.5m・水平向き、主役は z=0、背景は奥（z>0）にある。

const W = 600, H = 400 // 3:2（35mm判と同じ比率）
const CAM_Y = 1.5, SUBJ_H = 1.65
const TOWER = { z: 30, h: 22, w: 5 }
const TREES = [{ x: -3.5, z: 6 }, { x: 4, z: 12 }, { x: -5, z: 18 }]
const MOON = { deg: 3, elev: 9 } // 無限遠。見かけの直径（度）と仰角（度）
const mmFromFov = (fov: number) => 18 / Math.tan((fov * Math.PI) / 360) // 35mm判の横36mmで換算
const lensName = (mm: number) => (mm < 24 ? '超広角' : mm < 35 ? '広角' : mm < 70 ? '標準' : mm < 135 ? '中望遠' : '望遠')

interface Cam { fov: number; d: number }
function focal(fov: number) { return W / 2 / Math.tan((fov * Math.PI) / 360) }
/** 主役が画面の高さの55%になる距離 */
function framingDistance(fov: number) { return (focal(fov) * SUBJ_H) / (0.55 * H) }

function Scene({ cam, small, label }: { cam: Cam; small?: boolean; label?: string }) {
  const f = focal(cam.fov)
  const P = (x: number, y: number, z: number) => { const Z = z + cam.d; return Z <= 0.3 ? null : [W / 2 + (f * x) / Z, H / 2 - (f * (y - CAM_Y)) / Z] as const }
  const horizonY = H / 2
  // 地面の格子：奥へ伸びる線と、手前を横切る線
  const lines: string[] = []
  for (const x of [-6, -3, 0, 3, 6]) { const a = P(x, 0, -cam.d + 0.6), b = P(x, 0, 400); if (a && b) lines.push(`M${a[0]},${a[1]}L${b[0]},${b[1]}`) }
  for (let z = -cam.d + 1; z < 120; z += z < 20 ? 2 : 10) { const a = P(-60, 0, z), b = P(60, 0, z); if (a && b && a[1] < H + 50) lines.push(`M${a[0]},${a[1]}L${b[0]},${b[1]}`) }
  const tw = P(-TOWER.w / 2, TOWER.h, TOWER.z), tb = P(TOWER.w / 2, 0, TOWER.z)
  const subjTop = P(0, SUBJ_H, 0), subjFoot = P(0, 0, 0)
  const moonR = f * Math.tan((MOON.deg * Math.PI) / 360)
  const moonY = horizonY - f * Math.tan((MOON.elev * Math.PI) / 180)
  return (
    <figure className={`lens-scene ${small ? 'small' : ''}`}>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`${label ?? ''}画角${cam.fov.toFixed(0)}°・距離${cam.d.toFixed(1)}mからの見え方`}>
        <defs><linearGradient id="lens-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#7ea6d8" /><stop offset="1" stopColor="#dbe7f3" /></linearGradient></defs>
        <rect width={W} height={horizonY} fill="url(#lens-sky)" />
        <rect y={horizonY} width={W} height={H - horizonY} fill="#a7b98f" />
        <circle cx={W * 0.72} cy={moonY} r={moonR} fill="#fff7d6" stroke="#e8d9a0" />
        <path d={lines.join('')} stroke="#7d9165" strokeWidth={1.2} fill="none" />
        {tw && tb && <rect x={tw[0]} y={tw[1]} width={tb[0] - tw[0]} height={tb[1] - tw[1]} fill="#8f7d9c" stroke="#5e4f6b" />}
        {TREES.map((t, i) => { const top = P(t.x, 4.5, t.z), foot = P(t.x, 0, t.z); if (!top || !foot) return null; const hh = foot[1] - top[1]; return <g key={i}><rect x={foot[0] - hh * 0.04} y={foot[1] - hh * 0.4} width={hh * 0.08} height={hh * 0.4} fill="#6b5440" /><circle cx={foot[0]} cy={foot[1] - hh * 0.65} r={hh * 0.3} fill="#4f7d4a" /></g> })}
        {subjTop && subjFoot && <Avatar x={subjFoot[0]} y={subjFoot[1]} h={subjFoot[1] - subjTop[1]} facing={0} />}
      </svg>
      {label && <figcaption>{label}</figcaption>}
    </figure>
  )
}

/** 上から見た配置図（カメラ・画角・主役・背景） */
function TopView({ cam }: { cam: Cam }) {
  const s = 4 // 1m = 4px（z方向）。距離が長いときは縮める
  const maxZ = TOWER.z + Math.max(cam.d, 10)
  const k = Math.min(s, 260 / maxZ)
  const ox = 90, oy = 280 // 主役の位置
  const cz = oy + cam.d * k
  const half = (cam.fov * Math.PI) / 360
  const reach = 300
  return (
    <svg viewBox="0 0 180 300" className="lens-top" role="img" aria-label="上から見た配置図">
      <rect width={180} height={300} fill="var(--surface-2)" rx={8} />
      <polygon points={`${ox},${cz} ${ox - Math.tan(half) * reach},${cz - reach} ${ox + Math.tan(half) * reach},${cz - reach}`} fill="#e0a040" opacity={0.25} />
      {TREES.map((t, i) => <circle key={i} cx={ox + t.x * k} cy={oy - t.z * k} r={3} fill="#4f7d4a" />)}
      <rect x={ox - (TOWER.w / 2) * k} y={oy - TOWER.z * k - 3} width={TOWER.w * k} height={6} fill="#8f7d9c" />
      <circle cx={ox} cy={oy} r={4} fill="#2b3a55" />
      {cz <= 296 && <rect x={ox - 6} y={cz - 4} width={12} height={8} rx={2} fill="#c05a5a" />}
      <text x={ox + 8} y={oy + 4} fontSize={9} fill="var(--text)">主役</text>
      <text x={ox + 8} y={oy - TOWER.z * k + 3} fontSize={9} fill="var(--text)">塔（{TOWER.z}m奥）</text>
      <text x={6} y={296} fontSize={9} fill="var(--muted)">{cz > 296 ? `カメラは下方向 ${cam.d.toFixed(0)}m` : 'カメラ'}</text>
    </svg>
  )
}

function metrics(cam: Cam) {
  const subj = SUBJ_H / cam.d // 画面上の大きさ（f を掛ける前）
  const tower = TOWER.h / (TOWER.z + cam.d)
  return { ratio: tower / subj, subjPct: (focal(cam.fov) * subj) / H, mm: mmFromFov(cam.fov) }
}

export default function LensSimulator() {
  const [mode, setMode] = useState<'frame' | 'fixed'>('frame')
  const [fov, setFov] = useState(40)
  const [dFixed, setDFixed] = useState(6)
  const [a, setA] = useState<Cam | null>(null)
  const d = mode === 'frame' ? framingDistance(fov) : dFixed
  const cam = { fov, d }
  const m = metrics(cam)
  const mA = a ? metrics(a) : null

  return (
    <div className="page">
      <p className="eyebrow">シミュレーター</p>
      <h1>焦点距離・画角シミュレーター</h1>
      <p className="lead">画角（焦点距離）とカメラの距離を別々に動かして、「写る範囲」と「遠近感・圧縮効果」が何で決まるのかを確かめます。VRChatでは、画角は主にカメラのズーム（FOV）、距離はカメラや自分の立ち位置で変えられます。</p>

      <div className="seg" role="tablist" aria-label="モード">
        <button type="button" role="tab" aria-selected={mode === 'frame'} className={mode === 'frame' ? 'active' : ''} onClick={() => setMode('frame')}>主役の大きさをそろえる</button>
        <button type="button" role="tab" aria-selected={mode === 'fixed'} className={mode === 'fixed' ? 'active' : ''} onClick={() => { setDFixed(Number(d.toFixed(1))); setMode('fixed') }}>カメラの位置を固定する</button>
      </div>
      <p className="small muted">{mode === 'frame' ? '画角を変えると、主役が同じ大きさに写るようにカメラが自動で前後に動きます（写真家が「広角で寄る」「望遠で離れる」のと同じ）。' : 'カメラの位置は動かさず、画角だけを変えます（その場でズームするのと同じ）。距離も別のスライダーで変えられます。'}</p>

      <div className="lens-layout">
        <div>
          <Scene cam={cam} label="今の見え方（B）" />
          <div className="lens-metrics">
            <div><span>画角</span><strong>{fov}°</strong><small>35mm判換算 約{Math.round(m.mm)}mm（{lensName(m.mm)}）</small></div>
            <div><span>カメラと主役の距離</span><strong>{d.toFixed(1)} m</strong><small>{mode === 'frame' ? '自動' : '固定'}</small></div>
            <div><span>背景の塔 ÷ 主役（画面上の大きさ）</span><strong>{m.ratio.toFixed(2)} 倍</strong><small>この比は距離だけで決まる</small></div>
          </div>
        </div>
        <div className="lens-side">
          <label className="ctrl"><span className="ctrl-row"><span>画角（FOV・横）</span><span>{fov}°</span></span><input type="range" min={8} max={100} value={fov} onChange={(e) => setFov(+e.target.value)} aria-label="画角" /></label>
          {mode === 'fixed' && <label className="ctrl"><span className="ctrl-row"><span>カメラと主役の距離</span><span>{dFixed.toFixed(1)} m</span></span><input type="range" min={1.5} max={60} step={0.5} value={dFixed} onChange={(e) => setDFixed(+e.target.value)} aria-label="カメラと主役の距離" /></label>}
          <TopView cam={cam} />
          <div className="btn-row">
            <button type="button" className="btn ghost small" onClick={() => setA({ ...cam })}>この見え方を A として残す</button>
            {a && <button type="button" className="btn ghost small" onClick={() => setA(null)}>A を消す</button>}
          </div>
        </div>
      </div>

      {a && mA && (
        <section className="card">
          <h2>A と B を見比べる</h2>
          <div className="lens-ab">
            <div><Scene cam={a} small label={`A：画角${a.fov}°・距離${a.d.toFixed(1)}m`} /><p className="small">塔÷主役 <strong>{mA.ratio.toFixed(2)}倍</strong></p></div>
            <div><Scene cam={cam} small label={`B：画角${cam.fov}°・距離${cam.d.toFixed(1)}m`} /><p className="small">塔÷主役 <strong>{m.ratio.toFixed(2)}倍</strong></p></div>
          </div>
          <p>{Math.abs(a.d - cam.d) < 0.05
            ? `距離が同じなので、塔と主役の大きさの比は同じ（${m.ratio.toFixed(2)}倍）です。画角が違っても遠近感は変わらず、${a.fov === cam.fov ? '同じ画です' : '狭い画角の画は、広い画角の画の中央を切り抜いて拡大したものと同じになります'}。`
            : `距離が ${a.d.toFixed(1)}m → ${cam.d.toFixed(1)}m と変わったので、塔と主役の大きさの比も ${mA.ratio.toFixed(2)}倍 → ${m.ratio.toFixed(2)}倍 に変わりました。${cam.d > a.d ? '離れるほど背景が相対的に大きく迫って見えます（圧縮効果）' : '近づくほど背景が相対的に小さく遠く見えます（遠近感の誇張）'}。`}</p>
        </section>
      )}

      <section className="card">
        <h2>やってみよう</h2>
        <ol className="lens-tasks">
          <li><strong>「カメラの位置を固定する」で画角だけ動かす。</strong><span>写る範囲は変わりますが、「塔 ÷ 主役」の数値は変わりません。画角は遠近感を変えないことが分かります。A に広い画角を残して B を狭くすると、B は A の中央を切り抜いた画と同じ見え方になっています。</span></li>
          <li><strong>「主役の大きさをそろえる」で画角を動かす。</strong><span>画角を狭めるとカメラが遠くへ下がり、「塔 ÷ 主役」の数値が大きくなります（背景が迫る＝圧縮効果）。画角を広げるとカメラが近づき、背景が小さく遠くなります（遠近感の誇張）。変えているのは距離です。</span></li>
          <li><strong>月を見る。</strong><span>月はとても遠い（無限遠とみなせる）ので、距離を変えても大きさは変わらず、画角だけで大きさが変わります。VRChatのワールドの空に描かれた月や太陽も同じように振る舞うことが多いです。</span></li>
        </ol>
        <p className="small muted">このシミュレーターは学習用の簡易な3Dモデルです。レンズの歪み（樽型・魚眼など）やセンサーの大きさの違いは再現していません。焦点距離の数値は、横36mm（35mm判）に換算した目安です。</p>
      </section>

      <section className="card">
        <h2>関連する学習</h2>
        <TechLinks ids={['focal-length', 'compression', 'camera-angle', 'perspective-drawing']} />
        <h3>用語</h3>
        <TermLinks ids={['angle-of-view', 'fov', 'focal-length', 'compression', 'wide-angle', 'telephoto']} />
        <p className="small"><Link to="/games/g02">ミニゲーム「カメラアングル実験室」</Link>では、カメラの高さと画角の組み合わせを課題で練習できます。</p>
      </section>
    </div>
  )
}
