// CH4 上半場左欄：三個分頁。實景與投影片（S1–S6＋B8 原始表鏡像）／夜車時刻條（X6）／檔案與議程（DOC-15／16／17）。
import { AnimatePresence, motion } from 'framer-motion'
import { useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import { audio } from '../../audio/AudioManager'
import { Doc15, PaperDoc } from './Ch4Office'
import { sp4 } from './data'
import { Ch4Plate } from './Plates'

export type BriefTab = 'live' | 'train' | 'docs'
export type SlideId = 'S1' | 'S2' | 'S3' | 'S4' | 'S5' | 'S6' | 'B8'
export interface TrainView {
  /** 已回報的站數（3 瓦恩、4 倫德、5 中央） */
  known: 3 | 4 | 5
  trend: boolean
  wrap: number
}
export interface CaptureView {
  pct: number
  rows: number
  done: boolean
}

const INK = '#E4DFD4'
const DIM = '#8E9BA3'
const BRASS = '#C8A679'

function Tabs({ tab, onTab, live }: { tab: BriefTab; onTab: (t: BriefTab) => void; live?: boolean }) {
  const items: [BriefTab, string][] = [
    ['live', '實景與投影片'],
    ['train', '夜車時刻條'],
    ['docs', '檔案與議程'],
  ]
  return (
    <div className="flex shrink-0 gap-1 px-1 pb-1.5" data-testid="ch4-brief-tabs">
      {items.map(([id, zh]) => (
        <button
          key={id}
          className={`btn !px-2.5 !py-1 !text-[12px] ${tab === id ? 'btn-on' : ''}`}
          onClick={() => {
            audio.uiTick()
            onTab(id)
          }}
          data-tab={id}
        >
          {zh}
          {id === 'live' && live && <span className="ml-1.5 inline-block h-1.5 w-1.5 rounded-full bg-[#9B4A45]" />}
        </button>
      ))}
    </div>
  )
}

export function BriefingStage({
  tab,
  onTab,
  slide,
  footnote,
  onFootnote,
  capture,
  train,
  onTrend,
  onWrap,
  abstract,
  wide,
}: {
  tab: BriefTab
  onTab: (t: BriefTab) => void
  slide: SlideId
  footnote: boolean
  onFootnote?: () => void
  capture: CaptureView | null
  train: TrainView
  onTrend?: (v: boolean) => void
  onWrap?: (m: number) => void
  abstract: boolean
  wide: boolean
}) {
  return (
    <div className="flex min-h-0 flex-1 flex-col" data-testid="ch4-briefing-stage">
      <Tabs tab={tab} onTab={onTab} live={!!capture && !capture.done} />
      <div className="relative min-h-0 flex-1 overflow-hidden">
        {tab === 'live' && (
          <div className={`flex h-full min-h-0 gap-2 ${wide ? 'flex-row' : 'flex-col'}`}>
            <div className={`relative shrink-0 overflow-hidden ${wide ? 'h-full w-[44%]' : 'aspect-[16/9] w-full'}`}>
              <Ch4Plate id="il_sp4_01_library" kenBurns={0.03} className="absolute inset-0 h-full w-full" />
              <div className="pointer-events-none absolute left-2 top-2 bg-[#0D141A]/80 px-2 py-0.5 font-serif-tc text-[11px] tracking-[0.2em] text-[#D6CEBE]">袖扣鏡頭・七層圖書室</div>
            </div>
            <div className="relative min-h-0 flex-1 overflow-hidden">
              <AnimatePresence mode="wait">
                <motion.div key={slide} className="absolute inset-0" initial={{ opacity: 0, x: 12 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -12 }} transition={{ duration: 0.3 }}>
                  {slide === 'B8' ? <RawMirror capture={capture} /> : <Slide id={slide} footnote={footnote} onFootnote={onFootnote} />}
                </motion.div>
              </AnimatePresence>
            </div>
          </div>
        )}
        {tab === 'train' && <TrainStrip v={train} onTrend={onTrend} onWrap={onWrap} />}
        {tab === 'docs' && <Docs abstract={abstract} />}
      </div>
    </div>
  )
}

// ----------------------------------------------------------------- 投影片
function SlideFrame({ code, title, children, foot }: { code: string; title: string; children: ReactNode; foot?: ReactNode }) {
  return (
    <div className="flex h-full flex-col bg-[#F1ECE2] px-5 py-3.5 text-[#1D252D] shadow-[0_18px_40px_rgba(0,0,0,0.5)]" data-slide={code}>
      <div className="flex items-baseline justify-between pb-1.5" style={{ boxShadow: '0 1px 0 rgba(29,37,45,0.18)' }}>
        <span className="font-serif-tc text-[15px] font-bold tracking-[0.2em]">{title}</span>
        <span className="font-mono text-[10.5px] text-[#6B2F2C]">紅隼 KESTREL ・ {code}</span>
      </div>
      <div className="relative min-h-0 flex-1 py-2">{children}</div>
      {foot && <div className="shrink-0 pt-1 text-[11px] text-[#5B636A]">{foot}</div>}
    </div>
  )
}
function Slide({ id, footnote, onFootnote }: { id: Exclude<SlideId, 'B8'>; footnote: boolean; onFootnote?: () => void }) {
  const t = sp4()
  const k = t.kestrel
  if (id === 'S1')
    return (
      <SlideFrame code="S1" title="效能預覽" foot={<span>作業門檻 0.80（敏感度 0.903） ・ 誤報 0 / 300</span>}>
        <div className="flex h-full flex-col items-center justify-center gap-3">
          <div className="flex flex-wrap items-baseline justify-center gap-x-6 gap-y-1 font-serif-tc">
            {[
              ['敏感度', '0.93'],
              ['誤報率', '≤ 0.2%'],
              ['AUC', '0.973'],
            ].map(([a, b]) => (
              <div key={a} className="text-center">
                <div className="text-[12px] tracking-[0.3em] text-[#5B636A]">{a}</div>
                <div className="font-mono text-[34px] font-bold leading-none">{b}</div>
              </div>
            ))}
          </div>
          <div className="font-mono text-[12.5px] text-[#3A444C]">驗證樣本 300 正例 / 300 商務旅客</div>
        </div>
      </SlideFrame>
    )
  if (id === 'S2') return <RocSlide />
  if (id === 'S3')
    return (
      <SlideFrame code="S3" title="混淆矩陣" foot="兩個門檻，誤報都是 0">
        <div className="grid h-full grid-cols-2 items-center gap-4">
          {[
            ['門檻 0.5', k.cm05],
            ['門檻 0.8', k.cm08],
          ].map(([lbl, cm]) => {
            const c = cm as typeof k.cm05
            return (
              <div key={lbl as string}>
                <div className="mb-1 text-center font-serif-tc text-[12.5px] tracking-[0.2em]">{lbl as string}</div>
                <div className="grid grid-cols-[auto_1fr_1fr] gap-px bg-[#1D252D]/25 text-center font-mono text-[13px]">
                  <div className="bg-[#F1ECE2]" />
                  <div className="bg-[#E4DCCB] px-1 py-0.5 font-serif-tc text-[11px]">判為間諜</div>
                  <div className="bg-[#E4DCCB] px-1 py-0.5 font-serif-tc text-[11px]">判為乾淨</div>
                  <div className="bg-[#E4DCCB] px-1.5 py-1 font-serif-tc text-[11px]">間諜</div>
                  <div className="bg-[#F1ECE2] py-1.5 text-[18px] font-bold">{c.TP}</div>
                  <div className="bg-[#F1ECE2] py-1.5 text-[18px]">{c.FN}</div>
                  <div className="bg-[#E4DCCB] px-1.5 py-1 font-serif-tc text-[11px]">商務旅客</div>
                  <div className="bg-[#F1ECE2] py-1.5 text-[18px] text-[#6B2F2C]">{c.FP}</div>
                  <div className="bg-[#F1ECE2] py-1.5 text-[18px] font-bold">{c.TN}</div>
                </div>
              </div>
            )
          })}
        </div>
      </SlideFrame>
    )
  if (id === 'S4') return <CalibSlide />
  if (id === 'S5')
    return (
      <SlideFrame code="S5" title="個案研究" foot="紅隼看的是行為的整體輪廓">
        <div className="grid h-full grid-cols-3 items-center gap-2">
          {k.cases.slice(0, 3).map((c) => (
            <div key={String(c.card)} className="bg-[#E4DCCB] px-2.5 py-2 font-mono text-[11.5px] leading-relaxed" data-case={String(c.card)}>
              <div className="flex items-baseline justify-between">
                <span className="font-bold">{String(c.card)}</span>
                <span className="text-[14px] font-bold text-[#6B2F2C]">{Number(c.score).toFixed(3)}</span>
              </div>
              <div>一年趟數 {String(c.trips_12m)}</div>
              <div>單程比例 {String(c.oneway_ratio)}</div>
              <div>公司付款 {String(c.pay_corp)}</div>
              <div>提前天數 {String(c.lead_days)}</div>
              <div>退票率 {String(c.refund_rate)}</div>
            </div>
          ))}
        </div>
      </SlideFrame>
    )
  return (
    <SlideFrame
      code="S6"
      title="外部驗證"
      foot={
        <div className="flex items-center justify-between gap-2">
          <motion.span
            className="font-mono text-[11px]"
            animate={{ filter: footnote ? 'blur(0px)' : 'blur(3.2px)', color: footnote ? '#6B2F2C' : '#8E959A' }}
            transition={{ duration: 0.7 }}
            data-testid="s6-footnote"
          >
            替代模型（梯度提升）；五折交叉驗證；n = 600
          </motion.span>
          {!footnote && onFootnote && (
            <button className="btn shrink-0 !bg-[#1D252D] !px-2 !py-0.5 !text-[11px] !text-[#F1ECE2]" onClick={onFootnote} data-testid="s6-zoom">
              放大註腳
            </button>
          )}
        </div>
      }
    >
      <div className="flex h-full flex-col items-center justify-center">
        <div className="font-serif-tc text-[12.5px] tracking-[0.3em] text-[#5B636A]">樣本外 AUC</div>
        <div className="font-mono text-[54px] font-bold leading-none">{k.cv_auc_fixed.toFixed(3)}</div>
        <div className="mt-1 font-serif-tc text-[12px] text-[#3A444C]">比內部只低千分之五</div>
      </div>
    </SlideFrame>
  )
}
function RocSlide() {
  const t = sp4()
  const [hi, setHi] = useState<number | null>(null)
  const pts = t.kestrel_roc
  const keys = t.kestrel.roc_key.slice(0, 7)
  const X = (f: number) => 40 + f * 260
  const Y = (v: number) => 220 - v * 200
  const d = pts.map(([f, v], i) => `${i ? 'L' : 'M'}${X(f).toFixed(1)} ${Y(v).toFixed(1)}`).join(' ')
  return (
    <SlideFrame code="S2" title="ROC 曲線" foot={hi !== null ? `門檻 ${keys[hi].thr.toFixed(3)} ・ 誤報率 ${keys[hi].fpr.toFixed(3)} ・ 抓到 ${keys[hi].tpr.toFixed(3)}` : 'AUC 0.973 ・ 游標移到點上看讀數'}>
      <svg viewBox="0 0 320 240" className="h-full w-full" preserveAspectRatio="xMidYMid meet">
        <rect x="40" y="20" width="260" height="200" fill="none" stroke="#1D252D" strokeOpacity="0.25" />
        <line x1={X(0)} y1={Y(0)} x2={X(1)} y2={Y(1)} stroke="#8E959A" strokeDasharray="4 4" />
        <path d={d} fill="none" stroke="#6B2F2C" strokeWidth="2.4" />
        {keys.map((k, i) => (
          <circle key={i} cx={X(k.fpr)} cy={Y(k.tpr)} r={hi === i ? 6 : 4} fill={hi === i ? '#6B2F2C' : '#F1ECE2'} stroke="#6B2F2C" strokeWidth="1.6" onMouseEnter={() => setHi(i)} onMouseLeave={() => setHi(null)} style={{ cursor: 'pointer' }} />
        ))}
        <text x="170" y="236" textAnchor="middle" fontSize="10" fill="#3A444C">誤報率</text>
        <text x="14" y="120" textAnchor="middle" fontSize="10" fill="#3A444C" transform="rotate(-90 14 120)">
          抓到比例
        </text>
      </svg>
    </SlideFrame>
  )
}
function CalibSlide() {
  const t = sp4()
  const bins = t.kestrel.calibration
  const X = (v: number) => 40 + v * 260
  const Y = (v: number) => 220 - v * 200
  return (
    <SlideFrame code="S4" title="校準圖" foot={`十個等寬區間 ・ Brier ${t.kestrel.brier.toFixed(3)} ・ 分數就是機率`}>
      <svg viewBox="0 0 320 240" className="h-full w-full" preserveAspectRatio="xMidYMid meet">
        <rect x="40" y="20" width="260" height="200" fill="none" stroke="#1D252D" strokeOpacity="0.25" />
        {bins.map((b) => (
          <rect key={b.bin} x={X(b.lo)} y="20" width="26" height="200" fill={b.n ? 'transparent' : '#1D252D'} opacity={b.n ? 0 : 0.04} />
        ))}
        <line x1={X(0)} y1={Y(0)} x2={X(1)} y2={Y(1)} stroke="#8E959A" strokeDasharray="4 4" />
        {bins
          .filter((b) => b.n > 0 && b.mean_score !== null && b.obs_rate !== null)
          .map((b) => (
            <circle key={b.bin} cx={X(b.mean_score!)} cy={Y(b.obs_rate!)} r={3 + Math.sqrt(b.n) / 3.2} fill="#3E6B53" fillOpacity="0.78" />
          ))}
        <text x="170" y="236" textAnchor="middle" fontSize="10" fill="#3A444C">紅隼分數</text>
        <text x="14" y="120" textAnchor="middle" fontSize="10" fill="#3A444C" transform="rotate(-90 14 120)">
          實際間諜比例
        </text>
      </svg>
    </SlideFrame>
  )
}

// ----------------------------------------------------------------- B8 原始表鏡像
function RawMirror({ capture }: { capture: CaptureView | null }) {
  const t = sp4()
  const rows = useMemo(() => [...t.kestrel_rows].sort((a, b) => a[10] - b[10]), [t])
  const got = capture?.rows ?? 0
  const pct = capture?.pct ?? 0
  const page = Math.min(19, Math.floor(pct * 20))
  const view = rows.slice(Math.max(0, Math.min(570, page * 30 - 6)), Math.max(0, Math.min(570, page * 30 - 6)) + 14)
  return (
    <div className="flex h-full flex-col bg-[#101820] px-3 py-2.5 text-[#D6CEBE] shadow-[0_18px_40px_rgba(0,0,0,0.5)]" data-testid="ch4-raw-mirror">
      <div className="flex items-baseline justify-between">
        <span className="font-serif-tc text-[13px] tracking-[0.2em] text-[#E9D9B4]">原始驗證表・鏡像</span>
        <span className="font-mono text-[11px] tabular text-[#8E9BA3]">
          第 {page + 1} / 20 頁 ・ {got} 列
        </span>
      </div>
      <div className="mt-1.5 h-[5px] bg-[#1E2A33]">
        <motion.div className="h-full" style={{ background: capture?.done ? '#3E6B53' : BRASS }} animate={{ width: `${pct * 100}%` }} transition={{ duration: 0.3 }} data-testid="ch4-capture-bar" />
      </div>
      <div className="mt-2 min-h-0 flex-1 overflow-hidden font-mono text-[11.5px] tabular">
        <div className="grid grid-cols-[3.2em_3.6em_3.2em_3.6em_3.6em_1fr] gap-x-2 px-1 pb-1 text-[10.5px] text-[#8E9BA3]">
          <span>排名</span>
          <span>列號</span>
          <span>gv7_n</span>
          <span>趟數</span>
          <span>退票</span>
          <span className="text-right">分數</span>
        </div>
        {view.map((r) => {
          const cliff = r[10] === 279 || r[10] === 280
          return (
            <div key={r[0]} className="grid grid-cols-[3.2em_3.6em_3.2em_3.6em_3.6em_1fr] gap-x-2 px-1 py-[1px]" style={cliff ? { background: 'rgba(155,74,69,0.35)', color: '#F2ECE0' } : undefined} data-rank={r[10]}>
              <span>{r[10]}</span>
              <span>{r[0]}</span>
              <span>{r[1]}</span>
              <span>{r[2]}</span>
              <span>{r[6].toFixed(2)}</span>
              <span className="text-right">{r[9].toFixed(3)}</span>
            </div>
          )
        })}
      </div>
      <div className="shrink-0 pt-1 text-[11px] text-[#8E9BA3]">{capture?.done ? '擷取完成。表格關上之後，這些列還在米洛手上。' : '米洛的第二條連線撐大約九十秒。'}</div>
    </div>
  )
}

// ----------------------------------------------------------------- 夜車時刻條
const WRAPS: [number, string][] = [
  [50, '21:50 安全線'],
  [55, '21:55 模型線'],
  [65, '22:05 散會線'],
]
function TrainStrip({ v, onTrend, onWrap }: { v: TrainView; onTrend?: (b: boolean) => void; onWrap?: (m: number) => void }) {
  const t = sp4()
  const st = t.train.stations
  const f = t.train.forecasts
  const fc = v.known >= 5 ? f.central_known : v.known === 4 ? (v.trend ? f.lund_trend : f.lund_model) : v.trend ? f.vaern_trend : f.vaern_model
  // 21:00 起算分鐘
  const mu = fc.lib - 1260
  const sd = fc.sd_lib
  const X = (m: number) => 30 + ((m - 35) / 50) * 560
  const curve = Array.from({ length: 101 }, (_, i) => {
    const m = 35 + i * 0.5
    const y = Math.exp(-((m - mu) ** 2) / (2 * sd * sd)) / (sd * Math.sqrt(2 * Math.PI))
    return `${i ? 'L' : 'M'}${X(m).toFixed(1)} ${(150 - y * 1500).toFixed(1)}`
  })
  const gangLo = (fc.gang_lo90 ?? fc.lo90 - 16) - 1260
  return (
    <div className="flex h-full flex-col gap-2 overflow-hidden bg-[#0F171E] px-3 py-2.5" data-testid="ch4-train-strip">
      <div className="flex items-baseline justify-between">
        <span className="font-serif-tc text-[13px] tracking-[0.2em] text-[#E9D9B4]">N37 夜車・晚點分鐘</span>
        <div className="flex gap-1">
          <button className={`btn !px-2 !py-0.5 !text-[11.5px] ${!v.trend ? 'btn-on' : ''}`} onClick={() => onTrend?.(false)} disabled={!onTrend} data-testid="train-model">
            時刻表模型
          </button>
          <button className={`btn !px-2 !py-0.5 !text-[11.5px] ${v.trend ? 'btn-on' : ''}`} onClick={() => onTrend?.(true)} disabled={!onTrend} data-testid="train-trend">
            趨勢調整
          </button>
        </div>
      </div>
      <svg viewBox="0 0 620 70" className="w-full shrink-0">
        <line x1="30" y1="30" x2="590" y2="30" stroke="#3A4650" strokeWidth="2" />
        {st.map((s, i) => {
          const x = 30 + i * 140
          const known = i < v.known
          return (
            <g key={s.station} opacity={known ? 1 : 0.35}>
              <circle cx={x} cy="30" r="6" fill={known ? BRASS : '#1E2A33'} stroke={BRASS} />
              <text x={x} y="16" textAnchor="middle" fontSize="11" fill={INK}>
                {s.station}
              </text>
              <text x={x} y="52" textAnchor="middle" fontSize="12" fill={known ? INK : DIM} fontFamily="monospace">
                {known ? `晚 ${s.late}` : '？'}
              </text>
              {known && s.resid !== null && (
                <text x={x - 70} y="44" textAnchor="middle" fontSize="11" fill="#D0837B" fontFamily="monospace">
                  {s.resid > 0 ? `+${s.resid}` : s.resid}
                </text>
              )}
            </g>
          )
        })}
      </svg>
      <div className="relative min-h-0 flex-1">
        <svg viewBox="0 0 620 170" className="h-full w-full" preserveAspectRatio="none">
          {[40, 45, 50, 55, 60, 65, 70, 75, 80].map((m) => (
            <g key={m}>
              <line x1={X(m)} y1="20" x2={X(m)} y2="150" stroke="#1E2A33" />
              <text x={X(m)} y="165" textAnchor="middle" fontSize="10" fill={DIM} fontFamily="monospace">
                {m >= 60 ? `22:${String(m - 60).padStart(2, '0')}` : `21:${m}`}
              </text>
            </g>
          ))}
          <motion.path d={curve.join(' ')} fill="none" stroke={v.trend || v.known >= 5 ? '#D0837B' : '#7FA28B'} strokeWidth="2.4" initial={false} animate={{ d: curve.join(' ') }} transition={{ duration: 0.6 }} />
          <line x1={X(65)} y1="18" x2={X(65)} y2="150" stroke={BRASS} strokeDasharray="5 4" />
          <text x={X(65) + 4} y="28" fontSize="10" fill={BRASS}>
            22:05 散會
          </text>
          <line x1={X(58)} y1="18" x2={X(58)} y2="150" stroke="#9AA6AE" strokeDasharray="2 3" />
          <text x={X(58) - 4} y="28" fontSize="10" fill="#9AA6AE" textAnchor="end">
            21:58 舷梯
          </text>
          {gangLo > 35 && gangLo < 85 && <line x1={X(gangLo)} y1="140" x2={X(gangLo)} y2="150" stroke="#E7A39B" strokeWidth="3" />}
          <motion.line x1={X(v.wrap)} x2={X(v.wrap)} y1="34" y2="150" stroke="#E9D9B4" strokeWidth="2" initial={false} animate={{ x1: X(v.wrap), x2: X(v.wrap) }} />
          <text x={X(v.wrap) + 4} y="44" fontSize="10" fill="#E9D9B4">
            收尾線
          </text>
        </svg>
        <div className="pointer-events-none absolute right-1 top-1 bg-[#0D141A]/80 px-2 py-0.5 font-mono text-[11px] text-[#D6CEBE]" data-testid="train-forecast">
          走進圖書室 {21 + Math.floor(Math.round(mu) / 60)}:{String(Math.round(mu) % 60).padStart(2, '0')}
        </div>
      </div>
      <div className="flex shrink-0 items-center gap-1" data-testid="train-wraps">
        <span className="mr-1 font-serif-tc text-[11.5px] text-[#8E9BA3]">收尾線</span>
        {WRAPS.map(([m, zh]) => (
          <button key={m} className={`btn !px-2 !py-0.5 !text-[11.5px] ${v.wrap === m ? 'btn-on' : ''}`} disabled={!onWrap} onClick={() => onWrap?.(m)} data-wrap={m}>
            {zh}
          </button>
        ))}
        <button className="btn !px-1.5 !py-0.5 !text-[11.5px]" disabled={!onWrap || v.wrap <= 45} onClick={() => onWrap?.(v.wrap - 1)} aria-label="收尾線提早一分鐘">
          早一分
        </button>
        <button className="btn !px-1.5 !py-0.5 !text-[11.5px]" disabled={!onWrap || v.wrap >= 70} onClick={() => onWrap?.(v.wrap + 1)} aria-label="收尾線延後一分鐘">
          晚一分
        </button>
      </div>
    </div>
  )
}

// ----------------------------------------------------------------- 檔案
function Docs({ abstract }: { abstract: boolean }) {
  return (
    <div className="flex h-full flex-wrap content-start items-start gap-3 overflow-y-auto p-1" data-testid="ch4-docs">
      <div style={{ zoom: 0.86 }}>
        <Doc15 withAbstract={abstract} />
      </div>
      <div style={{ zoom: 0.86 }}>
        <PaperDoc title="紅隼技術說明會議程" code="DOC-16" w={380}>
          <div>21:10 效能預覽 ・ ROC ・ 混淆矩陣</div>
          <div>21:25 校準 ・ 個案研究</div>
          <div>21:38 外部驗證</div>
          <div>21:43 問答（佩爾先生主持）</div>
          <div>22:05 散會</div>
        </PaperDoc>
      </div>
      <div style={{ zoom: 0.86 }}>
        <PaperDoc title="N37 時刻與公告" code="DOC-17" w={380}>
          <div>布倫霍爾特 18:05 ・ 凱瑟 19:10 ・ 瓦恩 20:05 ・ 倫德 20:50 ・ 中央車站 21:30</div>
          <div className="mt-2 text-[12px] italic text-[#7A2926]">國鐵 20:02 公告：凱瑟以南解除限速。</div>
        </PaperDoc>
      </div>
    </div>
  )
}
