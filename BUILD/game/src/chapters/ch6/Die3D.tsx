// F8：真正的立體二十面骰（正二十面體，Canvas 2D 投影＋仿射貼圖 A160＋法線明暗＋舊金稜線＋襯線數字）。
// 不裝新套件；停下來時由四元數精確對準擲到的那一面朝向鏡頭。
import { useEffect, useRef } from 'react'
import { assetUrl } from './Plates'

const TEX_SRC = 'assets/ch6/ch6_die_texture_A160.webp'

type Vec3 = [number, number, number]
type Quat = [number, number, number, number] // [w, x, y, z]

const add = (a: Vec3, b: Vec3): Vec3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]]
const sub = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
const scale = (a: Vec3, s: number): Vec3 => [a[0] * s, a[1] * s, a[2] * s]
const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const cross = (a: Vec3, b: Vec3): Vec3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
const norm = (a: Vec3): Vec3 => {
  const l = Math.hypot(a[0], a[1], a[2]) || 1
  return [a[0] / l, a[1] / l, a[2] / l]
}

// 正二十面體 12 頂點與 20 面（外法線朝外）
const PHI = (1 + Math.sqrt(5)) / 2
const VERTS: Vec3[] = (
  [
    [-1, PHI, 0],
    [1, PHI, 0],
    [-1, -PHI, 0],
    [1, -PHI, 0],
    [0, -1, PHI],
    [0, 1, PHI],
    [0, -1, -PHI],
    [0, 1, -PHI],
    [PHI, 0, -1],
    [PHI, 0, 1],
    [-PHI, 0, -1],
    [-PHI, 0, 1],
  ] as Vec3[]
).map(norm)

const RAW_FACES: [number, number, number][] = [
  [0, 11, 5],
  [0, 5, 1],
  [0, 1, 7],
  [0, 7, 10],
  [0, 10, 11],
  [1, 5, 9],
  [5, 11, 4],
  [11, 10, 2],
  [10, 7, 6],
  [7, 1, 8],
  [3, 9, 4],
  [3, 4, 2],
  [3, 2, 6],
  [3, 6, 8],
  [3, 8, 9],
  [4, 9, 5],
  [2, 4, 11],
  [6, 2, 10],
  [8, 6, 7],
  [9, 8, 1],
]

// 20 面的點數（對面和為 21）
const FACE_NUMS = [20, 2, 14, 8, 18, 12, 16, 4, 6, 10, 1, 19, 7, 13, 3, 9, 5, 17, 15, 11]

interface FaceInfo {
  idx: [number, number, number]
  num: number
  center: Vec3
  normal: Vec3
  /** 材質圖上每一面取不同位置（0～1） */
  uv: [[number, number], [number, number], [number, number]]
  /** 讓這一面正面朝向鏡頭且數字直立的旋轉四元數 */
  targetQ: Quat
}

function mat3ToQuat(m: [Vec3, Vec3, Vec3]): Quat {
  const [[m00, m01, m02], [m10, m11, m12], [m20, m21, m22]] = m
  const tr = m00 + m11 + m22
  let w: number, x: number, y: number, z: number
  if (tr > 0) {
    const s = Math.sqrt(tr + 1) * 2
    w = 0.25 * s
    x = (m21 - m12) / s
    y = (m02 - m20) / s
    z = (m10 - m01) / s
  } else if (m00 > m11 && m00 > m22) {
    const s = Math.sqrt(1 + m00 - m11 - m22) * 2
    w = (m21 - m12) / s
    x = 0.25 * s
    y = (m01 + m10) / s
    z = (m02 + m20) / s
  } else if (m11 > m22) {
    const s = Math.sqrt(1 + m11 - m00 - m22) * 2
    w = (m02 - m20) / s
    x = (m01 + m10) / s
    y = 0.25 * s
    z = (m12 + m21) / s
  } else {
    const s = Math.sqrt(1 + m22 - m00 - m11) * 2
    w = (m10 - m01) / s
    x = (m02 + m20) / s
    y = (m12 + m21) / s
    z = 0.25 * s
  }
  const l = Math.hypot(w, x, y, z) || 1
  return [w / l, x / l, y / l, z / l]
}

function qMul(a: Quat, b: Quat): Quat {
  return [
    a[0] * b[0] - a[1] * b[1] - a[2] * b[2] - a[3] * b[3],
    a[0] * b[1] + a[1] * b[0] + a[2] * b[3] - a[3] * b[2],
    a[0] * b[2] - a[1] * b[3] + a[2] * b[0] + a[3] * b[1],
    a[0] * b[3] + a[1] * b[2] - a[2] * b[1] + a[3] * b[0],
  ]
}

function qFromAxis(axis: Vec3, rad: number): Quat {
  const [x, y, z] = norm(axis)
  const h = rad * 0.5
  const s = Math.sin(h)
  return [Math.cos(h), x * s, y * s, z * s]
}

function qSlerp(a: Quat, b: Quat, t: number): Quat {
  let [bw, bx, by, bz] = b
  let d = a[0] * bw + a[1] * bx + a[2] * by + a[3] * bz
  if (d < 0) {
    d = -d
    bw = -bw
    bx = -bx
    by = -by
    bz = -bz
  }
  if (d > 0.9995) {
    const r: Quat = [a[0] + t * (bw - a[0]), a[1] + t * (bx - a[1]), a[2] + t * (by - a[2]), a[3] + t * (bz - a[3])]
    const l = Math.hypot(...r) || 1
    return [r[0] / l, r[1] / l, r[2] / l, r[3] / l]
  }
  const th = Math.acos(d)
  const s0 = Math.sin((1 - t) * th) / Math.sin(th)
  const s1 = Math.sin(t * th) / Math.sin(th)
  return [s0 * a[0] + s1 * bw, s0 * a[1] + s1 * bx, s0 * a[2] + s1 * by, s0 * a[3] + s1 * bz]
}

function qRot(q: Quat, v: Vec3): Vec3 {
  const [w, x, y, z] = q
  const tx = 2 * (y * v[2] - z * v[1])
  const ty = 2 * (z * v[0] - x * v[2])
  const tz = 2 * (x * v[1] - y * v[0])
  return [v[0] + w * tx + (y * tz - z * ty), v[1] + w * ty + (z * tx - x * tz), v[2] + w * tz + (x * ty - y * tx)]
}

const FACES: FaceInfo[] = RAW_FACES.map((raw, fi) => {
  const v0 = VERTS[raw[0]]
  const v1 = VERTS[raw[1]]
  const v2 = VERTS[raw[2]]
  const center = scale(add(add(v0, v1), v2), 1 / 3)
  let n = norm(cross(sub(v1, v0), sub(v2, v0)))
  let idx: [number, number, number] = raw
  if (dot(n, center) < 0) {
    idx = [raw[0], raw[2], raw[1]]
    n = scale(n, -1)
  }
  const a0 = VERTS[idx[0]]
  const ez = n
  const ey = norm(sub(a0, center))
  const ex = norm(cross(ey, ez))
  // 稍微傾 7 度讓周圍稜面看得見立體感，正面數字依然清晰朝向鏡頭
  const tilt = qFromAxis([1, -0.35, 0], 0.12)
  const targetQ = qMul(tilt, mat3ToQuat([ex, ey, ez]))
  // 每一面在 A160 材質上切不同區塊
  const col = fi % 5
  const row = Math.floor(fi / 5)
  const u0 = 0.08 + col * 0.165
  const v0t = 0.08 + row * 0.21
  const r = 0.16
  const ang = (fi * 1.17) % (Math.PI * 2)
  const uv: [[number, number], [number, number], [number, number]] = [
    [u0 + r * Math.cos(ang), v0t + r * Math.sin(ang)],
    [u0 + r * Math.cos(ang + (2 * Math.PI) / 3), v0t + r * Math.sin(ang + (2 * Math.PI) / 3)],
    [u0 + r * Math.cos(ang + (4 * Math.PI) / 3), v0t + r * Math.sin(ang + (4 * Math.PI) / 3)],
  ]
  return { idx, num: FACE_NUMS[fi], center, normal: n, uv, targetQ }
})

const FACE_BY_NUM = new Map<number, FaceInfo>(FACES.map((f) => [f.num, f]))

/** 計算把三角形 (s0,s1,s2) 映射到 (d0,d1,d2) 的 2D 仿射矩陣 [a,b,c,d,e,f] */
function affineTri(
  s0: [number, number],
  s1: [number, number],
  s2: [number, number],
  d0: [number, number],
  d1: [number, number],
  d2: [number, number],
): [number, number, number, number, number, number] | null {
  const denom = (s0[0] - s2[0]) * (s1[1] - s2[1]) - (s1[0] - s2[0]) * (s0[1] - s2[1])
  if (Math.abs(denom) < 1e-6) return null
  const a = ((d0[0] - d2[0]) * (s1[1] - s2[1]) - (d1[0] - d2[0]) * (s0[1] - s2[1])) / denom
  const c = ((d1[0] - d2[0]) * (s0[0] - s2[0]) - (d0[0] - d2[0]) * (s1[0] - s2[0])) / denom
  const e = d0[0] - a * s0[0] - c * s0[1]
  const b = ((d0[1] - d2[1]) * (s1[1] - s2[1]) - (d1[1] - d2[1]) * (s0[1] - s2[1])) / denom
  const d = ((d1[1] - d2[1]) * (s0[0] - s2[0]) - (d0[1] - d2[1]) * (s1[0] - s2[0])) / denom
  const f = d0[1] - b * s0[0] - d * s0[1]
  return [a, b, c, d, e, f]
}

// 右上暖桌燈主光（對齊 A142 右上桌燈與 A159 手背高光）＋左下極淡冷光環境補光
const LIGHT = norm([0.54, 0.52, 0.66])
const FILL = norm([-0.6, -0.35, 0.5])
const HALF_VEC = norm(add(LIGHT, [0, 0, 1]))

function drawDie(ctx: CanvasRenderingContext2D, size: number, q: Quat, tex: HTMLImageElement | null) {
  ctx.clearRect(0, 0, size, size)
  const cx = size * 0.5
  const cy = size * 0.5
  const R = size * 0.43
  const camD = 4.6

  const rv = VERTS.map((v) => qRot(q, v))
  const proj = rv.map(([x, y, z]): [number, number] => {
    const k = camD / (camD - z)
    return [cx + x * R * k, cy - y * R * k]
  })

  const vis: { f: FaceInfo; z: number; n: Vec3; p: [[number, number], [number, number], [number, number]] }[] = []
  for (const f of FACES) {
    const n = qRot(q, f.normal)
    const [i0, i1, i2] = f.idx
    const p0 = proj[i0]
    const p1 = proj[i1]
    const p2 = proj[i2]
    // 螢幕座標背面剔除
    const cross2 = (p1[0] - p0[0]) * (p2[1] - p0[1]) - (p1[1] - p0[1]) * (p2[0] - p0[0])
    if (cross2 >= 0) continue
    const z = (rv[i0][2] + rv[i1][2] + rv[i2][2]) / 3
    vis.push({ f, z, n, p: [p0, p1, p2] })
  }
  vis.sort((a, b) => a.z - b.z)

  const tw = tex?.naturalWidth || 0
  const th = tex?.naturalHeight || 0
  // 標準正三角形空間（畫數字用，隨面立體透視變形）
  const ns0: [number, number] = [0, -34]
  const ns1: [number, number] = [-29.4, 17]
  const ns2: [number, number] = [29.4, 17]

  for (const { f, n, p } of vis) {
    const [p0, p1, p2] = p
    // 稍微往外撐 0.35px 消除三角形接縫抗鋸齒透縫
    const mx = (p0[0] + p1[0] + p2[0]) / 3
    const my = (p0[1] + p1[1] + p2[1]) / 3
    const exp = (pt: [number, number]): [number, number] => [pt[0] + (pt[0] - mx) * 0.015, pt[1] + (pt[1] - my) * 0.015]
    const e0 = exp(p0)
    const e1 = exp(p1)
    const e2 = exp(p2)

    ctx.save()
    ctx.beginPath()
    ctx.moveTo(e0[0], e0[1])
    ctx.lineTo(e1[0], e1[1])
    ctx.lineTo(e2[0], e2[1])
    ctx.closePath()
    ctx.clip()

    if (tex && tw > 0 && th > 0) {
      const s0: [number, number] = [f.uv[0][0] * tw, f.uv[0][1] * th]
      const s1: [number, number] = [f.uv[1][0] * tw, f.uv[1][1] * th]
      const s2: [number, number] = [f.uv[2][0] * tw, f.uv[2][1] * th]
      const m = affineTri(s0, s1, s2, e0, e1, e2)
      if (m) {
        ctx.save()
        ctx.transform(m[0], m[1], m[2], m[3], m[4], m[5])
        ctx.drawImage(tex, 0, 0)
        ctx.restore()
      }
    } else {
      ctx.fillStyle = '#5B1F22'
      ctx.fill()
    }

    // 照法線做明暗（右上暖桌燈側光＋高光＋左下微冷補光，保留老式酒紅樹脂層次）
    const ndl = Math.max(0, dot(n, LIGHT))
    const fill = Math.max(0, dot(n, FILL)) * 0.14
    const spec = Math.pow(Math.max(0, dot(n, HALF_VEC)), 22) * 0.24
    const shade = 0.32 + 0.64 * ndl + fill
    if (shade < 0.84) {
      ctx.fillStyle = `rgba(12, 4, 7, ${Math.min(0.74, (0.84 - shade) * 1.12)})`
      ctx.fillRect(0, 0, size, size)
    } else {
      ctx.fillStyle = `rgba(255, 224, 178, ${Math.min(0.3, (shade - 0.84) * 0.92 + spec)})`
      ctx.fillRect(0, 0, size, size)
    }

    // 面上數字（象牙色襯線字，隨三角形做仿射透視）
    if (n[2] > 0.14) {
      const nm = affineTri(ns0, ns1, ns2, p0, p1, p2)
      if (nm) {
        ctx.save()
        ctx.transform(nm[0], nm[1], nm[2], nm[3], nm[4], nm[5])
        const alpha = Math.min(1, (n[2] - 0.14) / 0.38)
        ctx.fillStyle = `rgba(242, 232, 210, ${(0.55 + 0.45 * ndl) * alpha})`
        ctx.font = 'bold 21px Georgia, "Noto Serif TC", serif'
        ctx.textAlign = 'center'
        ctx.textBaseline = 'middle'
        ctx.fillText(String(f.num), 0, 1)
        if (f.num === 6 || f.num === 9) {
          ctx.fillRect(-5.5, 11.5, 11, 1.6)
        }
        ctx.restore()
      }
    }

    ctx.restore()

    // 細舊金色稜線
    ctx.beginPath()
    ctx.moveTo(p0[0], p0[1])
    ctx.lineTo(p1[0], p1[1])
    ctx.lineTo(p2[0], p2[1])
    ctx.closePath()
    ctx.strokeStyle = `rgba(206, 174, 126, ${(0.28 + 0.48 * ndl).toFixed(2)})`
    ctx.lineWidth = Math.max(0.9, size / 140)
    ctx.lineJoin = 'round'
    ctx.stroke()
  }
}

export interface DieThrowVec {
  /** 歸一化拖曳方向（-1～1），僅影響視覺落點與轉速，絕不影響抽樣結果 */
  dx: number
  dy: number
  /** 施力強度（0～1） */
  power: number
}

export interface Die3DProps {
  /** held：捏在指間慢晃；rolling：桌上翻滾並停在 target；settled：靜止在 target */
  mode: 'held' | 'rolling' | 'settled'
  /** 停下來的點數（1～20） */
  target: number
  /** 每換一次 rollKey 觸發一輪新滾動（重擲時 +1） */
  rollKey: number
  /** 滾動時長（毫秒，預設 1560） */
  durationMs?: number
  /** 減少動態：不晃、不滾 */
  reduce: boolean
  /** 拖曳投擲向量（僅影響視覺軌跡與轉速，不影響機率） */
  throwVec?: DieThrowVec | null
  /** 拖曳蓄力中的手勢偏移（像素歸一化 -1～1），讓指間骰子微傾 */
  pullTilt?: { x: number; y: number } | null
  /** 高度回報（0=桌面，1=最高點），用來驅動高度與桌面陰影 */
  onMotion?: (m: { x: number; y: number; h: number }) => void
  /** 每次落地彈起（strength 隨彈跳衰減 1 → 0.52 → 0.24） */
  onBounce?: (strength: number) => void
  className?: string
}

/** 單一顆立體二十面骰 Canvas（以 A160 材質貼圖） */
export function Die3D({ mode, target, rollKey, durationMs = 1560, reduce, throwVec, pullTilt, onMotion, onBounce, className = '' }: Die3DProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const texRef = useRef<HTMLImageElement | null>(null)
  const qRef = useRef<Quat>(FACE_BY_NUM.get(20)!.targetQ)
  const restPosRef = useRef<{ x: number; y: number }>({ x: 45.5, y: 58 })
  const pullRef = useRef(pullTilt)
  pullRef.current = pullTilt
  const throwRef = useRef(throwVec)
  throwRef.current = throwVec
  const onMotionRef = useRef(onMotion)
  onMotionRef.current = onMotion
  const onBounceRef = useRef(onBounce)
  onBounceRef.current = onBounce

  useEffect(() => {
    const img = new Image()
    img.src = assetUrl(TEX_SRC)
    img.onload = () => {
      texRef.current = img
      const c = canvasRef.current
      if (c) {
        const ctx = c.getContext('2d')
        if (ctx) drawDie(ctx, c.width, qRef.current, img)
      }
    }
  }, [])

  useEffect(() => {
    const c = canvasRef.current
    if (!c) return
    const ctx = c.getContext('2d')
    if (!ctx) return
    const endQ = (FACE_BY_NUM.get(target) ?? FACE_BY_NUM.get(20)!).targetQ

    if (mode === 'settled' || (mode === 'rolling' && reduce)) {
      qRef.current = endQ
      drawDie(ctx, c.width, endQ, texRef.current)
      onMotionRef.current?.({ x: restPosRef.current.x, y: restPosRef.current.y, h: 0 })
      return
    }

    if (mode === 'held') {
      const baseQ = FACE_BY_NUM.get(20)!.targetQ
      if (reduce) {
        qRef.current = baseQ
        drawDie(ctx, c.width, baseQ, texRef.current)
        return
      }
      let raf = 0
      const t0 = performance.now()
      const tick = (now: number) => {
        const t = (now - t0) / 1000
        const pull = pullRef.current
        const px = pull ? pull.x * 0.42 : 0
        const py = pull ? pull.y * 0.38 : 0
        const qx = qFromAxis([1, 0, 0], Math.sin(t * 1.15) * 0.12 + py)
        const qy = qFromAxis([0, 1, 0], Math.cos(t * 0.85) * 0.16 - px)
        const qz = qFromAxis([0, 0, 1], Math.sin(t * 0.65) * 0.07 + px * 0.25)
        const q = qMul(qz, qMul(qy, qMul(qx, baseQ)))
        qRef.current = q
        drawDie(ctx, c.width, q, texRef.current)
        raf = requestAnimationFrame(tick)
      }
      raf = requestAnimationFrame(tick)
      return () => cancelAnimationFrame(raf)
    }

    // mode === 'rolling' && !reduce
    let raf = 0
    const t0 = performance.now()
    const isReroll = rollKey > 1
    const tv = isReroll ? null : throwRef.current
    const startX = isReroll ? restPosRef.current.x : 54.6
    const startY = isReroll ? restPosRef.current.y : 47.2
    const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v))
    const endX = isReroll
      ? clamp(restPosRef.current.x - 4.5, 28, 60)
      : tv
        ? clamp(45.5 + tv.dx * (11 + tv.power * 7), 24, 62)
        : 45.5
    const endY = isReroll
      ? clamp(restPosRef.current.y + 1.5, 42, 66)
      : tv
        ? clamp(57.5 + tv.dy * (8 + tv.power * 5), 39, 67)
        : 58
    restPosRef.current = { x: endX, y: endY }
    // 起始多轉幾圈，最後精確收斂到 endQ（拖曳力道只影響轉速與軸向）
    const pwr = tv ? tv.power : 0.35
    const spinAxis = norm([
      0.72 + (rollKey % 2) * 0.22 + (tv ? tv.dy * 0.38 : 0),
      0.92 + (tv ? -tv.dx * 0.35 : 0),
      -0.42 + (tv ? tv.dx * 0.18 : 0),
    ])
    const totalSpin = Math.PI * (isReroll ? 5.6 : 6.4 + pwr * 2.4)
    let b1 = false
    let b2 = false
    let b3 = false

    const tick = (now: number) => {
      const u = Math.min(1, (now - t0) / durationMs)
      // 位置：離手後前半快、撞擊後漸緩減速滾到桌面停點
      const easeOut = 1 - Math.pow(1 - u, 2.75)
      const x = startX + (endX - startX) * easeOut
      const yBase = startY + (endY - startY) * easeOut
      // 三拍落地：u=0.28 第一下重撞，u=0.56 第二下彈落，u=0.76 第三下輕敲，0.76~1.00 沿稜減速搖停
      let h = 0
      if (u < 0.28) {
        const k = u / 0.28
        h = isReroll ? Math.sin(k * Math.PI) * 0.92 : (1 - k * k) * (0.86 + pwr * 0.22)
      } else if (u < 0.56) {
        if (!b1) {
          b1 = true
          onBounceRef.current?.(1.0)
        }
        const k = (u - 0.28) / 0.28
        h = Math.sin(k * Math.PI) * (0.46 + pwr * 0.1)
      } else if (u < 0.76) {
        if (!b2) {
          b2 = true
          onBounceRef.current?.(0.54)
        }
        const k = (u - 0.56) / 0.2
        h = Math.sin(k * Math.PI) * 0.16
      } else {
        if (!b3) {
          b3 = true
          onBounceRef.current?.(0.24)
        }
        h = 0
      }

      // 旋轉：前半高速翻滾，0.76 後進入沿稜微搖晃並平滑鎖定目標面
      const rem = 1 - easeOut
      const spinQ = qFromAxis(spinAxis, rem * totalSpin)
      const settleTail = u > 0.76 ? Math.sin(((u - 0.76) / 0.24) * Math.PI * 2.5) * Math.pow(1 - (u - 0.76) / 0.24, 1.8) * 0.16 : 0
      const wobbleQ = qFromAxis([0.35, -0.25, 1], Math.sin(u * Math.PI * 5.5) * rem * 0.52 + settleTail)
      const q = u >= 0.996 ? endQ : qSlerp(qMul(wobbleQ, qMul(spinQ, endQ)), endQ, Math.max(0, (u - 0.72) / 0.28))
      qRef.current = q
      drawDie(ctx, c.width, q, texRef.current)
      onMotionRef.current?.({ x, y: yBase - h * 11, h })

      if (u < 1) raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [mode, target, rollKey, durationMs, reduce])

  return <canvas ref={canvasRef} width={220} height={220} className={`h-full w-full ${className}`} aria-hidden />
}
