// 関節角度から人型を描くSVG部品。図解とポージング研究室で共用する。
// 角度は度数。0 = 真下、90 = 画面右、-90 = 画面左、180 = 真上。

export interface Pose {
  torso: number // 胴体の傾き（0=直立、正=画面右へ傾く）
  head: number // 頭の傾き（胴体に対する追加角）
  shoulderTilt: number // 肩のラインの傾き
  hipTilt: number // 腰のラインの傾き
  lUpper: number; lLower: number // 画面左側の腕（上腕・前腕、絶対角）
  rUpper: number; rLower: number
  lThigh: number; lShin: number // 画面左側の脚
  rThigh: number; rShin: number
}

export const neutralPose: Pose = {
  torso: 0, head: 0, shoulderTilt: 0, hipTilt: 0,
  lUpper: -8, lLower: -4, rUpper: 8, rLower: 4,
  lThigh: -4, lShin: -2, rThigh: 4, rShin: 2,
}

const rad = (d: number) => (d * Math.PI) / 180
const dir = (a: number): [number, number] => [Math.sin(rad(a)), Math.cos(rad(a))]
const add = (p: [number, number], a: number, len: number): [number, number] => {
  const [dx, dy] = dir(a)
  return [p[0] + dx * len, p[1] + dy * len]
}

export function poseJoints(pose: Pose, x: number, y: number, h: number) {
  const hip: [number, number] = [x, y]
  const up = 180 + pose.torso
  const neck = add(hip, up, h * 0.3)
  const perpS = up + 90 + pose.shoulderTilt
  const perpH = up + 90 + pose.hipTilt
  const sw = h * 0.085
  const hw = h * 0.06
  const lSh = add(neck, perpS + 180, sw) // 画面左（perpは右向き）
  const rSh = add(neck, perpS, sw)
  const lHip = add(hip, perpH + 180, hw)
  const rHip = add(hip, perpH, hw)
  // perp の向きは torso=0 のとき up+90 = 270 = 左方向になるため左右を補正
  const [L1, R1] = lSh[0] < rSh[0] ? [lSh, rSh] : [rSh, lSh]
  const [L2, R2] = lHip[0] < rHip[0] ? [lHip, rHip] : [rHip, lHip]
  const headC = add(neck, up + pose.head, h * 0.1)
  const lEl = add(L1, pose.lUpper, h * 0.17)
  const lHa = add(lEl, pose.lLower, h * 0.16)
  const rEl = add(R1, pose.rUpper, h * 0.17)
  const rHa = add(rEl, pose.rLower, h * 0.16)
  const lKn = add(L2, pose.lThigh, h * 0.25)
  const lFt = add(lKn, pose.lShin, h * 0.25)
  const rKn = add(R2, pose.rThigh, h * 0.25)
  const rFt = add(rKn, pose.rShin, h * 0.25)
  return { hip, neck, lSh: L1, rSh: R1, lHip: L2, rHip: R2, headC, lEl, lHa, rEl, rHa, lKn, lFt, rKn, rFt }
}

/** 目。小さな図でも読めるよう、白目＋黒目＋ハイライトで描き、顔の向き（facing）に寄せる */
function Eyes({ cx, cy, h, facing }: { cx: number; cy: number; h: number; facing: number }) {
  const ex = cx + facing * h * 0.022, ey = cy + h * 0.018
  if (h < 34) {
    const r = Math.max(0.9, h * 0.016)
    return <g fill="#1d1a2a">{[-1, 1].map((k) => <circle key={k} cx={ex + k * h * 0.03} cy={ey} r={r} />)}</g>
  }
  return (
    <g>
      {[-1, 1].map((k) => {
        const x0 = ex + k * h * 0.031
        return (
          <g key={k}>
            <ellipse cx={x0} cy={ey} rx={h * 0.017} ry={h * 0.022} fill="#ffffff" stroke="#2a2238" strokeWidth={h * 0.004} />
            <ellipse cx={x0 + facing * h * 0.005} cy={ey + h * 0.003} rx={h * 0.011} ry={h * 0.016} fill="#3a2a5a" />
            <circle cx={x0 + facing * h * 0.005 - h * 0.004} cy={ey - h * 0.005} r={h * 0.004} fill="#ffffff" />
          </g>
        )
      })}
    </g>
  )
}

export function PoseFigure({
  pose, x, y, h, fill = '#e8d3c4', cloth = '#5a6fa8', hair = '#3a3046', silhouette = false, showLine = false, facing = 0,
}: {
  pose: Pose; x: number; y: number; h: number; fill?: string; cloth?: string; hair?: string; silhouette?: boolean; showLine?: boolean; facing?: number
}) {
  const j = poseJoints(pose, x, y, h)
  const c = silhouette ? '#111' : cloth
  const s = silhouette ? '#111' : fill
  const hr = silhouette ? '#111' : hair
  const limb = h * 0.055
  const line = (a: [number, number], b: [number, number], col: string, w = limb) => (
    <line x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} stroke={col} strokeWidth={w} strokeLinecap="round" />
  )
  const torso = `M${j.lSh[0]},${j.lSh[1]} L${j.rSh[0]},${j.rSh[1]} L${j.rHip[0]},${j.rHip[1]} L${j.lHip[0]},${j.lHip[1]} Z`
  // ラインオブアクション：頭→首→腰→支持脚の足先をなめらかに結ぶ
  const supportFoot = j.lFt[1] > j.rFt[1] ? j.lFt : j.rFt
  const loa = `M${j.headC[0]},${j.headC[1] - h * 0.07} Q${j.neck[0]},${j.neck[1]} ${j.hip[0]},${j.hip[1]} T${supportFoot[0]},${supportFoot[1]}`
  return (
    <g>
      {/* 脚 */}
      {line(j.lHip, j.lKn, c)}{line(j.lKn, j.lFt, c)}
      {line(j.rHip, j.rKn, c)}{line(j.rKn, j.rFt, c)}
      {/* 胴体 */}
      <path d={torso} fill={c} stroke={c} strokeWidth={limb * 0.9} strokeLinejoin="round" />
      {/* スカート風の裾（シルエットの特徴） */}
      <path d={`M${j.lHip[0] - h * 0.02},${j.lHip[1]} L${j.rHip[0] + h * 0.02},${j.rHip[1]} L${j.rHip[0] + h * 0.07},${j.rHip[1] + h * 0.12} L${j.lHip[0] - h * 0.07},${j.lHip[1] + h * 0.12} Z`} fill={c} />
      {/* 腕 */}
      {line(j.lSh, j.lEl, silhouette ? c : s, limb * 0.85)}{line(j.lEl, j.lHa, silhouette ? c : s, limb * 0.8)}
      {line(j.rSh, j.rEl, silhouette ? c : s, limb * 0.85)}{line(j.rEl, j.rHa, silhouette ? c : s, limb * 0.8)}
      {/* 首と頭 */}
      {line(j.neck, j.headC, s, limb * 0.7)}
      <circle cx={j.headC[0]} cy={j.headC[1]} r={h * 0.075} fill={s} />
      <path d={`M${j.headC[0] - h * 0.08},${j.headC[1] + h * 0.02} Q${j.headC[0]},${j.headC[1] - h * 0.13} ${j.headC[0] + h * 0.08},${j.headC[1] + h * 0.02} L${j.headC[0] + h * 0.085},${j.headC[1] + h * 0.09} L${j.headC[0] + h * 0.05},${j.headC[1] - h * 0.01} L${j.headC[0] - h * 0.05},${j.headC[1] - h * 0.01} L${j.headC[0] - h * 0.085},${j.headC[1] + h * 0.09} Z`} fill={hr} />
      {/* 耳（アバターらしい特徴としてシルエットに出る） */}
      <path d={`M${j.headC[0] - h * 0.06},${j.headC[1] - h * 0.04} l${-h * 0.03},${-h * 0.09} l${h * 0.06},${h * 0.05} Z M${j.headC[0] + h * 0.06},${j.headC[1] - h * 0.04} l${h * 0.03},${-h * 0.09} l${-h * 0.06},${h * 0.05} Z`} fill={hr} />
      {!silhouette && <Eyes cx={j.headC[0]} cy={j.headC[1]} h={h} facing={facing} />}
      {showLine && <path d={loa} fill="none" stroke="#ff5a5a" strokeWidth={h * 0.012} strokeDasharray={`${h * 0.03} ${h * 0.02}`} />}
    </g>
  )
}

/** 簡易な立ち姿（構図図解用）。x,y は足元中心。facing で顔（目）の向きを示す */
export function Avatar({ x, y, h, facing = 0, fill, cloth, hair, silhouette }: { x: number; y: number; h: number; facing?: -1 | 0 | 1; fill?: string; cloth?: string; hair?: string; silhouette?: boolean }) {
  const pose: Pose = { ...neutralPose, head: -facing * 8, torso: facing * 2 }
  return <PoseFigure pose={pose} x={x} y={y - h * 0.5} h={h} fill={fill} cloth={cloth} hair={hair} silhouette={silhouette} facing={facing} />
}

/** 顔の中心（目の高さ）の座標を返す：構図ゲームの判定用 */
export function avatarEye(x: number, y: number, h: number) {
  return { x, y: y - h * 0.5 - h * 0.4 }
}
