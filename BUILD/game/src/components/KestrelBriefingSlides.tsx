// 共用元件：紅隼 KESTREL 簡報母片（S0–S7）。
// CH4 七層圖書室銀幕（S0–S6，依銀幕實際 px 與寫 R 窄欄自適應排字）與 CH5 2304 室「投影機裡的檔案」（S1–S7）共用同一套視覺與真實統計數據。
// 美術素材唯讀重用既有 CH2 紅隼簡報 PNG（A100–A104），維持冷暗復古歐洲諜戰片質感。
import { motion } from 'framer-motion'
import { createContext, useContext, useLayoutEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { audio } from '../audio/AudioManager'
import { hasMedia } from './Media'
import { SLIDE_PAD, SLIDE_REF_W, TIGHT_W, typePx } from '../chapters/ch4/libraryView'
import type { TypeKey } from '../chapters/ch4/libraryView'

export type KestrelSlideId = 'S0' | 'S1' | 'S2' | 'S3' | 'S4' | 'S5' | 'S6' | 'S7'

export interface KestrelSlideData {
  kestrel: {
    auc: number
    cm05: { TP: number; FN: number; FP: number; TN: number; sens: number }
    cm08: { TP: number; FN: number; FP: number; TN: number; sens: number }
    calibration: { bin: number; lo: number; hi: number; n: number; pos: number; mean_score: number | null; obs_rate: number | null }[]
    brier: number
    cases: Record<string, number | string>[]
    roc_key: { thr: number; fpr: number; tpr: number }[]
    cv_auc_fixed: number
  }
  kestrel_roc: [number, number, number][]
}

export interface KestrelSlideProps {
  id: KestrelSlideId
  data: KestrelSlideData
  /** CH4 銀幕模式（含投影布幕透光與暗角）或 CH5 投影機原始檔模式 */
  surface: 'projector' | 'file'
  /** S6 註腳是否已放大變清楚（CH5 原始檔一律清楚） */
  footnote?: boolean
  /** 外部已量好的容器寬高（CH4 LibraryCam 直接傳入；省略時自動 ResizeObserver） */
  size?: { w: number; h: number }
  /** CH4 寫 R 窄欄模式：最小字級鎖 ≥12px，低於 TIGHT_W 啟用精簡緊排 */
  narrow?: boolean
  /** CH5 S7 頁腳互動狀態 */
  s7?: {
    demoLine: string
    canClick: boolean
    pinned: boolean
    onFound: () => void
  }
}

const BASE = ((import.meta as unknown as { env?: { BASE_URL?: string } }).env?.BASE_URL || './').replace(/\/?$/, '/')

const KESTREL_ART = {
  p1: 'assets/ch2desk/ch2_kestrel_p1_arrivals_A100.webp',
  p2: 'assets/ch2desk/ch2_kestrel_p2_feed_A101.webp',
  p3: 'assets/ch2desk/ch2_kestrel_p3_seven_A102.webp',
  p4: 'assets/ch2desk/ch2_kestrel_p4_harbour_A103.webp',
  seal: 'assets/ch2desk/ch2_kestrel_seal_A104.webp',
} as const

// 統一品牌色票（延續 CH2 紅隼簡報手冊：深海軍藍 × 暖舊紙 × 暗酒紅 × 啞光黃銅 × 低飽和松綠）
const S_NAVY = '#1B2833'
const S_INK = '#241E18'
const S_MUTED = '#5A5146'
const S_RED = '#732B26'
const S_GREEN = '#2F5C45'
const S_BRASS = '#C8A679'
const S_LINE = 'rgba(27,40,51,0.22)'
const S_CARD_BG = 'rgba(255,252,244,0.50)'

const SLIDE_NUM: Record<Exclude<KestrelSlideId, 'S0'>, string> = {
  S1: '01',
  S2: '02',
  S3: '03',
  S4: '04',
  S5: '05',
  S6: '06',
  S7: '07',
}

interface TyCtxValue {
  w: number
  h: number
  narrow: boolean
  surface: 'projector' | 'file'
}

const TyCtx = createContext<TyCtxValue>({ w: SLIDE_REF_W, h: 464, narrow: false, surface: 'projector' })

function useSlideTy() {
  const c = useContext(TyCtx)
  // 同時受限於設計寬 850 與設計高 464，確保 16:9（CH5）與 1.85:1（CH4 LIB_LIGHT）兩邊都不垂直溢出
  const u = Math.max(0.25, Math.min(c.w / SLIDE_REF_W, c.h / 464))
  const dense = c.narrow && c.w < TIGHT_W
  // CH4 銀幕用實際寬度套用 libraryView 的 typePx（保證與 CH4 檢查口徑完全一致）
  const px = (k: TypeKey) => typePx(k, c.w, c.narrow)
  // 一般自訂字級（以設計寬 850 下的 px 為準；窄欄保底 ≥12px）
  const fs = (design: number, minNarrow = 12) => (c.narrow ? Math.max(minNarrow, design * u) : design * u)
  const sp = (design: number, min: number) => (dense ? min : c.narrow ? Math.max(min, design * u) : design * u)
  return { ...c, u, dense, px, fs, sp }
}

function SlideImg({ path, className = '', style, alt = '' }: { path: string; className?: string; style?: React.CSSProperties; alt?: string }) {
  if (!hasMedia(path)) return null
  return <img src={`${BASE}${path}`} alt={alt} className={className} style={style} draggable={false} />
}

/** 淡淡紙質投影紋理層（鋪在背景上，不另建隔離堆疊層） */
function paperBackdropStyle(surface: 'projector' | 'file'): React.CSSProperties {
  return surface === 'projector'
    ? {
        background: 'radial-gradient(88% 85% at 50% 48%, rgba(240,231,214,0.88) 0%, rgba(224,213,191,0.84) 74%, rgba(198,183,156,0.80) 100%)',
        boxShadow: 'inset 0 0 28px rgba(18,14,10,0.32)',
      }
    : {
        background: 'radial-gradient(88% 85% at 50% 48%, #EDE4D2 0%, #DDD2BC 78%, #CBC0A8 100%)',
        boxShadow: 'inset 0 0 24px rgba(24,19,14,0.16)',
      }
}

/** 16:9 統一高端簡報母片（頂部品牌識別帶 + 主內容 + 底部對齊 CH4 footLine 的頁腳帶） */
function SlideFrame({
  code,
  title,
  children,
  foot,
  customFoot,
}: {
  code: Exclude<KestrelSlideId, 'S0'>
  title: string
  children: ReactNode
  foot?: ReactNode
  customFoot?: ReactNode
}) {
  const { px, sp, u, dense, surface } = useSlideTy()
  return (
    <div className="absolute inset-0 overflow-hidden select-none" style={paperBackdropStyle(surface)} data-slide={code}>
      <div
        className="pointer-events-none absolute inset-0 opacity-[0.055]"
        style={{
          backgroundImage:
            "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='160' height='160'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.85' numOctaves='2' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E\")",
        }}
        aria-hidden
      />
      <div
        className="relative flex h-full w-full flex-col font-serif-tc"
        style={{
          padding: `${sp(SLIDE_PAD.y, SLIDE_PAD.denseY)}px ${sp(SLIDE_PAD.x, SLIDE_PAD.denseX)}px`,
          color: S_INK,
        }}
      >
        {/* 頂部識別帶：序號 + 標題 + 暗酒紅重點短線 + 品牌代號與迷你封章 */}
        <div
          className="relative flex shrink-0 items-center justify-between"
          style={{
            paddingBottom: sp(8, 3),
            borderBottom: `${dense ? 1 : Math.max(1, 1.5 * u)}px solid rgba(27,40,51,0.28)`,
          }}
        >
          <span
            className="pointer-events-none absolute bottom-0 left-0"
            style={{
              width: sp(92, 34),
              height: dense ? 2 : Math.max(2, 2.5 * u),
              background: S_RED,
              transform: 'translateY(1px)',
            }}
            aria-hidden
          />
          <div className="flex items-baseline" style={{ gap: sp(10, 4) }}>
            {!dense && (
              <span className="font-mono font-bold" style={{ fontSize: px('code') * 1.15, color: S_RED, letterSpacing: '0.08em' }}>
                {SLIDE_NUM[code]}
              </span>
            )}
            <span className="font-serif-tc font-bold" style={{ fontSize: px('title'), letterSpacing: dense ? '0.12em' : '0.2em', lineHeight: 1.15, color: S_NAVY }}>
              {title}
            </span>
          </div>
          <div className="flex items-center" style={{ gap: sp(8, 3) }}>
            <span className="whitespace-nowrap font-mono font-semibold" style={{ fontSize: px('code'), color: S_RED, letterSpacing: '0.12em' }}>
              紅隼 KESTREL ・ {code}
            </span>
            {!dense && (
              <SlideImg
                path={KESTREL_ART.seal}
                className="shrink-0 rounded-full mix-blend-multiply opacity-85"
                style={{ width: Math.max(14, 24 * u), height: Math.max(14, 24 * u) }}
              />
            )}
          </div>
        </div>

        {/* 主內容區 */}
        <div className="relative flex min-h-0 flex-1 flex-col" style={{ padding: `${sp(11, 4)}px 0 ${sp(8, 3)}px` }}>
          {children}
        </div>

        {/* 底部頁腳帶（嚴格保持最下緣位置，確保 CH4 放大註腳準確落在文字上） */}
        {customFoot ? (
          <div className="shrink-0" style={{ paddingTop: sp(4, 2), borderTop: `1px solid rgba(27,40,51,0.2)` }}>
            {customFoot}
          </div>
        ) : (
          foot && (
            <div
              className="flex shrink-0 items-baseline justify-between"
              style={{
                paddingTop: sp(5, 2),
                borderTop: `1px solid rgba(27,40,51,0.2)`,
                fontSize: px('foot'),
                lineHeight: 1.35,
                color: S_MUTED,
                gap: sp(12, 4),
              }}
              data-testid="slide-foot"
            >
              <div className="min-w-0">{foot}</div>
              {!dense && (
                <span className="shrink-0 whitespace-nowrap font-serif-tc" style={{ fontSize: Math.max(10, 11.5 * u), letterSpacing: '0.18em', color: 'rgba(90,81,70,0.68)' }}>
                  僅供受邀買家閱覽
                </span>
              )}
            </div>
          )
        )}
      </div>
    </div>
  )
}

/** CH2 風格圓環量表（S1 效能預覽） */
function RingDial({ share, color, size, label }: { share: number; color: string; size: number; label: string }) {
  const { fs } = useSlideTy()
  const r = 42
  const c = 2 * Math.PI * r
  return (
    <div className="relative grid shrink-0 place-items-center" style={{ width: size, height: size }}>
      <svg viewBox="0 0 100 100" className="h-full w-full" aria-hidden>
        <circle cx="50" cy="50" r={r} fill="none" stroke="rgba(27,40,51,0.14)" strokeWidth="7.5" />
        <circle
          cx="50"
          cy="50"
          r={r}
          fill="none"
          stroke={color}
          strokeWidth="7.5"
          strokeDasharray={`${(c * Math.max(share, 0.015)).toFixed(2)} ${c.toFixed(2)}`}
          strokeLinecap="round"
          transform="rotate(-90 50 50)"
        />
      </svg>
      <span className="absolute whitespace-nowrap font-mono font-bold leading-none" style={{ fontSize: Math.min(fs(31, 14), size * 0.235), color, letterSpacing: '-0.02em' }}>
        {label}
      </span>
    </div>
  )
}

/* ================================================================= S0 封面（CH4 專用） */
function SlideS0() {
  const { px, fs, sp, dense } = useSlideTy()
  return (
    <div className="absolute inset-0 overflow-hidden select-none bg-[#121B23]" style={{ color: '#EFE7D6' }} data-slide="S0">
      <SlideImg
        path={KESTREL_ART.p1}
        className="absolute inset-0 h-full w-full object-cover"
        style={{ objectPosition: '62% center', filter: 'saturate(0.76) brightness(0.68) contrast(1.06)' }}
      />
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'linear-gradient(96deg, rgba(13,21,29,0.94) 0%, rgba(15,24,33,0.82) 46%, rgba(15,24,33,0.22) 100%), linear-gradient(180deg, rgba(9,14,19,0.34) 0%, transparent 28%, rgba(9,14,19,0.68) 100%)',
          boxShadow: 'inset 0 0 28px rgba(8,12,16,0.45)',
        }}
        aria-hidden
      />
      <div className="relative z-10 flex h-full w-full flex-col justify-between" style={{ padding: `${sp(28, 10)}px ${sp(48, 14)}px` }}>
        <div className="flex items-center font-mono" style={{ gap: sp(10, 5), fontSize: fs(12.5, 12), letterSpacing: '0.24em', color: S_BRASS }}>
          <span className="inline-block shrink-0" style={{ width: sp(28, 14), height: 1.5, background: '#9E433C' }} aria-hidden />
          <span className="truncate">MERIDIAN DECK 7 ・ PRIVATE TECHNICAL BRIEFING</span>
        </div>

        <div style={{ maxWidth: dense ? '100%' : '56%' }}>
          <div className="font-serif-tc font-bold leading-none" style={{ fontSize: px('big') * 1.15, letterSpacing: '0.32em', color: '#F3EBDC' }}>
            紅隼
          </div>
          <div className="font-mono font-semibold" style={{ marginTop: sp(8, 3), fontSize: px('sub') * 1.35, letterSpacing: '0.5em', color: '#C96C64' }}>
            KESTREL
          </div>
          <div
            className="font-serif-tc"
            style={{
              marginTop: sp(16, 6),
              paddingLeft: sp(12, 6),
              borderLeft: `2px solid rgba(194,162,116,0.72)`,
              fontSize: fs(16, 12),
              lineHeight: 1.6,
              letterSpacing: '0.08em',
              color: '#D6CEBE',
            }}
          >
            旅客行為辨識 AI
            {!dense && (
              <>
                <br />
                七個行為特徵，一個明確判斷——只看差旅紀錄，就能辨識異常輪廓。
              </>
            )}
          </div>
        </div>

        <div
          className="flex items-end justify-between font-serif-tc"
          style={{
            borderTop: '1px solid rgba(194,162,116,0.28)',
            paddingTop: sp(10, 4),
            fontSize: fs(12.5, 12),
            letterSpacing: '0.18em',
            color: '#A4B0B8',
          }}
        >
          <span>主講：薩賓娜・海爾（首席分析師）</span>
          {!dense && <span>僅供受邀買家閱覽</span>}
        </div>
      </div>
    </div>
  )
}

/* ================================================================= S1 效能預覽 */
function SlideS1() {
  const { px, fs, sp, u, dense } = useSlideTy()
  const metrics = [
    ['敏感度', '0.93'] as const,
    ['誤報率', '≤ 0.2%'] as const,
    ['AUC', '0.973'] as const,
  ]
  const meta = [
    { share: 0.93, color: S_RED, featured: true, sub: '情報人員辨識率（門檻 0.50）' },
    { share: 0.002, color: S_RED, featured: true, sub: '商務旅客零誤報宣稱' },
    { share: 0.973, color: S_NAVY, featured: false, sub: '整體排序區分能力' },
  ]
  const dialSize = Math.round(Math.min(138 * u, 138))
  return (
    <SlideFrame code="S1" title="效能預覽" foot={<span>作業門檻 0.80（敏感度 0.903） ・ 誤報 0 / 300</span>}>
      <div className="flex h-full min-h-0 flex-col justify-between" style={{ gap: sp(12, 5) }}>
        <div className="grid min-h-0 flex-1 grid-cols-3 items-stretch" style={{ gap: sp(18, 6) }}>
          {metrics.map(([a, b], i) => {
            const m = meta[i]
            return (
              <div
                key={a}
                className="flex flex-col items-center justify-center text-center"
                style={{
                  gap: sp(8, 3),
                  padding: `${sp(10, 4)}px ${sp(10, 4)}px`,
                  background: m.featured ? 'rgba(115,43,38,0.06)' : S_CARD_BG,
                  border: `1px solid ${S_LINE}`,
                  borderTop: `${dense ? 2.5 : Math.max(2.5, 3 * u)}px solid ${m.featured ? S_RED : S_NAVY}`,
                }}
              >
                <div className="font-serif-tc font-bold" style={{ fontSize: px('label'), letterSpacing: dense ? '0.14em' : '0.26em', color: S_MUTED }}>
                  {a}
                </div>
                {dense ? (
                  <div className="whitespace-nowrap font-mono font-bold leading-none" style={{ fontSize: px('big'), color: m.color }}>
                    {b}
                  </div>
                ) : (
                  <RingDial share={m.share} color={m.color} size={dialSize} label={b} />
                )}
                {!dense && (
                  <div className="font-serif-tc" style={{ fontSize: fs(12, 12), color: S_MUTED, letterSpacing: '0.04em' }}>
                    {m.sub}
                  </div>
                )}
              </div>
            )
          })}
        </div>

        <div
          className="flex shrink-0 items-center justify-between"
          style={{
            padding: `${sp(8, 4)}px ${sp(16, 7)}px`,
            background: S_NAVY,
            color: '#EFE7D6',
          }}
        >
          <span className="font-mono" style={{ fontSize: px('sub'), letterSpacing: '0.06em' }}>
            驗證樣本 300 正例 / 300 商務旅客
          </span>
          {!dense && (
            <span className="shrink-0 font-serif-tc" style={{ fontSize: fs(12.5, 12), letterSpacing: '0.18em', color: '#D6B888' }}>
              經嚴格驗證 ・ 港區實測成績
            </span>
          )}
        </div>
      </div>
    </SlideFrame>
  )
}

/* ================================================================= 共用座標圖（S2 / S4） */
function Plot({
  xLabel,
  yLabel,
  children,
}: {
  xLabel: string
  yLabel: string
  children: (g: { X: (v: number) => number; Y: (v: number) => number; pw: number; ph: number; x0: number; y0: number; u: number; f: number }) => ReactNode
}) {
  const { px, sp, u, dense } = useSlideTy()
  const ref = useRef<HTMLDivElement>(null)
  const [box, setBox] = useState({ w: 0, h: 0 })
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const upd = () => setBox({ w: el.clientWidth, h: el.clientHeight })
    upd()
    const ro = new ResizeObserver(upd)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  const f = px('axis')
  const tickF = Math.max(dense ? 10 : 8.5, f * 0.8)
  const padL = f * 3.4
  const padR = sp(14, 6)
  const padT = sp(14, 6)
  const padB = f * 2.65
  const pw = Math.max(0, box.w - padL - padR)
  const ph = Math.max(0, box.h - padT - padB)
  const x0 = padL
  const y0 = padT
  const X = (v: number) => x0 + v * pw
  const Y = (v: number) => y0 + (1 - v) * ph
  const sw = dense ? 1 : Math.max(1, 1.2 * u)

  return (
    <div
      ref={ref}
      className="relative h-full w-full"
      style={{
        background: S_CARD_BG,
        border: `1px solid ${S_LINE}`,
      }}
    >
      {box.w > 0 && pw > 20 && ph > 20 && (
        <svg width={box.w} height={box.h} className="absolute inset-0 overflow-visible">
          <rect x={x0} y={y0} width={pw} height={ph} fill="rgba(255,255,255,0.34)" stroke="rgba(27,40,51,0.32)" strokeWidth={sw} />
          {[0.25, 0.5, 0.75].map((v) => (
            <g key={v}>
              <line x1={x0} y1={Y(v)} x2={x0 + pw} y2={Y(v)} stroke="rgba(27,40,51,0.10)" strokeWidth={1} strokeDasharray="3 3" />
              <line x1={X(v)} y1={y0} x2={X(v)} y2={y0 + ph} stroke="rgba(27,40,51,0.10)" strokeWidth={1} strokeDasharray="3 3" />
            </g>
          ))}
          <line x1={X(0)} y1={Y(0)} x2={X(1)} y2={Y(1)} stroke="#847A6C" strokeWidth={sw} strokeDasharray={`${sp(5, 3)} ${sp(4, 3)}`} />
          {children({ X, Y, pw, ph, x0, y0, u: dense ? 0.65 : u, f })}

          {/* 刻度數字 */}
          {[0, 0.5, 1].map((v) => (
            <g key={`t-${v}`} className="font-mono" fill={S_MUTED} fontSize={tickF}>
              <text x={x0 - sp(6, 4)} y={Y(v) + tickF * 0.35} textAnchor="end">
                {v.toFixed(1)}
              </text>
              <text x={X(v)} y={y0 + ph + tickF * 1.18} textAnchor={v === 1 ? 'end' : v === 0 ? 'start' : 'middle'}>
                {v.toFixed(1)}
              </text>
            </g>
          ))}

          {/* 軸名 */}
          <text x={x0 + pw / 2} y={y0 + ph + f * 2.35} textAnchor="middle" fontSize={f} fill={S_INK} className="font-serif-tc">
            {xLabel}
          </text>
          <text
            x={Math.max(f * 0.85, x0 - f * 2.45)}
            y={y0 + ph / 2}
            textAnchor="middle"
            fontSize={f}
            fill={S_INK}
            className="font-serif-tc"
            transform={`rotate(-90 ${Math.max(f * 0.85, x0 - f * 2.45)} ${y0 + ph / 2})`}
          >
            {yLabel}
          </text>
        </svg>
      )}
    </div>
  )
}

/* ================================================================= S2 ROC 曲線 */
function SlideS2({ t }: { t: KestrelSlideData }) {
  const { fs, sp, u, dense } = useSlideTy()
  const [hi, setHi] = useState<number | null>(null)
  const pts = t.kestrel_roc
  const keys = t.kestrel.roc_key.slice(0, 7)
  // 右欄讀數預設顯示門檻 0.613（index 1：FPR=0.000, TPR=0.930），游標移到任何點即同步更新
  const cur = keys[hi ?? Math.min(1, keys.length - 1)]

  return (
    <SlideFrame
      code="S2"
      title="ROC 曲線"
      foot={hi !== null ? `門檻 ${keys[hi].thr.toFixed(3)} ・ 誤報率 ${keys[hi].fpr.toFixed(3)} ・ 抓到 ${keys[hi].tpr.toFixed(3)}` : 'AUC 0.973 ・ 游標移到點上看讀數'}
    >
      <div
        className="grid h-full min-h-0 items-stretch"
        style={{
          gridTemplateColumns: dense ? '1fr' : '1.65fr 1fr',
          gap: sp(18, 6),
        }}
      >
        <div className="relative min-h-0">
          <Plot xLabel="誤報率" yLabel="抓到比例">
            {({ X, Y, u: pu, f }) => {
              const pathD = pts.map(([fpr, tpr], i) => `${i ? 'L' : 'M'}${X(fpr).toFixed(1)} ${Y(tpr).toFixed(1)}`).join(' ')
              const areaD = `${pathD} L${X(1).toFixed(1)} ${Y(0).toFixed(1)} L${X(0).toFixed(1)} ${Y(0).toFixed(1)} Z`
              return (
                <>
                  <path d={areaD} fill="rgba(115,43,38,0.12)" />
                  <path d={pathD} fill="none" stroke={S_RED} strokeWidth={2.5 * pu + 0.6} strokeLinejoin="round" />
                  {!dense && (
                    <>
                      <text x={X(0.54)} y={Y(0.43)} fontSize={Math.max(9.5, f * 0.85)} fill="#7A7062" className="font-serif-tc">
                        隨機猜測基準線
                      </text>
                      <text x={X(0.28)} y={Y(0.68)} fontSize={Math.max(11, f * 1.05)} fontWeight={700} fill={S_RED} className="font-mono">
                        AUC = {t.kestrel.auc.toFixed(3)}
                      </text>
                    </>
                  )}
                  {keys.map((k, i) => {
                    const active = hi === i
                    return (
                      <circle
                        key={i}
                        cx={X(k.fpr)}
                        cy={Y(k.tpr)}
                        r={(active ? 7.5 : 5.2) * pu + 1}
                        fill={active ? S_RED : '#F2EAD9'}
                        stroke={S_RED}
                        strokeWidth={1.8 * pu + 0.4}
                        onMouseEnter={() => setHi(i)}
                        onMouseLeave={() => setHi(null)}
                        style={{ cursor: 'pointer' }}
                      />
                    )
                  })}
                </>
              )
            }}
          </Plot>
        </div>

        {!dense && (
          <div className="flex min-h-0 flex-col justify-between" style={{ gap: sp(10, 4) }}>
            <div style={{ background: S_NAVY, color: '#F0E7D6', padding: `${sp(12, 5)}px ${sp(14, 6)}px`, borderLeft: `${Math.max(3, 4 * u)}px solid ${S_RED}` }}>
              <div className="font-serif-tc" style={{ fontSize: fs(12.5, 12), letterSpacing: '0.22em', color: S_BRASS }}>
                ROC 曲線下面積
              </div>
              <div className="font-mono font-bold leading-none" style={{ marginTop: sp(5, 2), fontSize: fs(38, 20), color: '#F5EDE0' }}>
                {t.kestrel.auc.toFixed(3)}
              </div>
              <div className="font-serif-tc" style={{ marginTop: sp(6, 2), fontSize: fs(12, 12), lineHeight: 1.45, color: '#C4CDD2' }}>
                高門檻區間維持零誤報，曲線緊貼左上理想邊界。
              </div>
            </div>

            {cur && (
              <div style={{ background: 'rgba(255,252,244,0.58)', border: `1px solid ${S_LINE}`, padding: `${sp(9, 4)}px ${sp(12, 5)}px` }}>
                <div className="font-serif-tc font-bold" style={{ fontSize: fs(11.5, 12), letterSpacing: '0.16em', color: S_RED, marginBottom: sp(4, 2) }}>
                  節點讀數（游標互動）
                </div>
                {[
                  ['作業門檻', cur.thr.toFixed(3), S_NAVY],
                  ['抓到比例', cur.tpr.toFixed(3), S_NAVY],
                  ['誤報率', cur.fpr.toFixed(3), cur.fpr === 0 ? S_RED : S_NAVY],
                ].map(([label, val, col], idx) => (
                  <div
                    key={label}
                    className="flex justify-between font-serif-tc"
                    style={{
                      fontSize: fs(12.5, 12),
                      padding: `${sp(2.5, 1)}px 0`,
                      borderBottom: idx < 2 ? '1px solid rgba(27,40,51,0.10)' : 'none',
                    }}
                  >
                    <span style={{ color: S_MUTED }}>{label}</span>
                    <b className="font-mono" style={{ color: col }}>
                      {val}
                    </b>
                  </div>
                ))}
              </div>
            )}

            <div className="relative min-h-0 flex-1 overflow-hidden bg-[#141E27]" style={{ border: `1px solid rgba(27,40,51,0.25)`, minHeight: Math.round(52 * u) }}>
              <SlideImg path={KESTREL_ART.p2} className="h-full w-full object-cover" style={{ filter: 'saturate(0.76) brightness(0.86)' }} />
              <span
                className="absolute font-serif-tc"
                style={{
                  left: sp(8, 4),
                  bottom: sp(6, 3),
                  background: 'rgba(14,21,28,0.84)',
                  color: '#E4DFD4',
                  padding: `${sp(2, 1)}px ${sp(7, 3)}px`,
                  fontSize: fs(11, 12),
                  letterSpacing: '0.12em',
                }}
              >
                三股差旅資料流即時評分
              </span>
            </div>
          </div>
        )}
      </div>
    </SlideFrame>
  )
}

/* ================================================================= S3 混淆矩陣 */
function SlideS3({ t }: { t: KestrelSlideData }) {
  const k = t.kestrel
  const { px, fs, sp, u, dense } = useSlideTy()
  const cell = { borderWidth: dense ? 1 : Math.max(1, sp(1.2, 1)), borderStyle: 'solid', borderColor: S_LINE } as const
  const head = { ...cell, background: 'rgba(27,40,51,0.09)', color: S_NAVY, fontSize: px('label') * (dense ? 1 : 0.92), padding: `${sp(7, 2)}px ${sp(8, 3)}px`, lineHeight: 1.25 }
  const num = { ...cell, fontSize: px('cell'), padding: `${sp(10, 3)}px 0`, lineHeight: 1.1 }
  // 窄鏡頭欄寬不夠時表頭拆兩行；一般版面接成一行
  const two = (a: string, b: string) =>
    dense ? (
      <>
        {a}
        <br />
        {b}
      </>
    ) : (
      a + b
    )

  return (
    <SlideFrame code="S3" title="混淆矩陣" foot="兩個門檻，誤報都是 0">
      <div className="grid h-full min-h-0 grid-cols-2 items-center" style={{ columnGap: sp(24, 8) }}>
        {[
          ['門檻 0.5', k.cm05],
          ['門檻 0.8', k.cm08],
        ].map(([lbl, cm]) => {
          const c = cm as typeof k.cm05
          const sensPct = ((c.TP / 300) * 100).toFixed(1)
          return (
            <div
              key={lbl as string}
              className="flex flex-col"
              style={{
                background: S_CARD_BG,
                border: `1px solid ${S_LINE}`,
                padding: `${sp(14, 5)}px ${sp(16, 5)}px`,
                gap: sp(10, 4),
              }}
            >
              <div className="flex items-baseline justify-between" style={{ borderBottom: `1.5px solid rgba(27,40,51,0.2)`, paddingBottom: sp(6, 2) }}>
                <span className="font-serif-tc font-bold" style={{ fontSize: fs(19, 13), letterSpacing: '0.16em', color: S_NAVY }}>
                  {lbl as string}
                </span>
                {!dense && (
                  <span className="font-mono font-bold" style={{ fontSize: fs(13, 12), color: S_RED }}>
                    誤報 {c.FP} / 300
                  </span>
                )}
              </div>

              {!dense && (
                <div className="flex items-center font-serif-tc" style={{ gap: sp(8, 4), fontSize: fs(12, 12), color: S_MUTED }}>
                  <span className="shrink-0">情報員命中</span>
                  <div className="h-[6px] flex-1 overflow-hidden bg-[#1B2833]/15">
                    <div className="h-full" style={{ width: `${sensPct}%`, background: S_NAVY }} />
                  </div>
                  <b className="shrink-0 font-mono" style={{ color: S_NAVY }}>
                    {c.TP}/300 ({sensPct}%)
                  </b>
                </div>
              )}

              <table className="w-full border-collapse text-center font-mono">
                <tbody>
                  <tr>
                    <td style={{ ...cell, borderColor: `transparent ${S_LINE} ${S_LINE} transparent` }} />
                    <td className="font-serif-tc font-bold" style={head}>
                      {two('判為', '情報員')}
                    </td>
                    <td className="font-serif-tc font-bold" style={head}>
                      {two('判為', '一般旅客')}
                    </td>
                  </tr>
                  <tr>
                    <td className="whitespace-nowrap font-serif-tc font-bold" style={head}>
                      情報員
                    </td>
                    <td className="font-bold" style={{ ...num, background: 'rgba(47,92,69,0.11)', color: '#1E3B2C' }}>
                      {c.TP}
                    </td>
                    <td style={{ ...num, color: S_MUTED }}>{c.FN}</td>
                  </tr>
                  <tr>
                    <td className="whitespace-nowrap font-serif-tc font-bold" style={head}>
                      一般旅客
                    </td>
                    <td
                      className="font-bold"
                      style={{
                        ...num,
                        background: 'rgba(115,43,38,0.12)',
                        color: S_RED,
                        boxShadow: `inset 0 0 0 ${Math.max(1.5, 2 * u)}px rgba(115,43,38,0.55)`,
                      }}
                    >
                      {c.FP}
                    </td>
                    <td className="font-bold" style={{ ...num, background: 'rgba(47,92,69,0.11)', color: '#1E3B2C' }}>
                      {c.TN}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          )
        })}
      </div>
    </SlideFrame>
  )
}

/* ================================================================= S4 校準圖 */
function SlideS4({ t }: { t: KestrelSlideData }) {
  const { fs, sp, u, dense } = useSlideTy()
  const bins = t.kestrel.calibration
  const maxN = Math.max(1, ...bins.map((b) => b.n))

  return (
    <SlideFrame code="S4" title="校準圖" foot={`十個等寬區間 ・ Brier ${t.kestrel.brier.toFixed(3)} ・ 分數就是機率`}>
      <div
        className="grid h-full min-h-0 items-stretch"
        style={{
          gridTemplateColumns: dense ? '1fr' : '1.65fr 1fr',
          gap: sp(18, 6),
        }}
      >
        <div className="relative min-h-0">
          <Plot xLabel="紅隼分數" yLabel="實際情報員比例">
            {({ X, Y, pw, ph, f }) => (
              <>
                {bins.map((b) => (
                  <rect key={b.bin} x={X(b.lo)} y={Y(1)} width={pw * 0.1} height={ph} fill={b.n ? 'transparent' : S_NAVY} opacity={b.n ? 0 : 0.065} />
                ))}
                {!dense && (
                  <text x={X(0.4)} y={Y(0.5)} textAnchor="middle" fontSize={Math.max(9.5, f * 0.85)} fill="#6F665A" className="font-serif-tc">
                    0.2 – 0.6 無樣本落入
                  </text>
                )}
                {bins
                  .filter((b) => b.n > 0 && b.mean_score !== null && b.obs_rate !== null)
                  .map((b) => (
                    <circle
                      key={b.bin}
                      cx={X(b.mean_score!)}
                      cy={Y(b.obs_rate!)}
                      r={((3.2 + Math.sqrt(b.n) / 3.1) * ph) / 200}
                      fill={S_GREEN}
                      fillOpacity="0.82"
                      stroke="#1B3A2B"
                      strokeWidth={Math.max(1, 1.2 * u)}
                    />
                  ))}
              </>
            )}
          </Plot>
        </div>

        {!dense && (
          <div className="flex min-h-0 flex-col justify-between" style={{ gap: sp(10, 4) }}>
            <div style={{ background: S_NAVY, color: '#F0E7D6', padding: `${sp(11, 5)}px ${sp(14, 6)}px`, borderLeft: `${Math.max(3, 4 * u)}px solid ${S_RED}` }}>
              <div className="font-mono" style={{ fontSize: fs(12, 12), letterSpacing: '0.22em', color: S_BRASS }}>
                BRIER SCORE
              </div>
              <div className="font-mono font-bold leading-none" style={{ marginTop: sp(5, 2), fontSize: fs(38, 20), color: '#F5EDE0' }}>
                {t.kestrel.brier.toFixed(3)}
              </div>
              <div className="font-serif-tc" style={{ marginTop: sp(6, 2), fontSize: fs(12, 12), lineHeight: 1.45, color: '#C4CDD2' }}>
                分數貼近實際機率；紅隼很少猶豫，給出明確答案。
              </div>
            </div>

            <div className="flex flex-col" style={{ background: 'rgba(255,252,244,0.58)', border: `1px solid ${S_LINE}`, padding: `${sp(9, 4)}px ${sp(12, 5)}px`, gap: sp(5, 2) }}>
              <div className="font-serif-tc font-bold" style={{ fontSize: fs(11.5, 12), letterSpacing: '0.12em', color: S_NAVY }}>
                600 人分數分布（兩端集中）
              </div>
              <div
                className="grid grid-cols-10 items-end"
                style={{ height: Math.round(54 * u), gap: Math.max(2, 3.5 * u), borderBottom: '1px solid rgba(27,40,51,0.25)', paddingBottom: 2 }}
              >
                {bins.map((b) => {
                  const pct = b.n ? Math.max(10, Math.round((b.n / maxN) * 100)) : 0
                  return (
                    <span
                      key={b.bin}
                      style={{
                        height: b.n ? `${pct}%` : '3px',
                        background: !b.n ? 'rgba(27,40,51,0.12)' : b.lo >= 0.8 ? S_RED : S_NAVY,
                      }}
                      title={`${b.lo.toFixed(1)}–${b.hi.toFixed(1)}：n=${b.n}`}
                    />
                  )
                })}
              </div>
              <div className="flex justify-between font-mono" style={{ fontSize: fs(10.5, 11), color: S_MUTED }}>
                <span>0.0 ({bins[0]?.n ?? 312}人)</span>
                <span>0.5 (0人)</span>
                <span>1.0 ({bins[9]?.n ?? 251}人)</span>
              </div>
            </div>

            <div className="relative min-h-0 flex-1 overflow-hidden bg-[#141E27]" style={{ border: `1px solid rgba(27,40,51,0.25)`, minHeight: Math.round(50 * u) }}>
              <SlideImg path={KESTREL_ART.p4} className="h-full w-full object-cover" style={{ filter: 'saturate(0.76) brightness(0.86)' }} />
              <span
                className="absolute font-serif-tc"
                style={{
                  left: sp(8, 4),
                  bottom: sp(6, 3),
                  background: 'rgba(14,21,28,0.84)',
                  color: '#E4DFD4',
                  padding: `${sp(2, 1)}px ${sp(7, 3)}px`,
                  fontSize: fs(11, 12),
                  letterSpacing: '0.12em',
                }}
              >
                港區實測：非黑即白的明確決策
              </span>
            </div>
          </div>
        )}
      </div>
    </SlideFrame>
  )
}

/* ================================================================= S5 個案研究 */
function SlideS5({ t }: { t: KestrelSlideData }) {
  const k = t.kestrel
  const { px, fs, sp, u, dense } = useSlideTy()

  return (
    <SlideFrame code="S5" title="個案研究" foot="紅隼看的是行為的整體輪廓">
      <div className="flex h-full min-h-0 flex-col" style={{ gap: sp(12, 4) }}>
        {!dense && (
          <div
            className="relative flex shrink-0 items-center overflow-hidden bg-[#141D25]"
            style={{
              height: Math.round(56 * u),
              padding: `0 ${sp(18, 6)}px`,
              border: `1px solid rgba(27,40,51,0.26)`,
            }}
          >
            <SlideImg
              path={KESTREL_ART.p3}
              className="absolute inset-0 h-full w-full object-cover"
              style={{ objectPosition: 'center 32%', filter: 'saturate(0.8) brightness(0.55)' }}
            />
            <div className="relative z-10 flex w-full items-baseline justify-between" style={{ color: '#F0E7D6' }}>
              <strong className="font-serif-tc" style={{ fontSize: fs(16, 12), letterSpacing: '0.2em' }}>
                七個特徵，一個判斷
              </strong>
              <span className="font-serif-tc" style={{ fontSize: fs(12, 12), color: '#D6C3A0', letterSpacing: '0.1em' }}>
                節錄五項主要行為指標 ・ 門檻刻度 0.5 / 0.8
              </span>
            </div>
          </div>
        )}

        <div className="grid min-h-0 flex-1 grid-cols-3 items-stretch" style={{ columnGap: sp(16, 5) }}>
          {k.cases.slice(0, 3).map((c) => {
            const score = Number(c.score)
            const high = score >= 0.8
            return (
              <div
                key={String(c.card)}
                className="flex flex-col justify-between whitespace-nowrap"
                style={{
                  background: 'rgba(255,252,244,0.56)',
                  border: `1px solid ${S_LINE}`,
                  borderTop: `${dense ? 2.5 : Math.max(2.5, 3.5 * u)}px solid ${high ? S_RED : S_NAVY}`,
                  padding: `${sp(11, 4)}px ${sp(14, 5)}px`,
                  fontSize: px('body'),
                  lineHeight: dense ? 1.25 : 1.4,
                }}
                data-case={String(c.card)}
              >
                <div>
                  <div className="flex items-baseline justify-between">
                    <span className="font-mono font-bold" style={{ color: S_NAVY }}>
                      {String(c.card)}
                    </span>
                    <span className="font-mono font-bold leading-none" style={{ fontSize: dense ? px('score') : fs(25, 13), color: high ? S_RED : S_NAVY }}>
                      {Number(c.score).toFixed(3)}
                    </span>
                  </div>
                  {!dense && (
                    <div className="relative bg-[#1B2833]/15" style={{ height: Math.max(4, 5.5 * u), margin: `${sp(8, 3)}px 0 ${sp(10, 4)}px` }}>
                      <div className="h-full" style={{ width: `${(score * 100).toFixed(1)}%`, background: high ? S_RED : S_NAVY }} />
                      <span className="absolute -bottom-[2px] -top-[2px] w-[1.5px] bg-[#1B2833]/55" style={{ left: '50%' }} title="門檻 0.5" />
                      <span className="absolute -bottom-[2px] -top-[2px] w-[1.5px]" style={{ left: '80%', background: S_RED }} title="門檻 0.8" />
                    </div>
                  )}
                </div>

                <div className="flex flex-col font-serif-tc" style={{ gap: sp(3, 1) }}>
                  {dense ? (
                    <>
                      <div className="font-mono">一年趟數 {String(c.trips_12m)}</div>
                      <div className="font-mono">單程比例 {String(c.oneway_ratio)}</div>
                      <div className="font-mono">公司付款 {String(c.pay_corp)}</div>
                      <div className="font-mono">提前天數 {String(c.lead_days)}</div>
                      <div className="font-mono">退票率 {String(c.refund_rate)}</div>
                    </>
                  ) : (
                    [
                      ['一年趟數', String(c.trips_12m)],
                      ['單程比例', String(c.oneway_ratio)],
                      ['公司付款', String(c.pay_corp)],
                      ['提前天數', String(c.lead_days)],
                      ['退票率', String(c.refund_rate)],
                    ].map(([label, val], idx) => (
                      <div
                        key={label}
                        className="flex justify-between"
                        style={{
                          borderBottom: idx < 4 ? '1px dashed rgba(27,40,51,0.14)' : 'none',
                          paddingBottom: sp(2, 0),
                        }}
                      >
                        <span style={{ color: S_MUTED }}>{label}</span>
                        <b className="font-mono" style={{ color: S_INK }}>
                          {val}
                        </b>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )
          })}
        </div>
      </div>
    </SlideFrame>
  )
}

/* ================================================================= S6 外部驗證 */
function SlideS6({ t, footnote }: { t: KestrelSlideData; footnote: boolean }) {
  const k = t.kestrel
  const { px, fs, sp, u, dense } = useSlideTy()

  return (
    <SlideFrame
      code="S6"
      title="外部驗證"
      foot={
        <motion.span
          className="inline-block whitespace-nowrap font-mono"
          animate={{ filter: footnote ? 'blur(0px)' : `blur(${(px('foot') * 0.24).toFixed(2)}px)`, color: footnote ? S_RED : '#8A8074' }}
          transition={{ duration: 0.7, delay: footnote ? 0.35 : 0 }}
          style={{ fontWeight: footnote ? 700 : 400 }}
          data-testid="s6-footnote"
        >
          替代模型（梯度提升）；五折交叉驗證；n = 600
        </motion.span>
      }
    >
      <div
        className="relative grid h-full min-h-0 items-center"
        style={{
          gridTemplateColumns: dense ? '1fr' : '1.22fr 0.96fr',
          gap: sp(24, 6),
        }}
      >
        {!dense && (
          <SlideImg
            path={KESTREL_ART.seal}
            className="pointer-events-none absolute right-[2%] top-[2%] rounded-full mix-blend-multiply opacity-[0.13]"
            style={{ width: Math.round(148 * u) }}
          />
        )}

        <div
          className="flex flex-col justify-center"
          style={{
            padding: `${sp(20, 8)}px ${sp(24, 10)}px`,
            background: S_NAVY,
            color: '#F3EBDC',
            borderLeft: `${Math.max(3, 5 * u)}px solid ${S_RED}`,
            height: dense ? '92%' : '84%',
          }}
        >
          <div className="font-serif-tc" style={{ fontSize: px('label'), letterSpacing: '0.28em', color: S_BRASS }}>
            樣本外 AUC
          </div>
          <div className="font-mono font-bold leading-none" style={{ fontSize: dense ? px('hero') : fs(74, 40), marginTop: sp(8, 3), color: '#F7F0E2' }}>
            {k.cv_auc_fixed.toFixed(3)}
          </div>
          <div
            className="inline-block self-start font-serif-tc"
            style={{
              marginTop: sp(12, 4),
              padding: `${sp(4, 2)}px ${sp(12, 6)}px`,
              background: 'rgba(115,43,38,0.68)',
              border: '1px solid rgba(200,130,122,0.45)',
              fontSize: px('sub'),
              letterSpacing: '0.12em',
              color: '#F5E6DF',
            }}
          >
            比內部只低千分之五
          </div>
        </div>

        {!dense && (
          <div className="relative z-10 flex flex-col" style={{ gap: sp(14, 6) }}>
            <div style={{ background: 'rgba(255,252,244,0.58)', border: `1px solid ${S_LINE}`, padding: `${sp(14, 6)}px ${sp(16, 6)}px` }}>
              <div style={{ marginBottom: sp(12, 5) }}>
                <div className="flex justify-between font-serif-tc" style={{ fontSize: fs(14, 12), marginBottom: sp(5, 2) }}>
                  <span>內部驗證 AUC</span>
                  <b className="font-mono" style={{ fontSize: fs(16, 12), color: S_NAVY }}>
                    {k.auc.toFixed(3)}
                  </b>
                </div>
                <div className="bg-[#1B2833]/15" style={{ height: Math.max(6, 8 * u) }}>
                  <div className="h-full" style={{ width: `${(k.auc * 100).toFixed(1)}%`, background: S_NAVY }} />
                </div>
              </div>
              <div>
                <div className="flex justify-between font-serif-tc" style={{ fontSize: fs(14, 12), marginBottom: sp(5, 2) }}>
                  <span>樣本外驗證 AUC</span>
                  <b className="font-mono" style={{ fontSize: fs(16, 12), color: S_RED }}>
                    {k.cv_auc_fixed.toFixed(3)}
                  </b>
                </div>
                <div className="bg-[#1B2833]/15" style={{ height: Math.max(6, 8 * u) }}>
                  <div className="h-full" style={{ width: `${(k.cv_auc_fixed * 100).toFixed(1)}%`, background: S_RED }} />
                </div>
              </div>
            </div>

            <div style={{ background: 'rgba(255,252,244,0.58)', border: `1px solid ${S_LINE}`, padding: `${sp(12, 5)}px ${sp(16, 6)}px` }}>
              <div className="font-serif-tc font-bold" style={{ fontSize: fs(12.5, 12), letterSpacing: '0.14em', color: S_NAVY, marginBottom: sp(8, 3) }}>
                分折驗證穩定度
              </div>
              <div className="grid grid-cols-5" style={{ gap: sp(5, 2) }}>
                {['F1', 'F2', 'F3', 'F4', 'TEST'].map((lbl) => {
                  const isTest = lbl === 'TEST'
                  return (
                    <div
                      key={lbl}
                      className="text-center font-mono"
                      style={{
                        padding: `${sp(6, 2)}px 2px`,
                        fontSize: fs(11.5, 12),
                        fontWeight: isTest ? 700 : 500,
                        background: isTest ? 'rgba(115,43,38,0.14)' : 'rgba(27,40,51,0.08)',
                        border: `1px solid ${isTest ? S_RED : 'rgba(27,40,51,0.2)'}`,
                        color: isTest ? S_RED : S_NAVY,
                      }}
                    >
                      {lbl}
                    </div>
                  )
                })}
              </div>
            </div>
          </div>
        )}
      </div>
    </SlideFrame>
  )
}

/* ================================================================= S7 總結（CH5 隱藏最終頁） */
function SlideS7({ s7 }: { s7?: KestrelSlideProps['s7'] }) {
  const { fs, sp, u } = useSlideTy()
  const items = [
    ['01', '驗證表 600 列，AUC 0.973'],
    ['02', '作業門檻 0.80，誤報 0 / 300'],
    ['03', '外部驗證：五折交叉驗證'],
    ['04', '交付：主機與完整權重，船上當場驗收'],
  ] as const

  const demoFoot = s7 ? (
    <motion.button
      className="group flex w-full origin-left items-baseline justify-between gap-3 border-b border-[#732B26]/85 bg-[#732B26]/[0.09] text-left font-serif-tc text-[#4E2320] transition-colors hover:bg-[#732B26]/[0.17] hover:text-[#732B26] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#A88759] disabled:cursor-default disabled:hover:bg-[#732B26]/[0.09]"
      disabled={!s7.canClick}
      onClick={() => {
        audio.uiTick()
        s7.onFound()
      }}
      animate={s7.pinned ? { scale: 1.03, color: S_RED } : { scale: 1 }}
      transition={{ type: 'spring', stiffness: 160, damping: 16 }}
      style={{
        padding: `${sp(5, 3)}px ${sp(10, 6)}px`,
        fontSize: Math.max(12, fs(15, 12)),
      }}
      data-testid="ch5-demo-line"
    >
      <span className="font-bold">{s7.demoLine}</span>
      {s7.canClick ? (
        <span className="shrink-0 font-serif-tc" style={{ fontSize: Math.max(11.5, fs(13, 12)), letterSpacing: '0.08em', color: 'rgba(115,43,38,0.92)' }}>
          點此釘上情報牆 ▸
        </span>
      ) : (
        s7.pinned && (
          <span className="shrink-0 font-serif-tc" style={{ fontSize: Math.max(11.5, fs(13, 12)), letterSpacing: '0.08em', color: S_RED }}>
            已釘上情報牆 ✓
          </span>
        )
      )}
    </motion.button>
  ) : undefined

  return (
    <SlideFrame code="S7" title="總結" customFoot={demoFoot}>
      <div className="grid h-full min-h-0 items-center" style={{ gridTemplateColumns: '1.46fr 0.54fr', gap: sp(20, 8) }}>
        <ul className="flex flex-col" style={{ gap: sp(12, 6) }}>
          {items.map(([num, text]) => (
            <li
              key={num}
              className="flex items-baseline font-serif-tc"
              style={{
                gap: sp(12, 6),
                padding: `${sp(8, 4)}px ${sp(14, 8)}px`,
                background: S_CARD_BG,
                borderLeft: `${Math.max(3, 3.5 * u)}px solid ${S_NAVY}`,
                fontSize: Math.max(12.5, fs(17.5, 13)),
                color: S_INK,
                letterSpacing: '0.05em',
              }}
            >
              <b className="font-mono" style={{ fontSize: Math.max(11.5, fs(14, 12)), color: S_RED }}>
                {num}
              </b>
              <span>{text}</span>
            </li>
          ))}
        </ul>

        <div className="flex flex-col items-center justify-center" style={{ gap: sp(10, 4) }}>
          <SlideImg
            path={KESTREL_ART.seal}
            className="rounded-full mix-blend-multiply"
            style={{ width: Math.round(145 * u), filter: 'saturate(0.88) brightness(0.94)' }}
          />
          <div className="font-serif-tc font-bold" style={{ fontSize: Math.max(12, fs(13.5, 12)), letterSpacing: '0.32em', color: S_RED }}>
            經嚴格驗證
          </div>
        </div>
      </div>
    </SlideFrame>
  )
}

/* ================================================================= 對外統一入口 */
export function KestrelBriefingSlides({ id, data, surface, footnote = false, size, narrow = false, s7 }: KestrelSlideProps) {
  const ref = useRef<HTMLDivElement>(null)
  const [measured, setMeasured] = useState({ w: SLIDE_REF_W, h: 464 })
  useLayoutEffect(() => {
    if (size) return
    const el = ref.current
    if (!el) return
    const upd = () => {
      if (el.clientWidth > 0 && el.clientHeight > 0) setMeasured({ w: el.clientWidth, h: el.clientHeight })
    }
    upd()
    const ro = new ResizeObserver(upd)
    ro.observe(el)
    return () => ro.disconnect()
  }, [size])

  const box = size ?? measured
  return (
    <TyCtx.Provider value={{ w: box.w, h: box.h, narrow, surface }}>
      <div ref={ref} className="relative h-full w-full overflow-hidden">
        {id === 'S0' && <SlideS0 />}
        {id === 'S1' && <SlideS1 />}
        {id === 'S2' && <SlideS2 t={data} />}
        {id === 'S3' && <SlideS3 t={data} />}
        {id === 'S4' && <SlideS4 t={data} />}
        {id === 'S5' && <SlideS5 t={data} />}
        {id === 'S6' && <SlideS6 t={data} footnote={surface === 'file' ? true : footnote} />}
        {id === 'S7' && <SlideS7 s7={s7} />}
      </div>
    </TyCtx.Provider>
  )
}
