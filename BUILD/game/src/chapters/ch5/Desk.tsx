/* CH5 第二輪的桌面面板（CH5_ALL_Claude.md 第 7 節；規格 CH5_spec 場一到場八）。
   場一 DeckPanel（抓到的列＋海爾簡報縮圖與總結頁）、場二 LabPanel（抓到的列＋附錄 B、C）、場三 GreyGullPanel（帳戶清單、公文 A121、迴紋針與附件二、收文章 A122）
   與 StacksPanel（三疊紙）、場四 CarScenePanel（窗外那台車，線索疊在圖上，兩張便條、火柴盒 A126）、場五 BlueDeskPanel（芬克進門、邀請卡、十二手紀錄單、袖扣鏡頭、筆記本 A123／A124）、
   場六 FolderPanel（證據夾 A125、翻卡、指出那一格）、場七 KrollPanel（散布圖、存根 A120 蓋 GV-7）與匯入工具、尾聲 ShirtRack（A127）、桌上的擴音電話 Speakerphone（第二章 A88）。
   別章的圖只讀不改；別章的元件不引用，要用的樣式照抄一份在這裡。 */
import { AnimatePresence, motion } from 'framer-motion'
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import type { CSSProperties, ReactNode } from 'react'
import { audio } from '../../audio/AudioManager'
import { KestrelBriefingSlides } from '../../components/KestrelBriefingSlides'
import type { KestrelSlideId } from '../../components/KestrelBriefingSlides'
import { hasMedia } from '../../components/Media'
import { fairCount } from '../ch3/replay'
import type { HandLog } from '../ch3/replay'
import { BASE, appendixMeans, capFacts, rowsByRank, sp5, sp5Deck } from './data'
import type { Row } from './data'
import type { CaptureTier } from './flags'
import { blueFacts } from './investigation'
import type { Ch5Replay, EvCard, TableSens } from './investigation'
import { Ch5Plate } from './Plates'
import type { Ch5PlateId } from './Plates'

const WINE = '#6B2F2C'
const WINE_DOT = '#7D332F'
const GREEN = '#3E6B53'
const AMBER = '#9C6F42'
const BRASS = '#A88759'
const BRASS_HI = '#C2A274'
const PAPER = '#D9D1C1'
const PAPER_FILTER = 'saturate(0.86) brightness(0.90)'
const f3 = (x: number) => x.toFixed(3)

/* ----------------------------------------------------------------- 圖檔與共用 */
export const ART = {
  woodDesk: 'assets/ch2desk/ch2_briefing_desk_clean_A84.webp',
  kestrelCover: 'assets/ch2desk/ch2_kestrel_cover_A85a.webp',
  kestrelStack: 'assets/ch2desk/ch2_kestrel_inner_stack_A85b.webp',
  kestrelP1: 'assets/ch2desk/ch2_kestrel_p1_arrivals_A100.webp',
  kestrelP2: 'assets/ch2desk/ch2_kestrel_p2_feed_A101.webp',
  kestrelP3: 'assets/ch2desk/ch2_kestrel_p3_seven_A102.webp',
  kestrelP4: 'assets/ch2desk/ch2_kestrel_p4_harbour_A103.webp',
  kestrelSeal: 'assets/ch2desk/ch2_kestrel_seal_A104.webp',
  tornNote: 'assets/ch2desk/ch2_concierge_note_A87.webp',
  speaker: 'assets/ch2desk/ch2_speakerphone_A88.webp',
  stub: 'assets/ch5/ch5_gv7_stub_A120.webp',
  memo: 'assets/ch5/ch5_budget_memo_A121.webp',
  stamp: 'assets/ch5/ch5_registry_stamp_A122a.webp',
  inkpad: 'assets/ch5/ch5_registry_inkpad_A122b.webp',
  clip: 'assets/ch5/ch5_registry_clip_A122c.webp',
  mark: 'assets/ch5/ch5_registry_mark_A122d.webp',
  turn: 'assets/ch5/ch5_fink_turn_A123.webp',
  pen: 'assets/ch5/ch5_fink_pen_A124.webp',
  folder: 'assets/ch5/ch5_evidence_folder_A125a.webp',
  card: 'assets/ch5/ch5_evidence_card_A125b.webp',
  pouch: 'assets/ch5/ch5_evidence_pouch_A125c.webp',
  matchbox: 'assets/ch5/ch5_matchbox_A126.webp',
  rod: 'assets/ch5/ch5_shirt_rod_A127a.webp',
  shirtMen: 'assets/ch5/ch5_shirt_men_A127b.webp',
  shirtWomen: 'assets/ch5/ch5_shirt_women_A127c.webp',
  office: 'assets/office/bg_office_room_clean.webp',
  noorThumb: 'assets/ch3table/ch3_noor_thumb.webp',
  harbourMap: 'assets/ch4stage/ch4_harbour_map_A149.webp',
  cutaway: 'assets/ch4stage/ch4_meridian_cutaway_A113.webp',
  aaltoFile: 'assets/ch4stage/ch4_aalto_file_A107.webp',
  krollPortrait: 'assets/portraits/portrait_kroll.webp',
  anchorCard: 'assets/ch3table/ch3_card_anchor.webp',
}
/** 有圖就放圖，沒有圖就放一塊同色的紙（零 404） */
export function Img({ path, className = '', style, alt = '', fallback }: { path: string; className?: string; style?: CSSProperties; alt?: string; fallback?: ReactNode }) {
  if (!hasMedia(path)) return <>{fallback ?? <div className={className} style={{ ...style, background: '#1A242D' }} />}</>
  return <img src={`${BASE}${path}`} alt={alt} className={className} style={style} draggable={false} />
}

/** 依圖的長寬比鋪滿容器（object-cover），疊在圖上的東西用圖的百分比座標，不會因為容器比例不同而跑掉 */
function Cover({ ratio, children, className = '' }: { ratio: number; children: ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null)
  const [box, setBox] = useState({ w: 0, h: 0 })
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const ro = new ResizeObserver(() => {
      const W = el.clientWidth
      const H = el.clientHeight
      const w = Math.max(W, H * ratio)
      setBox({ w, h: w / ratio })
    })
    ro.observe(el)
    return () => ro.disconnect()
  }, [ratio])
  return (
    <div ref={ref} className={`absolute inset-0 overflow-hidden ${className}`}>
      <div className="absolute left-1/2 top-1/2" style={{ width: box.w, height: box.h, transform: 'translate(-50%, -50%)' }}>
        {children}
      </div>
    </div>
  )
}

function ActionCue({ text }: { text: string }) {
  return (
    <span className="flex shrink-0 items-center gap-1.5 font-serif-tc text-[12px] tracking-[0.06em] text-[#C2B39B]">
      <span className="hint-pulse inline-block h-[5px] w-[5px] shrink-0 rounded-full bg-[#A88759]" aria-hidden />
      <span>{text}</span>
    </span>
  )
}

function Frame({ title, code, children, right, testid, className = '' }: { title: string; code?: string; children: ReactNode; right?: ReactNode; testid?: string; className?: string }) {
  return (
    <div className={`flex h-full min-h-0 flex-col gap-2 bg-[#0C1218]/82 p-3 shadow-[inset_0_0_0_1px_rgba(168,135,89,0.20)] ${className}`} data-testid={testid}>
      <div className="flex shrink-0 items-center justify-between gap-3">
        <div className="flex min-w-0 items-baseline gap-2">
          <span className="font-serif-tc text-[14px] font-bold tracking-[0.2em] text-[#E4DFD4]">{title}</span>
          {code && <span className="font-mono text-[12px] text-[#C2A274]">{code}</span>}
        </div>
        {right}
      </div>
      <div className="relative min-h-0 flex-1">{children}</div>
    </div>
  )
}
/** 情報牆上的便條 */
export function WallNote({ children, tilt = -1.5, tone = '#D9D1C1', testid }: { children: ReactNode; tilt?: number; tone?: string; testid?: string }) {
  return (
    <motion.div
      className="relative shrink-0 px-2.5 py-1.5 font-serif-tc text-[12.5px] leading-snug text-[#1D252D] shadow-[0_8px_18px_rgba(0,0,0,0.55)]"
      style={{ background: tone, rotate: tilt }}
      initial={{ opacity: 0, y: -10, scale: 0.94 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ type: 'spring', stiffness: 220, damping: 18 }}
      data-testid={testid}
    >
      <span className="absolute -top-1 left-1/2 h-2 w-2 -translate-x-1/2 rounded-full bg-[#6B2F2C] shadow-[0_1px_2px_rgba(0,0,0,0.6)]" aria-hidden />
      {children}
    </motion.div>
  )
}

/* ----------------------------------------------------------------- 桌上的擴音電話（第二章 A88；指示燈在圖的 54.85%、77.7%） */
export function Speakerphone({ lit, label, dialing, onPress, testid = 'ch5-speaker' }: { lit: boolean; label: string; dialing: boolean; onPress: () => void; testid?: string }) {
  const pulse = lit && !dialing
  return (
    <motion.button
      initial={{ opacity: 0, y: 6 }}
      animate={
        pulse
          ? {
              opacity: 1,
              y: 0,
              boxShadow: [
                'inset 0 0 0 1px rgba(168,135,89,0.45), 0 0 0 0 rgba(168,135,89,0.12)',
                'inset 0 0 0 1px rgba(194,162,116,0.85), 0 0 16px 2px rgba(168,135,89,0.34)',
                'inset 0 0 0 1px rgba(168,135,89,0.45), 0 0 0 0 rgba(168,135,89,0.12)',
              ],
            }
          : { opacity: 1, y: 0, boxShadow: 'inset 0 0 0 1px rgba(168,135,89,0.4)' }
      }
      transition={pulse ? { opacity: { duration: 0.25 }, y: { duration: 0.25 }, boxShadow: { repeat: Infinity, duration: 2.2, ease: 'easeInOut' } } : { duration: 0.25 }}
      className="group flex w-full items-center gap-2.5 bg-[#121B23] px-2 py-1.5 text-left transition-colors hover:bg-[#192530] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#A88759] disabled:cursor-default"
      disabled={!lit || dialing}
      onClick={() => {
        audio.uiTick()
        onPress()
      }}
      data-testid={testid}
      data-lit={lit ? 1 : 0}
      data-dialing={dialing ? 1 : 0}
      aria-label={`桌上的擴音電話：${label}`}
    >
      <span className="relative block w-[92px] shrink-0" style={{ aspectRatio: '1448 / 1086' }}>
        <Img path={ART.speaker} className="absolute inset-0 h-full w-full object-contain" />
        {lit && (
          <motion.span
            className="absolute h-[9px] w-[9px] -translate-x-1/2 -translate-y-1/2 rounded-full"
            style={{ left: '54.85%', top: '77.7%', background: dialing ? '#E8C766' : '#F0A24B', boxShadow: '0 0 10px 4px rgba(240,162,75,0.75)' }}
            animate={dialing ? { opacity: [1, 0.35, 1] } : { opacity: [0.65, 1, 0.65] }}
            transition={{ repeat: Infinity, duration: dialing ? 0.7 : 1.4 }}
            aria-hidden
          />
        )}
      </span>
      <span className="min-w-0">
        <span className="block font-serif-tc text-[12px] tracking-[0.14em] text-[#8FA1AB]">桌上的擴音電話</span>
        <span className="block font-serif-tc text-[13.5px] font-bold leading-snug text-[#F2ECE0]">{dialing ? '撥號中……' : label}</span>
      </span>
    </motion.button>
  )
}

/* ----------------------------------------------------------------- 抓到的列（場一、場二左半） */
/** 驗證表：只顯示第四章真的抓到的列。280 到 599 列：表尾是撕掉的邊；不到 200 列：照退路把第 N+1 到 200 列以斜體補上（R1、R2 用前 200 列）。 */
export function CapTable({ n, tier, found, labelSrc, compact = false }: { n: number; tier: CaptureTier; found?: { r1: boolean }; labelSrc?: boolean; compact?: boolean }) {
  const t = sp5()
  const rows = useMemo(() => rowsByRank(t).slice(0, Math.max(n, 200)), [t, n])
  const cliff = t.kestrel.cliff.rank_hi
  const r1 = !!found?.r1
  return (
    <div className="flex h-full min-h-0 flex-col" data-testid="ch5-cap-table" data-rows={n} data-tier={tier}>
      <div className="min-h-0 flex-1 overflow-auto bg-[#0B1117]/80" style={{ scrollbarWidth: 'thin' }}>
        <table className="w-full whitespace-nowrap font-mono text-[12px] tabular text-[#C9D0D4]">
          <thead className="sticky top-0 z-10 bg-[#0B1117]">
            <tr className="text-[12px] text-[#8E9BA3]">
              <th className="px-1.5 py-1 text-left font-serif-tc font-normal">名次</th>
              <th className="px-1.5 text-right">gv7_n</th>
              <th className="px-1.5 text-right">trips</th>
              {!compact && <th className="px-1.5 text-right">oneway</th>}
              <th className="px-1.5 text-right font-serif-tc font-normal">標的</th>
              <th className="px-1.5 text-right">score</th>
              {labelSrc && <th className="px-1.5 text-right text-[#C89A5B]">label_src</th>}
            </tr>
          </thead>
          <tbody>
            {rows.map((r: Row) => {
              const filled = r[10] > n
              return (
                <tr
                  key={r[0]}
                  className="odd:bg-[#111A22]/60"
                  style={{ ...(filled ? { opacity: 0.5, fontStyle: 'italic' } : {}), ...(r[10] === cliff ? { boxShadow: 'inset 0 -1px 0 rgba(232,168,124,0.55)' } : {}) }}
                  data-rank={r[10]}
                  data-filled={filled ? 1 : 0}
                >
                  <td className="px-1.5 py-[1px]">{r[10]}</td>
                  <td className="px-1.5 text-right" style={{ color: r1 ? (r[1] > 0 ? '#E8A87C' : '#6F7C84') : undefined, fontWeight: r1 && r[1] > 0 ? 700 : 400 }}>
                    {r[1]}
                  </td>
                  <td className="px-1.5 text-right">{r[2]}</td>
                  {!compact && <td className="px-1.5 text-right">{r[3].toFixed(2)}</td>}
                  <td className="px-1.5 text-right font-serif-tc">{r[8] === 1 ? '情報員' : '一般旅客'}</td>
                  <td className="px-1.5 text-right" style={{ color: r[9] >= 0.8 ? '#E4DFD4' : '#7F8B92' }}>
                    {f3(r[9])}
                  </td>
                  {labelSrc && <td className="px-1.5 text-right text-[#C89A5B]">{r[11] || '·'}</td>}
                </tr>
              )
            })}
          </tbody>
        </table>
        {tier === 'MID' && (
          <div className="relative mt-1 pb-2 pt-3 text-center font-serif-tc text-[12.5px] tracking-[0.2em] text-[#C8A679]" data-testid="ch5-torn-edge">
            <svg viewBox="0 0 400 10" preserveAspectRatio="none" className="absolute inset-x-0 top-0 h-[10px] w-full" aria-hidden>
              <path d="M0 4 L12 8 L22 2 L35 7 L48 3 L60 8 L74 2 L88 7 L101 3 L115 8 L128 2 L142 6 L156 2 L170 8 L183 3 L197 7 L210 2 L224 8 L238 3 L251 7 L265 2 L279 8 L292 3 L306 7 L320 2 L333 8 L347 3 L360 7 L374 2 L388 8 L400 4" fill="none" stroke="#C8A679" strokeWidth="1.2" />
            </svg>
            第 {n} 列以後沒抓到
          </div>
        )}
      </div>
      {n < 200 && <div className="mt-1 shrink-0 font-serif-tc text-[12px] leading-snug text-[#8E9BA3]">淡字的第 {n + 1} 到 200 列，是米洛從投影機的檔案裡補回來的。</div>}
    </div>
  )
}

/* ----------------------------------------------------------------- 場一：海爾的簡報縮圖與總結頁（與第四章共用 16:9 簡報母片） */
const SLIDES: { code: Exclude<KestrelSlideId, 'S0'>; title: string }[] = [
  { code: 'S1', title: '效能預覽' },
  { code: 'S2', title: 'ROC 曲線' },
  { code: 'S3', title: '混淆矩陣' },
  { code: 'S4', title: '校準圖' },
  { code: 'S5', title: '個案研究' },
  { code: 'S6', title: '外部驗證' },
  { code: 'S7', title: '總結' },
]
export const DEMO_LINE = '現場示範：以真實個案展示'
export type DeckStep = 'locked' | 'browse' | 'found' | 'pinned'

/** 在可用範圍內精準算出最大的 16:9 畫布尺寸，供共用簡報元件等比排字 */
function SlideCanvas16x9({ children }: { children: (size: { w: number; h: number }) => ReactNode }) {
  const ref = useRef<HTMLDivElement>(null)
  const [box, setBox] = useState({ w: 0, h: 0 })
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const upd = () => {
      const W = el.clientWidth
      const H = el.clientHeight
      if (W <= 0 || H <= 0) return
      const w = Math.min(W, H * (16 / 9))
      setBox({ w, h: w * (9 / 16) })
    }
    upd()
    const ro = new ResizeObserver(upd)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  return (
    <div ref={ref} className="flex min-h-0 flex-1 items-center justify-center p-1">
      {box.w > 0 && box.h > 0 && (
        <div
          className="relative overflow-hidden"
          style={{
            width: box.w,
            height: box.h,
            boxShadow: '0 18px 38px rgba(0,0,0,0.72), 0 0 0 1px rgba(168,135,89,0.40)',
          }}
        >
          {children(box)}
        </div>
      )}
    </div>
  )
}

export function DeckPanel({ n, tier, step, onFound, wall }: { n: number; tier: CaptureTier; step: DeckStep; onFound: () => void; wall: ReactNode }) {
  const [sel, setSel] = useState(0)
  const deck = sp5Deck()
  const s = SLIDES[sel]
  const last = sel === SLIDES.length - 1
  const cue = step === 'browse' ? (last ? '點選頁腳示範行釘上情報牆' : '點選 S7 檢視頁腳') : undefined
  return (
    <div className="flex h-full min-h-0 flex-col gap-2" data-testid="ch5-deck" data-step={step}>
      <div className="flex shrink-0 items-start gap-3 bg-[#1A1612]/78 px-3 py-2 shadow-[inset_0_0_0_1px_rgba(168,135,89,0.16)]" data-testid="ch5-wall-strip">
        <span className="shrink-0 pt-1 font-serif-tc text-[12px] tracking-[0.3em] text-[#C2A274]">情報牆</span>
        <div className="flex min-w-0 flex-wrap items-start gap-3">{wall}</div>
      </div>
      <div className="grid min-h-0 flex-1 grid-cols-[minmax(0,0.78fr)_minmax(0,1.37fr)] gap-3">
        <Frame title="驗證表" code={`抓到 ${n} 列`} testid="ch5-deck-table">
          <CapTable n={n} tier={tier} compact />
        </Frame>
        <Frame title="海爾的簡報" code="投影機裡的檔案" right={cue ? <ActionCue text={cue} /> : undefined} testid="ch5-deck-slides">
          <div className="flex h-full min-h-0 flex-col gap-2">
            <div className="grid shrink-0 grid-cols-7 gap-1.5" role="tablist" aria-label="簡報縮圖">
              {SLIDES.map((x, i) => {
                const isLast = i === SLIDES.length - 1
                const active = sel === i
                return (
                  <button
                    key={x.code}
                    role="tab"
                    aria-selected={active}
                    disabled={step === 'locked'}
                    className="relative flex aspect-[16/10] flex-col items-start justify-between p-1.5 text-left transition-all disabled:opacity-40"
                    style={{
                      background: active ? '#ECE3D2' : isLast ? 'rgba(196,186,169,0.88)' : 'rgba(210,202,188,0.80)',
                      boxShadow: active ? `0 0 0 1.5px ${BRASS}, 0 6px 14px rgba(0,0,0,0.55)` : '0 2px 6px rgba(0,0,0,0.5)',
                      transform: active ? 'translateY(-2px)' : undefined,
                    }}
                    onClick={() => {
                      audio.slideClick()
                      setSel(i)
                    }}
                    data-slide-thumb={x.code}
                  >
                    {isLast && <span className="pointer-events-none absolute inset-x-0 top-0 h-[2px] bg-[#6B2F2C]" aria-hidden />}
                    <span className="font-mono text-[12px] font-bold leading-none text-[#6B2F2C]">{x.code}</span>
                    <span className="w-full truncate font-serif-tc text-[12px] leading-none text-[#222A31]">{x.title}</span>
                  </button>
                )
              })}
            </div>
            {/* 換頁不等舊頁退場：連點縮圖時 mode="wait" 會卡在舊頁 */}
            <SlideCanvas16x9>
              {(size) => (
                <motion.div
                  key={s.code}
                  className="absolute inset-0"
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.22 }}
                >
                  {deck && (
                    <KestrelBriefingSlides
                      id={s.code}
                      data={deck}
                      surface="file"
                      footnote
                      size={size}
                      s7={{
                        demoLine: DEMO_LINE,
                        canClick: step === 'browse',
                        pinned: step === 'found' || step === 'pinned',
                        onFound,
                      }}
                    />
                  )}
                </motion.div>
              )}
            </SlideCanvas16x9>
          </div>
        </Frame>
      </div>
    </div>
  )
}

/* ----------------------------------------------------------------- 場二：抓到的列＋附錄 B、C */
export function LabPanel({
  n,
  tier,
  page,
  mask,
  onToggle,
  labelSrc,
  onLabelSrc,
  found,
}: {
  n: number
  tier: CaptureTier
  /** 0＝附錄還沒翻出來；1＝附錄 B；2＝附錄 C */
  page: 0 | 1 | 2
  mask: number
  onToggle: (bit: number) => void
  labelSrc: boolean
  onLabelSrc: () => void
  found: { r1: boolean; r2: boolean }
}) {
  const t = sp5()
  const f = useMemo(() => capFacts(n), [n])
  const means = useMemo(() => appendixMeans(t), [t])
  const baseAuc = t.kestrel.auc
  const auc = t.ablation.find((a) => a.mask === mask)?.auc ?? baseAuc
  const delta = auc - baseAuc
  const [tab, setTab] = useState<1 | 2>(1)
  useEffect(() => {
    if (page > 0) setTab(page as 1 | 2)
  }, [page])
  /* 寫 R 的時候左欄會變窄：改成上下排，附錄還沒翻出來就先不佔位置 */
  const box = useRef<HTMLDivElement>(null)
  const [narrow, setNarrow] = useState(false)
  useLayoutEffect(() => {
    const el = box.current
    if (!el) return
    const measure = () => setNarrow(el.clientWidth < 620)
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  const wrap = narrow ? 'flex min-h-0 flex-1 flex-col' : 'contents'
  const appendixCue = page === 2 && tab === 2 && !(mask & 1) ? '撥掉欄位測試 AUC 變化' : undefined
  return (
    <div ref={box} className={narrow ? 'flex h-full min-h-0 flex-col gap-2' : 'grid h-full min-h-0 grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)] gap-3'} data-testid="ch5-model-lab" data-narrow={narrow ? 1 : 0}>
      <div className={narrow ? 'flex min-h-0 flex-[1.25] flex-col' : 'contents'}>
        <Frame
          title="驗證表"
          code={`抓到 ${n} 列`}
          right={
            <button
              className={`btn !px-2 !py-0.5 !text-[12px] ${labelSrc ? 'btn-on' : ''}`}
              onClick={() => {
                audio.uiTick()
                onLabelSrc()
              }}
              data-testid="ch5-more-cols"
            >
              {labelSrc ? '已顯示 label_src' : '更多欄位'}
            </button>
          }
        >
          <div className="flex h-full min-h-0 flex-col gap-2">
            <div className="min-h-0 flex-1">
              <CapTable n={n} tier={tier} found={found} labelSrc={labelSrc} compact={narrow} />
            </div>
            {found.r1 && (
              <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="shrink-0 border-l-2 border-[#A88759] bg-[#211817]/88 px-2.5 py-1.5 font-serif-tc text-[12.5px] leading-snug text-[#EFE6D8]" data-testid="ch5-obs1">
                {f.neg > 0 ? (
                  <>
                    一般旅客 <b className="font-mono">{f.neg}</b> 人裡，用過 GV-7 的是 <b className="font-mono">{f.neg_gv}</b>；情報員 <b className="font-mono">{f.pos}</b> 人裡是 <b className="font-mono">{f.pos_gv}</b>。
                  </>
                ) : (
                  <>
                    手上的 <b className="font-mono">{f.used}</b> 列全是情報員，一般旅客一個都沒有。
                  </>
                )}
              </motion.div>
            )}
            {found.r2 && (
              <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="shrink-0 space-y-1 bg-[#0A1016]/82 px-2.5 py-1.5" data-testid="ch5-obs2">
                <MiniBar label="只用 GV-7 筆數" value={f.r2_gv7} color={WINE} />
                <MiniBar label="只用一年出差次數" value={f.r2_trip} color="#5C6973" />
              </motion.div>
            )}
          </div>
        </Frame>
      </div>
      {!(narrow && page === 0) && (
        <div className={wrap}>
          <Frame
            title={page === 0 ? '附錄' : tab === 1 ? '附錄 B　特徵摘要' : '附錄 C　拿掉一欄重新計算'}
            code={page === 0 ? '' : '海爾的檔案'}
            right={appendixCue && !narrow ? <ActionCue text={appendixCue} /> : undefined}
            testid="ch5-appendix"
          >
            {page === 0 ? (
              <div className="flex h-full items-center justify-center font-serif-tc text-[13px] text-[#6F7E88]">米洛還在投影機的檔案裡翻。</div>
            ) : (
              <div className="flex h-full min-h-0 flex-col gap-2">
                <div className="flex shrink-0 items-center justify-between gap-2" role="tablist" aria-label="附錄">
                  <div className="flex gap-1">
                    {([1, 2] as const).map((k) => (
                      <button
                        key={k}
                        role="tab"
                        aria-selected={tab === k}
                        disabled={k === 2 && page < 2}
                        className={`px-2.5 py-[3px] font-serif-tc text-[12px] tracking-[0.08em] transition-colors disabled:opacity-40 ${tab === k ? 'border-b border-[#A88759] bg-[#1E2A35] text-[#EFE8DA]' : 'text-[#8FA1AB] hover:text-[#E4DFD4]'}`}
                        onClick={() => setTab(k)}
                        data-appendix-tab={k}
                      >
                        {k === 1 ? '附錄 B' : '附錄 C'}
                      </button>
                    ))}
                  </div>
                  {tab === 1 && !narrow && (
                    <div className="flex items-center gap-3 font-serif-tc text-[12px] text-[#9AABB4]">
                      <span className="flex items-center gap-1">
                        <span className="inline-block h-2 w-2 bg-[#6B2F2C]" />
                        情報員
                      </span>
                      <span className="flex items-center gap-1">
                        <span className="inline-block h-2 w-2 bg-[#5C6973]" />
                        一般旅客
                      </span>
                    </div>
                  )}
                </div>
                {tab === 1 ? (
                  <motion.div
                    key="b"
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="paper-sheet relative flex min-h-0 flex-1 flex-col overflow-hidden text-[#241E18] shadow-[0_14px_28px_rgba(0,0,0,0.58)]"
                    style={{
                      background: 'radial-gradient(88% 85% at 50% 48%, #E6DDD0 0%, #D9CFC0 78%, #C9BEA9 100%)',
                      boxShadow: 'inset 0 0 22px rgba(24,19,14,0.16), 0 14px 28px rgba(0,0,0,0.58)',
                    }}
                    data-testid="ch5-appendix-b"
                  >
                    {/* 頂部深海軍藍紅隼品牌識別帶（延續紅隼 Keynote 母片語彙） */}
                    <div className="flex shrink-0 items-center justify-between gap-2 bg-[#1B2833] px-3.5 py-1.5 text-[#DDD4C2]">
                      <div className="flex min-w-0 items-center gap-2">
                        <span className="inline-block h-[6px] w-[6px] shrink-0 bg-[#732B26]" aria-hidden />
                        <span className="truncate font-mono text-[11px] tracking-[0.18em] text-[#C2A274]">KESTREL · APPENDIX B</span>
                      </div>
                      <span className="shrink-0 font-mono text-[11px] tracking-[0.12em] text-[#9AABB4]">n = 600</span>
                    </div>
                    <div className={`relative flex min-h-0 flex-1 flex-col justify-between overflow-y-auto ${narrow ? 'px-3 py-2' : 'px-4 py-3'}`}>
                      {/* 紙面標題列 + 紅隼蠟封章（mix-blend-multiply）+ 暗酒紅細底線 */}
                      <div className="relative flex shrink-0 items-center justify-between gap-2 border-b border-[#1B2833]/28 pb-1.5">
                        <span className="pointer-events-none absolute bottom-0 left-0 h-[2px] w-[72px] bg-[#732B26]" aria-hidden />
                        <div>
                          <div className="font-serif-tc text-[13px] font-bold tracking-[0.14em] text-[#1B2833]">特徵精算明細表</div>
                          <div className="font-serif-tc text-[11.5px] text-[#5A5146]">情報員平均 ／ 一般旅客平均</div>
                        </div>
                        <div className="flex shrink-0 items-center gap-2">
                          <span className="hidden font-mono text-[11px] tracking-[0.14em] text-[#732B26] sm:inline">CONFIDENTIAL</span>
                          <Img
                            path={ART.kestrelSeal}
                            className="h-[30px] w-[30px] object-contain opacity-[0.82]"
                            style={{ mixBlendMode: 'multiply' }}
                          />
                        </div>
                      </div>
                      {/* 七列特徵：特別以暗酒紅徽章凸顯 GV-7 訂票筆數的極端落差，其餘六列降對比 */}
                      <div className="flex min-h-0 flex-1 flex-col justify-between py-1.5">
                        {means.map((m) => {
                          const peak = Math.max(m.agent, m.trav, 0.01)
                          const aPct = Math.max(m.agent > 0 ? 4 : 0, (m.agent / peak) * 100)
                          const tPct = Math.max(m.trav > 0 ? 4 : 0, (m.trav / peak) * 100)
                          const isGv7 = m.key === 'gv7_n'
                          return (
                            <div
                              key={m.key}
                              className={
                                isGv7
                                  ? `border-l-[3px] border-[#732B26] bg-[#732B26]/[0.09] px-2 ${narrow ? 'space-y-0.5 py-1' : 'space-y-1 py-1.5'}`
                                  : `border-b border-[#1B2833]/10 px-1.5 last:border-b-0 ${narrow ? 'space-y-0.5 py-0.5' : 'space-y-1 py-1'}`
                              }
                              data-feature={m.key}
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="flex min-w-0 items-center gap-1.5">
                                  <span className={`truncate font-serif-tc ${isGv7 ? 'text-[13px] font-bold text-[#732B26]' : 'text-[12.5px] font-medium text-[#2A3239]'}`}>
                                    {m.zh}
                                  </span>
                                  {isGv7 && !narrow && (
                                    <span className="shrink-0 border border-[#732B26]/70 bg-[#732B26] px-1.5 py-[1px] font-serif-tc text-[10.5px] tracking-[0.1em] text-[#EDE4D2]">
                                      極端落差
                                    </span>
                                  )}
                                </span>
                                <span className="shrink-0 font-mono text-[12.5px] tabular">
                                  <span className={isGv7 ? 'font-bold text-[#732B26]' : 'font-semibold text-[#5A3A36]'}>{m.agent.toFixed(2)}</span>
                                  <span className="mx-1.5 text-[#7A7268]">/</span>
                                  <span className={isGv7 ? 'font-bold text-[#1B2833]' : 'text-[#525E66]'}>{m.trav.toFixed(2)}</span>
                                </span>
                              </div>
                              <div className="grid grid-cols-2 gap-1.5" aria-hidden>
                                <div className={`bg-[#1B2833]/12 ${isGv7 ? 'h-[6px]' : 'h-[4px]'}`}>
                                  <div className="h-full" style={{ width: `${aPct}%`, background: isGv7 ? '#732B26' : '#855A55' }} />
                                </div>
                                <div className={`bg-[#1B2833]/12 ${isGv7 ? 'h-[6px]' : 'h-[4px]'}`}>
                                  <div className="h-full" style={{ width: `${tPct}%`, background: isGv7 ? '#3B4852' : '#738088' }} />
                                </div>
                              </div>
                            </div>
                          )
                        })}
                      </div>
                      <div className="mt-1 flex shrink-0 items-baseline justify-between border-t border-[#1B2833]/22 pt-1.5 font-mono text-[11.5px] text-[#5A5146]">
                        <span className="font-serif-tc">海爾簡報附錄 B・驗證集特徵摘要</span>
                        <span className="text-[#732B26]">DOC-K02</span>
                      </div>
                    </div>
                  </motion.div>
                ) : (
                  <motion.div
                    key="c"
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto"
                    data-testid="ch5-ablation"
                  >
                    {/* 紅隼機密技術附錄 C：深海軍藍副標帶 + 放大 AUC 對比儀表 */}
                    <div className="shrink-0 overflow-hidden bg-[#0A1016]/90 shadow-[inset_0_0_0_1px_rgba(168,135,89,0.24)]">
                      <div className="flex items-center justify-between gap-2 border-b-[1.5px] border-[#732B26]/80 bg-[#1B2833] px-3 py-1.5">
                        <span className="font-mono text-[11px] tracking-[0.16em] text-[#C2A274]">KESTREL · APPENDIX C</span>
                        <span className="font-serif-tc text-[11.5px] text-[#C9D0D4]">逐欄關閉 AUC 儀表</span>
                      </div>
                      <div className={narrow ? 'p-2.5' : 'p-3.5'}>
                        <div className="flex flex-wrap items-end justify-between gap-2">
                          <div>
                            <div className="font-serif-tc text-[12px] tracking-[0.12em] text-[#9AABB4]">紅隼還剩多準（AUC）</div>
                            <div className="mt-0.5 font-mono text-[11.5px] tabular text-[#8E9BA3]">
                              原始全欄 {f3(baseAuc)}
                              {mask !== 0 && (
                                <span className="ml-2 font-bold" style={{ color: auc < 0.8 ? '#D0837B' : '#C2A274' }}>
                                  {delta >= 0 ? `+${delta.toFixed(3)}` : delta.toFixed(3)}
                                </span>
                              )}
                            </div>
                          </div>
                          <motion.span
                            key={auc}
                            initial={{ scale: 1.1 }}
                            animate={{ scale: 1 }}
                            className={`font-mono font-bold leading-none tabular ${narrow ? 'text-[24px]' : 'text-[34px]'}`}
                            style={{ color: auc < 0.8 ? '#D0837B' : '#EFE8DA' }}
                            data-testid="ch5-ablation-auc"
                          >
                            {f3(auc)}
                          </motion.span>
                        </div>
                        {/* 刻度對比條（0.50 – 1.00，標註原始位置與 0.80 警戒線） */}
                        <div className="relative mt-2.5 h-[12px] shrink-0 bg-[#141D26] shadow-[inset_0_0_0_1px_rgba(47,64,75,0.65)]">
                          <motion.div
                            className="absolute inset-y-0 left-0"
                            style={{ background: auc < 0.8 ? '#732B26' : GREEN }}
                            animate={{ width: `${Math.max(0, Math.min(100, ((auc - 0.5) / 0.5) * 100))}%` }}
                          />
                          {/* 0.80 警戒刻度 */}
                          <span className="pointer-events-none absolute inset-y-[-2px] w-[1.5px] bg-[#A88759]/80" style={{ left: '60%' }} aria-hidden />
                          {/* 原始基準刻度 */}
                          <span
                            className="pointer-events-none absolute inset-y-[-3px] w-[2px] bg-[#DDD4C2]/80"
                            style={{ left: `${((baseAuc - 0.5) / 0.5) * 100}%` }}
                            aria-hidden
                          />
                        </div>
                        <div className="mt-1 flex items-center justify-between font-mono text-[11px] text-[#7F8E97]">
                          <span>0.50</span>
                          <span className="text-[#C2A274]">0.80 警戒</span>
                          <span>1.00</span>
                        </div>
                      </div>
                    </div>
                    <div className={`grid flex-1 content-start ${narrow ? 'grid-cols-1 gap-1.5' : 'grid-cols-2 gap-2'}`}>
                      {t.features.map((feat, j) => {
                        const on = !((mask >> j) & 1)
                        const isGv7 = feat === 'gv7_n'
                        return (
                          <button
                            key={feat}
                            className={`flex w-full items-center justify-between gap-2 border px-3 text-left transition-colors focus:outline-none focus-visible:ring-1 focus-visible:ring-[#A88759] ${narrow ? 'py-1.5' : 'py-2.5'} ${
                              on
                                ? isGv7
                                  ? 'border-[#A88759]/65 bg-[#19232D]/95 text-[#EFE8DA] hover:border-[#C2A274] hover:bg-[#1E2B37]'
                                  : 'border-[#3A4A56] bg-[#141E27]/92 text-[#E4DFD4] hover:border-[#A88759]/80 hover:bg-[#1C2833]'
                                : 'border-[#732B26]/65 bg-[#1B1315]/88 text-[#8E9BA3] hover:border-[#A88759]/70'
                            }`}
                            onClick={() => {
                              audio.uiTick()
                              onToggle(j)
                            }}
                            data-feature={feat}
                            data-on={on ? 1 : 0}
                            aria-pressed={on}
                          >
                            <span className="flex min-w-0 items-center gap-2">
                              <span className="relative inline-block h-[12px] w-[22px] shrink-0 rounded-full align-middle" style={{ background: on ? GREEN : '#3A4650' }} aria-hidden>
                                <span className="absolute top-[2px] h-[8px] w-[8px] rounded-full bg-[#E4DFD4] transition-all" style={{ left: on ? 12 : 2 }} />
                              </span>
                              <span className="truncate font-serif-tc text-[12.5px] leading-snug" style={{ textDecoration: on ? undefined : 'line-through', opacity: on ? 1 : 0.65 }}>
                                {means[j]?.zh ?? feat}
                              </span>
                            </span>
                            {!narrow && (
                              <span className={`shrink-0 font-serif-tc text-[12px] ${on ? 'text-[#7A9C88]' : 'text-[#C28A84]'}`}>
                                {on ? '納入' : '已移除'}
                              </span>
                            )}
                          </button>
                        )
                      })}
                    </div>
                  </motion.div>
                )}
              </div>
            )}
          </Frame>
        </div>
      )}
    </div>
  )
}
function MiniBar({ label, value, color }: { label: string; value: number; color: string }) {
  return (
    <div className="flex items-center gap-2">
      <span className="w-[112px] shrink-0 font-serif-tc text-[12px] text-[#B9C2C7]">{label}</span>
      <div className="relative h-[10px] flex-1 bg-[#0B1117]">
        <motion.div className="absolute inset-y-0 left-0" style={{ background: color }} initial={{ width: 0 }} animate={{ width: `${value * 100}%` }} transition={{ duration: 0.6 }} />
      </div>
      <span className="w-[48px] shrink-0 text-right font-mono text-[12px] tabular text-[#E4DFD4]">{value.toFixed(3)}</span>
    </div>
  )
}

/* ----------------------------------------------------------------- 場三：灰鷗的帳戶清單、公文、附件二、收文章 */
const GV7_SUBS = ['海關總署', '外交部', '農業部', '財政部', '交通部', '衛生部', '教育部', '內政部', '經濟部', '文化部', '環境部', '勞動部', '司法部']
export const ANNEX2 = ['訂位與開票', '改票與退票', '住宿訂房', '差旅報支匯出', '出差人資料維護', '常用行程範本', '月結帳單', '子帳權限設定', '舊紀錄匯入']
export type MemoStage = 'list' | 'memo' | 'stamp' | 'note'
export function GreyGullPanel({
  stage,
  picked,
  onPick,
  clipLifted,
  onLift,
  bottomNote,
}: {
  stage: MemoStage
  picked: boolean
  onPick: () => void
  clipLifted: boolean
  onLift: () => void
  bottomNote?: ReactNode
}) {
  const showMemo = stage !== 'list'
  useEffect(() => {
    if (stage !== 'stamp') return
    const id = window.setTimeout(() => audio.stampThud(), 450)
    return () => window.clearTimeout(id)
  }, [stage])
  const cue = !picked ? '點選第 14 列 BUD-04X' : showMemo && !clipLifted ? '可點左上迴紋針掀開附件二' : undefined
  return (
    <div className="grid h-full min-h-0 grid-cols-[minmax(0,0.82fr)_minmax(0,1.18fr)] gap-3 p-1" data-testid="ch5-doc20" data-stage={stage}>
      <Frame title="灰鷗商旅企業介面" code="GV-7" right={cue ? <ActionCue text={cue} /> : undefined}>
        <div className="flex h-full min-h-0 flex-col gap-2">
          <div className="shrink-0 bg-[#0A1016]/86 px-2.5 py-2 font-mono text-[12px] text-[#AEB8BF] shadow-[inset_0_0_0_1px_rgba(168,135,89,0.14)]" data-testid="ch5-gv7-subs">
            <div className="mb-1 flex items-baseline justify-between border-b border-[#2F404B]/60 pb-1 font-serif-tc text-[12px] tracking-[0.14em] text-[#8E9BA3]">
              <span>中央政府框架合約</span>
              <span className="font-mono text-[#C2A274]">子帳 14</span>
            </div>
            <div className={clipLifted ? 'grid grid-cols-2 gap-x-3 gap-y-[1px]' : 'space-y-[1px]'}>
              {GV7_SUBS.map((x, i) => (
                <div key={x} className="flex justify-between leading-tight">
                  <span className="text-[#63727B]">{String(i + 1).padStart(2, '0')}</span>
                  <span className="font-serif-tc">{x}</span>
                </div>
              ))}
            </div>
            <button
              className={`mt-1.5 flex w-full items-center justify-between border-l-[3px] px-2 py-1 text-left transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#A88759] disabled:cursor-default ${
                picked
                  ? 'border-[#8D3F3B] bg-[#6B2F2C]/82 text-[#F2E9DC]'
                  : 'border-[#A88759] bg-[#18222C] text-[#EFE8DA] hover:border-[#C2A274] hover:bg-[#6B2F2C]/45'
              }`}
              disabled={picked}
              onClick={() => {
                audio.uiTick()
                onPick()
              }}
              data-testid="ch5-bud04x"
            >
              <span>14</span>
              <span className="font-serif-tc font-bold">BUD-04X　掩護差旅・第四處</span>
            </button>
          </div>
          {/* 掀開迴紋針後，附件二的九條鋪在手繪撕邊紙（A87）上，不蓋公文與收文章 */}
          {clipLifted && (
            <motion.div
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, delay: 0.2 }}
              className="relative flex min-h-0 flex-1 flex-col overflow-hidden bg-transparent text-[#222A31]"
              data-testid="ch5-annex2-copy"
            >
              <Img
                path={ART.tornNote}
                className="pointer-events-none absolute inset-0 h-full w-full object-fill"
                style={{ filter: `${PAPER_FILTER} drop-shadow(0 12px 24px rgba(0,0,0,0.68))` }}
              />
              <div className="relative z-10 flex min-h-0 flex-1 flex-col justify-between pb-[7%] pl-[15%] pr-[14%] pt-[13%] font-serif-tc">
                <div className="border-b border-[#222A31]/25 pb-1 text-[13px] font-bold tracking-[0.2em] text-[#1D252C]">附件二　子帳功能</div>
                <ol className="mt-1.5 grid flex-1 grid-cols-1 content-between gap-y-0.5 text-[12px] leading-snug xl:text-[12.5px]">
                  {ANNEX2.map((x, i) => {
                    const ninth = i === 8
                    return (
                      <li
                        key={x}
                        className={
                          ninth
                            ? 'mt-0.5 border-l-2 border-[#6B2F2C] bg-[#6B2F2C]/[0.10] pl-2 font-bold text-[#6B2F2C]'
                            : 'text-[#262E36]'
                        }
                      >
                        第{['一', '二', '三', '四', '五', '六', '七', '八', '九'][i]}條　{x}
                      </li>
                    )
                  })}
                </ol>
              </div>
            </motion.div>
          )}
          {bottomNote && <div className="shrink-0 pt-0.5">{bottomNote}</div>}
        </div>
      </Frame>
      <div className="relative min-h-0 overflow-hidden bg-transparent">
        <AnimatePresence>
          {showMemo && (
            <motion.div key="memo" className="absolute inset-0 flex items-center justify-center p-2.5" initial={{ opacity: 0, y: 24, rotate: -2 }} animate={{ opacity: 1, y: 0, rotate: 0 }} transition={{ duration: 0.5 }}>
              <div className="relative h-full max-w-full" style={{ aspectRatio: '1086 / 1448' }}>
                {/* 附件二：夾在迴紋針後面；掀起來才看得到 */}
                <motion.div
                  className="absolute inset-[6%_4%_4%_8%] px-[9%] py-[8%] font-serif-tc text-[#242D35] shadow-[0_10px_24px_rgba(0,0,0,0.45)]"
                  style={{ background: '#CFC6B4', zIndex: 0 }}
                  animate={clipLifted ? { x: '56%', y: '3%', rotate: 4 } : { x: 0, y: 0, rotate: 0 }}
                  transition={{ type: 'spring', stiffness: 90, damping: 16 }}
                  data-testid="ch5-annex2"
                  data-open={clipLifted ? 1 : 0}
                >
                  <motion.div animate={{ opacity: clipLifted ? 0 : 1 }} transition={{ duration: 0.3 }}>
                    <div className="text-[13px] font-bold tracking-[0.2em]">附件二　子帳功能</div>
                    <ol className="mt-2 space-y-[3px] text-[12.5px] leading-snug">
                      {ANNEX2.map((x, i) => (
                        <li key={x} data-annex-item={i + 1}>
                          第{['一', '二', '三', '四', '五', '六', '七', '八', '九'][i]}條　{x}
                        </li>
                      ))}
                    </ol>
                  </motion.div>
                </motion.div>
                <Img path={ART.memo} className="absolute inset-0 h-full w-full object-contain" style={{ filter: `${PAPER_FILTER} drop-shadow(0 18px 34px rgba(0,0,0,0.68))` }} />
                <div className="absolute inset-[9%_12%_10%_11%] flex flex-col font-serif-tc text-[#242D35]">
                  <div className="flex items-baseline justify-between pb-1" style={{ boxShadow: '0 1px 0 rgba(36,45,53,0.3)' }}>
                    <span className="text-[16px] font-bold tracking-[0.3em]">預算室函</span>
                    <span className="font-mono text-[12px] text-[#6B2F2C]">DOC-20</span>
                  </div>
                  <div className="mt-2 text-[12px] text-[#4F5A62]">20XX 年 9 月 19 日</div>
                  <div className="mt-2 text-[13px] leading-[1.75]">主旨：各政府單位差旅訂位，併入灰鷗商旅中央政府框架合約帳戶 GV-7。</div>
                  <div className="mt-1 text-[13px] leading-[1.75]">說明：原三家旅行社服務費平均 9.0%，併入後 8.0%。</div>
                  <div className="mt-1 text-[13px] leading-[1.75]">附件：子帳功能一份（附件二）。</div>
                  <div className="mt-3 text-right text-[13px]">副預算官 漢娜・薩斯 決行</div>
                  <div className="mt-auto text-[12px] text-[#4F5A62]">收文：第四處 行政秘書</div>
                </div>
                {/* 收文章：章先壓下去，紅框再留在紙上 */}
                <AnimatePresence>
                  {(stage === 'stamp' || stage === 'note') && (
                    <>
                      <motion.div
                        key="stamp-tool"
                        className="pointer-events-none absolute right-[6%] top-[52%] w-[26%]"
                        initial={{ y: '-120%', opacity: 0 }}
                        animate={{ y: ['-120%', '0%', '-160%'], opacity: [0, 1, 0] }}
                        transition={{ duration: 1.1, times: [0, 0.45, 1] }}
                      >
                        <Img path={ART.stamp} className="w-full" />
                      </motion.div>
                      <motion.div
                        key="stamp-mark"
                        className="pointer-events-none absolute right-[8%] top-[66%] flex w-[34%] items-center justify-center"
                        style={{ aspectRatio: '537 / 305', rotate: -7 }}
                        initial={{ opacity: 0, scale: 1.3 }}
                        animate={{ opacity: 0.92, scale: 1 }}
                        transition={{ delay: 0.5, duration: 0.25 }}
                        data-testid="ch5-stamp"
                      >
                        <Img path={ART.mark} className="absolute inset-0 h-full w-full object-contain" />
                        <span className="absolute inset-x-0 top-[12%] flex h-[36%] items-center justify-center font-serif-tc text-[13px] font-bold tracking-[0.12em] text-[#6B2F2C]">9/22 收文</span>
                        <span className="absolute inset-x-0 bottom-[12%] flex h-[36%] items-center justify-center font-serif-tc text-[13px] font-bold tracking-[0.3em] text-[#6B2F2C]">歸檔</span>
                        <span className="sr-only">9/22 收文・歸檔</span>
                      </motion.div>
                    </>
                  )}
                </AnimatePresence>
                {/* 迴紋針：點了掀開附件二（不掀也照樣往下走） */}
                <button
                  className="absolute left-[3%] top-[1%] z-10 w-[17%] -rotate-12 transition-transform hover:-translate-y-1 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#A88759]"
                  onClick={() => {
                    audio.paperFlip()
                    onLift()
                  }}
                  aria-label={clipLifted ? '把附件二夾回去' : '掀開迴紋針，看後面的附件'}
                  data-testid="ch5-clip"
                  data-lifted={clipLifted ? 1 : 0}
                >
                  <Img path={ART.clip} className="w-full" />
                </button>
              </div>
              {/* 桌角復古紅印泥盒（A122b）作為實物桌面道具 */}
              <Img
                path={ART.inkpad}
                className="pointer-events-none absolute bottom-3 right-3 w-[82px] rotate-[6deg] lg:w-[110px]"
                style={{ filter: 'brightness(0.84) saturate(0.85) drop-shadow(0 12px 20px rgba(0,0,0,0.72))' }}
              />
            </motion.div>
          )}
        </AnimatePresence>
        {!showMemo && (
          <div className="absolute inset-0 flex items-center justify-center p-6">
            <div className="w-full max-w-[400px] bg-[#0C1218]/86 px-6 py-5 shadow-[inset_0_0_0_1px_rgba(168,135,89,0.26),0_18px_38px_rgba(0,0,0,0.65)]">
              <div className="flex items-baseline justify-between border-b border-[#2F404B]/70 pb-2">
                <span className="font-serif-tc text-[14px] font-bold tracking-[0.2em] text-[#E4DFD4]">灰鷗企業帳戶檢索</span>
                <span className="font-mono text-[12.5px] text-[#C2A274]">GV-7</span>
              </div>
              <div className="mt-3 grid grid-cols-2 gap-3 font-serif-tc text-[12.5px]">
                <div className="bg-[#121B23]/85 px-3 py-2">
                  <div className="text-[12px] text-[#8E9BA3]">框架代碼</div>
                  <div className="mt-0.5 font-mono text-[15px] text-[#EFE8DA]">GV-7</div>
                </div>
                <div className="bg-[#121B23]/85 px-3 py-2">
                  <div className="text-[12px] text-[#8E9BA3]">掛帳子帳數</div>
                  <div className="mt-0.5 font-mono text-[15px] text-[#EFE8DA]">14 處</div>
                </div>
              </div>
              <div className="mt-3.5 border-l-2 border-[#A88759] pl-3 font-serif-tc text-[13px] leading-relaxed text-[#C2B39B]">
                請從左側清單檢視並點選第四處子帳，調閱歸檔的預算室公文。
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

/* ----------------------------------------------------------------- 場三：港區的點陣與三疊紙 */
export function RegionCard({ revealed, stacks, onStack, picked }: { revealed: boolean; stacks?: boolean; onStack?: (id: 'good' | '093' | '119') => void; picked?: string | null }) {
  const t = sp5()
  const dots = t.region_gv7
  const box = useRef<HTMLDivElement>(null)
  const [narrow, setNarrow] = useState(false)
  useLayoutEffect(() => {
    const el = box.current
    if (!el) return
    const measure = () => setNarrow(el.clientWidth < 560)
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  const flagged = t.region.flagged
  const oursPct = ((t.region.flag_ours / flagged) * 100).toFixed(1)
  const civilPct = ((t.region.flag_civil / flagged) * 100).toFixed(1)
  const unflagged = t.region.holders - flagged
  const showStacks = !!(stacks && onStack)
  const STACK_ITEMS: { id: 'good' | '093' | '119'; label: string; stat: string; img: string; dark?: boolean }[] = [
    { id: 'good', label: '被紅隼點名的 113 人', stat: '39 / 113', img: ART.memo },
    { id: '093', label: '簡報：準確率 93%', stat: '93%', img: ART.kestrelCover, dark: true },
    { id: '119', label: '用過 GV-7 的 119 人', stat: '39 / 119', img: ART.kestrelStack },
  ]
  return (
    <Frame
      title="港區兩年內用 GV-7 訂過票的人"
      code={`${t.region.holders} 人`}
      right={showStacks && !picked ? <ActionCue text="推一疊給賴納" /> : undefined}
      testid="ch5-region"
      className="bg-[#0C1218]/72"
    >
      <div ref={box} className="flex h-full min-h-0 flex-col gap-3">
        {/* 上半部（約 42%）：單一暗底戰情框 — 左 119 人圓點矩陣、右四行數字對照 */}
        <div
          className={`grid min-h-0 bg-[#0A1016]/86 shadow-[inset_0_0_0_1px_rgba(168,135,89,0.20)] ${
            showStacks ? 'flex-[0.42]' : 'flex-1'
          } ${narrow ? 'grid-cols-1 content-center gap-3 p-3' : 'grid-cols-[minmax(0,1.35fr)_minmax(0,0.85fr)] items-center gap-6 px-5 py-4'}`}
        >
          <div className="flex items-center justify-center">
            <div className={`grid w-full max-w-[520px] grid-cols-[repeat(17,minmax(0,1fr))] ${narrow ? 'gap-[4px]' : 'gap-[6px]'}`}>
              {dots.map((d, i) => {
                const ours = d[0] === 'ours'
                const isFlagged = d[2] === 1
                const color = !revealed ? '#3A4650' : isFlagged ? (ours ? WINE_DOT : AMBER) : '#46535C'
                return (
                  <motion.div
                    key={i}
                    className="aspect-square rounded-full"
                    style={{
                      background: color,
                      boxShadow: revealed && isFlagged ? `0 0 0 1px ${ours ? 'rgba(181,91,84,0.65)' : 'rgba(194,152,102,0.55)'}` : undefined,
                    }}
                    animate={{ scale: revealed && isFlagged ? [1, 1.2, 1] : 1 }}
                    transition={{ delay: revealed ? (i % 17) * 0.02 : 0 }}
                    data-group={d[0]}
                    data-flag={d[2]}
                  />
                )
              })}
            </div>
          </div>
          <div className="flex flex-col justify-center divide-y divide-[#2A3842]/70 font-serif-tc text-[13px]">
            <div className="flex items-baseline justify-between py-2">
              <span className="text-[#9AABB4]">被點名</span>
              <span className="font-mono text-[20px] font-bold tabular text-[#EFE8DA]">{revealed ? flagged : '?'}</span>
            </div>
            <div className="flex items-baseline justify-between py-2">
              <span className="flex items-center gap-2 text-[#D8D0C3]">
                <span className="inline-block h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: WINE_DOT }} />
                我方情報員
              </span>
              <span className="font-mono text-[18px] font-bold tabular text-[#EFE8DA]">
                {revealed ? (
                  <>
                    {t.region.flag_ours}
                    <span className="ml-1.5 text-[12.5px] font-normal text-[#C2A274]">（{oursPct}%）</span>
                  </>
                ) : (
                  t.region.ours_hold
                )}
              </span>
            </div>
            <div className="flex items-baseline justify-between py-2">
              <span className="flex items-center gap-2 text-[#B9C2C7]">
                <span className="inline-block h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: AMBER }} />
                其他政府公務員
              </span>
              <span className="font-mono text-[18px] font-bold tabular text-[#EFE8DA]">
                {revealed ? (
                  <>
                    {t.region.flag_civil}
                    <span className="ml-1.5 text-[12.5px] font-normal text-[#9AABB4]">（{civilPct}%）</span>
                  </>
                ) : (
                  t.region.civil_hold
                )}
              </span>
            </div>
            <div className="flex items-baseline justify-between py-2">
              <span className="flex items-center gap-2 text-[#8E9BA3]">
                <span className="inline-block h-2.5 w-2.5 shrink-0 rounded-full bg-[#46535C]" />
                未達門檻
              </span>
              <span className="font-mono text-[16px] tabular text-[#9AABB4]">{revealed ? unflagged : '—'}</span>
            </div>
          </div>
        </div>

        {/* 下半部（約 58%）：推一疊給賴納 — 三張真實手繪紙疊 PNG */}
        {showStacks && (
          <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="flex min-h-0 flex-[0.58] flex-col gap-2" data-testid="ch5-stacks">
            <div className="shrink-0 font-serif-tc text-[13px] tracking-[0.22em] text-[#C2A274]">推一疊給賴納</div>
            <div className="grid min-h-0 flex-1 grid-cols-3 gap-5 pb-1 pt-2">
              {STACK_ITEMS.map((item) => (
                <motion.button
                  key={item.id}
                  className="group relative flex h-full min-h-0 flex-col items-center justify-center focus:outline-none focus-visible:ring-2 focus-visible:ring-[#A88759] disabled:cursor-default"
                  disabled={!!picked}
                  whileHover={picked ? undefined : { y: -10 }}
                  animate={picked === item.id ? { y: -48, opacity: 0.18 } : {}}
                  transition={{ type: 'spring', stiffness: 220, damping: 20 }}
                  onClick={() => {
                    audio.paperFlip()
                    onStack(item.id)
                  }}
                  data-stack={item.id}
                >
                  <div className="relative h-full max-h-full max-w-full" style={{ aspectRatio: '1086 / 1448' }}>
                    <Img
                      path={item.img}
                      className="h-full w-full object-contain transition-[filter] duration-200"
                      style={{
                        filter: item.dark
                          ? 'brightness(0.94) drop-shadow(0 18px 28px rgba(0,0,0,0.72))'
                          : `${PAPER_FILTER} drop-shadow(0 18px 28px rgba(0,0,0,0.70))`,
                      }}
                    />
                    <div
                      className={`pointer-events-none absolute inset-x-[12%] flex flex-col items-center text-center ${
                        item.dark ? 'bottom-[15%] top-[44%] justify-center' : 'inset-y-[18%] justify-center'
                      }`}
                    >
                      <span
                        className={`font-serif-tc text-[14px] font-bold leading-snug tracking-[0.06em] ${
                          item.dark ? 'text-[#E4DFD4]' : 'text-[#222A31]'
                        }`}
                      >
                        {item.label}
                      </span>
                      <span
                        className={`mt-2 whitespace-nowrap font-mono text-[20px] font-bold leading-none tabular xl:text-[30px] ${
                          item.dark ? 'text-[#C2A274]' : 'text-[#6B2F2C]'
                        }`}
                      >
                        {item.stat}
                      </span>
                    </div>
                  </div>
                </motion.button>
              ))}
            </div>
          </motion.div>
        )}
      </div>
    </Frame>
  )
}

/* ----------------------------------------------------------------- 場四：窗外那台車（甲：線索疊在圖上） */
export type Clue = 'cam' | 'log' | 'ask'
export const CLUE_ZH: Record<Clue, { title: string; body: string }> = {
  cam: { title: '街口攝影機', body: '02:10 停進那個位置，到現在輪胎一下都沒動過。' },
  log: { title: '昨晚的紀錄', body: '灰車、黑車昨晚一路都在追；羅許的人在船上從頭站到尾。這台不是灰車，也不是黑車。' },
  ask: { title: '請奧斯卡自己看', body: '木盒火柴；車頭對著前門；後巷沒人在看。' },
}
export type CarPlate = 'il_sp5_06_laundry_window' | 'il_sp5_03_car_outside' | 'il_sp5_05_night_shift' | 'il_sp5_04_canal_umbrella'
const PLATE_TAG: Record<CarPlate, string> = {
  il_sp5_06_laundry_window: '白鴿洗衣店・二樓窗邊',
  il_sp5_03_car_outside: '二樓窗口・對街',
  il_sp5_05_night_shift: '一樓投幣洗衣店',
  il_sp5_04_canal_umbrella: '運河步道',
}
export function CarScenePanel({
  plate,
  clues,
  canBuy,
  onClue,
  judge,
  onJudge,
  verdict,
  dark,
  matchbox,
  rocheNoticed,
}: {
  plate: CarPlate
  clues: Clue[]
  canBuy: boolean
  onClue: (c: Clue) => void
  judge: boolean
  onJudge: (v: 'GUARD' | 'HUNT') => void
  verdict: 'GUARD' | 'HUNT' | null
  dark: boolean
  matchbox: boolean
  rocheNoticed: boolean
}) {
  const street = plate === 'il_sp5_03_car_outside'
  const dropRef = useRef<HTMLDivElement>(null)
  const [cam, setCam] = useState('02:10')
  useEffect(() => {
    if (!clues.includes('cam')) return
    let m = 10
    const id = window.setInterval(() => {
      m = m >= 50 ? 10 : m + 1
      setCam(`02:${String(m).padStart(2, '0')}`)
    }, 160)
    return () => window.clearInterval(id)
  }, [clues])
  const dropped = (v: 'GUARD' | 'HUNT', pt: { x: number; y: number }) => {
    const r = dropRef.current?.getBoundingClientRect()
    if (r && pt.x >= r.left && pt.x <= r.right && pt.y >= r.top && pt.y <= r.bottom) onJudge(v)
  }
  return (
    <div className="flex h-full min-h-0 flex-col gap-2" data-testid="ch5-car-watch" data-plate={plate}>
      <div className="relative min-h-0 flex-1 overflow-hidden bg-[#0D141A]">
        <Cover ratio={1672 / 941}>
          <AnimatePresence>
            <motion.div key={plate} className="absolute inset-0" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.6 }}>
              <Ch5Plate id={plate as Ch5PlateId} rain={plate === 'il_sp5_05_night_shift' ? 'none' : 'normal'} className="absolute inset-0" />
            </motion.div>
          </AnimatePresence>
          {street && (
            <>
              {/* 關燈：窗框的暖光暗掉，街口多一對車燈 */}
              <motion.div className="pointer-events-none absolute inset-0" animate={{ background: dark ? 'rgba(6,9,12,0.55)' : 'rgba(6,9,12,0)' }} transition={{ duration: 0.8 }} />
              <AnimatePresence>
                {dark && (
                  <motion.div key="lights" className="pointer-events-none absolute left-[84%] top-[40%] flex gap-[1.2%]" initial={{ opacity: 0, x: 30 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.6, duration: 1.2 }} data-testid="ch5-second-car">
                    <span className="h-[10px] w-[10px] rounded-full bg-[#F5E6B8] shadow-[0_0_24px_10px_rgba(245,230,184,0.55)]" />
                    <span className="h-[10px] w-[10px] rounded-full bg-[#F5E6B8] shadow-[0_0_24px_10px_rgba(245,230,184,0.55)]" />
                  </motion.div>
                )}
              </AnimatePresence>
              {/* 請奧斯卡自己看：克制啞光舊黃銅菱形錨點＋細折線＋深底小標籤（比照 CH4 人物標記） */}
              {clues.includes('ask') &&
                (
                  [
                    ['58%', '36%', '駕駛座的火光', 'right'],
                    ['61%', '54%', '車頭對著前門', 'right'],
                    ['33%', '27%', '後巷沒人看', 'right'],
                  ] as const
                ).map(([x, y, label, dir], i) => (
                  <motion.div
                    key={label}
                    className="pointer-events-none absolute"
                    style={{ left: x, top: y }}
                    initial={{ opacity: 0, y: 4 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: i * 0.2, duration: 0.35 }}
                    data-ask-mark={i}
                  >
                    {/* 啞光黃銅菱形錨點 */}
                    <span
                      className="absolute -left-[4.5px] -top-[4.5px] h-[9px] w-[9px] rotate-45 border-[1.25px] border-[#C2A274] bg-[#0C131A]"
                      style={{ boxShadow: '0 0 0 3px rgba(12,19,26,0.55)' }}
                    />
                    {/* 1.25px 細折線 */}
                    <svg
                      width="34"
                      height="20"
                      viewBox="0 0 34 20"
                      className="absolute overflow-visible"
                      style={dir === 'right' ? { left: 4, top: -15 } : { left: -38, top: -15 }}
                      aria-hidden
                    >
                      {dir === 'right' ? (
                        <polyline points="0,15 11,4 32,4" fill="none" stroke="#A88759" strokeWidth="1.25" />
                      ) : (
                        <polyline points="34,15 23,4 2,4" fill="none" stroke="#A88759" strokeWidth="1.25" />
                      )}
                    </svg>
                    {/* 深海鐵藍情報標籤 */}
                    <span
                      className="absolute whitespace-nowrap border border-[#A88759]/50 bg-[#0B1218]/92 px-2 py-[2px] font-serif-tc text-[12px] tracking-[0.08em] text-[#DDD4C2] shadow-[0_6px_16px_rgba(0,0,0,0.68)]"
                      style={dir === 'right' ? { left: 36, top: -22 } : { right: 36, top: -22 }}
                    >
                      {label}
                    </span>
                  </motion.div>
                ))}
              {/* 判斷：檔案標籤貼在車旁（右上窗格，避開線索標註） */}
              <div ref={dropRef} className="absolute left-[42%] top-[28%] h-[34%] w-[30%]" style={{ boxShadow: judge ? 'inset 0 0 0 1px rgba(168,135,89,0.52)' : undefined }} data-testid="ch5-car-drop" />
              <AnimatePresence>
                {verdict && (
                  <motion.div
                    key="verdict"
                    className="absolute left-[73%] top-[16%] min-w-[108px] border border-[#A88759]/65 border-l-[3px] border-l-[#C2A274] bg-[#101820]/95 px-3 py-1.5 text-center font-serif-tc text-[13.5px] font-bold tracking-[0.14em] text-[#E6DEC9] shadow-[0_12px_24px_rgba(0,0,0,0.72)]"
                    style={{ rotate: -2 }}
                    initial={{ opacity: 0, scale: 1.18 }}
                    animate={{ opacity: 1, scale: 1 }}
                    data-testid="ch5-verdict-note"
                  >
                    {verdict === 'GUARD' ? '來看著他' : '來抓他'}
                  </motion.div>
                )}
              </AnimatePresence>
            </>
          )}
        </Cover>
        {/* 街口攝影機：黑白監視畫面 */}
        <AnimatePresence>
          {street && clues.includes('cam') && (
            <motion.div key="cam" className="absolute left-3 top-10 w-[30%] overflow-hidden bg-black shadow-[0_8px_20px_rgba(0,0,0,0.6)]" initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} data-testid="ch5-clue-cam">
              <div className="relative aspect-[16/10]">
                <Ch5Plate id="il_sp5_03_car_outside" rain="none" className="absolute inset-0 grayscale contrast-125" position="55% 45%" />
                <div className="absolute inset-0" style={{ background: 'repeating-linear-gradient(0deg, rgba(0,0,0,0.22) 0 2px, transparent 2px 4px)' }} />
                <span className="absolute left-1.5 top-1 font-mono text-[12px] text-[#E4F0E8]">街口 CAM-3</span>
                <span className="absolute bottom-1 right-1.5 font-mono text-[13px] text-[#E4F0E8]" data-testid="ch5-cam-clock">
                  {cam}
                </span>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
        {/* 昨晚的紀錄：深海鐵藍半透毛玻璃情報對照卡 */}
        <AnimatePresence>
          {street && clues.includes('log') && (
            <motion.div
              key="log"
              className="absolute bottom-3 right-3 w-[36%] bg-[#0C131A]/92 p-2 shadow-[0_12px_28px_rgba(0,0,0,0.72)] backdrop-blur-[4px]"
              style={{ boxShadow: 'inset 0 0 0 1px rgba(168,135,89,0.45), 0 12px 28px rgba(0,0,0,0.72)' }}
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              data-testid="ch5-clue-log"
            >
              <div className="mb-1.5 flex items-baseline justify-between border-b border-[#A88759]/25 pb-1">
                <span className="font-serif-tc text-[11.5px] tracking-[0.14em] text-[#C2A274]">昨晚軌跡對照</span>
                <span className="font-mono text-[10.5px] text-[#7F8E97]">INTEL-04</span>
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                <div className="relative aspect-[4/3] overflow-hidden border border-[#A88759]/28 bg-[#121B23]">
                  <Img path={ART.harbourMap} className="absolute inset-0 h-full w-full object-cover" style={{ filter: 'saturate(0.75) brightness(0.84)' }} />
                  <svg viewBox="0 0 100 75" className="absolute inset-0 h-full w-full" aria-hidden>
                    <path d="M8 62 C 24 50, 30 30, 52 34 S 80 18, 92 12" fill="none" stroke="#C2A274" strokeWidth="2" strokeDasharray="4 2" />
                    <path d="M10 18 C 30 26, 40 50, 62 48 S 84 60, 94 66" fill="none" stroke="#182028" strokeWidth="2.2" strokeDasharray="4 2" />
                  </svg>
                </div>
                <div className="relative aspect-[4/3] overflow-hidden border border-[#A88759]/28 bg-[#121B23]">
                  <Img path={ART.cutaway} className="absolute inset-0 h-full w-full object-cover" style={{ filter: 'saturate(0.75) brightness(0.84)' }} />
                  {[22, 46, 70].map((x) => (
                    <span key={x} className="absolute top-[52%] h-[7px] w-[7px] rounded-full bg-[#8D3834] shadow-[0_0_0_1px_#DDD4C2]" style={{ left: `${x}%` }} />
                  ))}
                </div>
              </div>
              <div className="mt-1.5 grid grid-cols-2 gap-1.5 font-serif-tc text-[11.5px] text-[#D6CEBE]">
                <span className="truncate">灰車、黑車一路在動</span>
                <span className="truncate text-right text-[#C2B39B]">羅許的人沒動</span>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
        <div className="absolute left-3 top-2 bg-[#0D141A]/85 px-2.5 py-1 font-serif-tc text-[12.5px] tracking-[0.2em] text-[#E4DFD4]">{PLATE_TAG[plate]}</div>
        {street && judge && !matchbox && (
          <div className="absolute right-3 top-2 bg-[#0D141A]/86 px-2.5 py-1 shadow-[inset_0_0_0_1px_rgba(168,135,89,0.28)]">
            <ActionCue text="調閱下方線索，再貼判斷便條" />
          </div>
        )}
        {/* 火柴盒：從圖底下推上來 */}
        <AnimatePresence>
          {matchbox && (
            <motion.div key="match" className="absolute inset-x-0 bottom-0 h-[62%] overflow-hidden shadow-[0_-12px_30px_rgba(0,0,0,0.6)]" initial={{ y: '100%' }} animate={{ y: 0 }} exit={{ y: '100%' }} transition={{ type: 'spring', stiffness: 80, damping: 18 }} data-testid="ch5-matchbox">
              <Img path={ART.matchbox} className="absolute inset-0 h-full w-full object-cover" />
            </motion.div>
          )}
        </AnimatePresence>
      </div>
      {street && !matchbox && (
        <div className="grid shrink-0 grid-cols-3 gap-2">
          {(['cam', 'log', 'ask'] as Clue[]).map((k) => {
            const got = clues.includes(k)
            const ready = !got && canBuy
            return (
              <button
                key={k}
                className={`flex flex-col items-start border px-3 py-2 text-left transition-colors focus:outline-none focus-visible:ring-1 focus-visible:ring-[#A88759] disabled:cursor-default ${
                  got
                    ? 'border-[#2B3943]/70 bg-[#0D141B]/82 text-[#9AABB4]'
                    : ready
                      ? 'border-[#2F404B] border-l-[3px] border-l-[#A88759] bg-[#141D26]/94 text-[#EFE8DA] hover:border-[#C2A274] hover:bg-[#1C2833]'
                      : 'border-[#2F404B]/60 bg-[#121A22]/70 text-[#8E9BA3] opacity-55'
                }`}
                disabled={got || !canBuy}
                onClick={() => {
                  audio.uiTick()
                  onClue(k)
                }}
                data-intel={k}
                data-got={got ? 1 : 0}
              >
                <div className="flex w-full items-baseline justify-between gap-2">
                  <span className="font-serif-tc text-[13px] font-bold tracking-[0.12em]">{CLUE_ZH[k].title}</span>
                  {ready && <span className="shrink-0 font-serif-tc text-[12px] text-[#C2A274]">調閱 ▸</span>}
                  {got && <span className="shrink-0 font-serif-tc text-[12px] text-[#6F7E88]">已歸檔</span>}
                </div>
                {got && <div className="mt-1 font-serif-tc text-[12px] leading-snug text-[#B9C2C7]">{CLUE_ZH[k].body}</div>}
                {got && k === 'log' && rocheNoticed && (
                  <div className="mt-1 bg-[#3E6B53]/35 px-1.5 py-0.5 font-serif-tc text-[12px] text-[#DCE8E0]" data-testid="ch5-roche-note">
                    昨晚妳就注意到了：羅許的人整晚沒動。
                  </div>
                )}
              </button>
            )
          })}
        </div>
      )}
      {judge && (
        <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className="flex shrink-0 flex-wrap items-center gap-3" data-testid="ch5-classify">
          <span className="font-serif-tc text-[12.5px] text-[#C2A274]">拖一張貼到車旁，或直接點：</span>
          {(
            [
              ['GUARD', '來看著他', 'TAG-G'],
              ['HUNT', '來抓他', 'TAG-H'],
            ] as const
          ).map(([v, label, code]) => (
            <motion.button
              key={v}
              drag
              dragSnapToOrigin
              dragMomentum={false}
              onDragEnd={(_, info) => dropped(v, info.point)}
              whileHover={{ y: -2 }}
              whileDrag={{ scale: 1.06, zIndex: 50 }}
              className="group flex cursor-grab items-center gap-2.5 border border-[#A88759]/55 border-l-[3px] border-l-[#C2A274] bg-[#141E28] px-3 py-1.5 text-left text-[#E4DFD4] shadow-[0_8px_18px_rgba(0,0,0,0.58)] transition-colors hover:border-[#C2A274] hover:bg-[#1B2833] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#A88759] active:cursor-grabbing"
              style={{ rotate: v === 'GUARD' ? -0.8 : 0.8 }}
              onClick={() => onJudge(v)}
              data-classify={v}
            >
              {/* 六點實物握把紋理 */}
              <span className="grid grid-cols-2 gap-[2.5px] opacity-55 group-hover:opacity-90" aria-hidden>
                {Array.from({ length: 6 }, (_, idx) => (
                  <span key={idx} className="h-[2.5px] w-[2.5px] rounded-full bg-[#C2A274]" />
                ))}
              </span>
              <span className="font-serif-tc text-[13.5px] font-bold tracking-[0.12em]">{label}</span>
              <span className="font-mono text-[10.5px] tracking-[0.1em] text-[#8E9BA3]">{code}</span>
            </motion.button>
          ))}
        </motion.div>
      )}
    </div>
  )
}

/* ----------------------------------------------------------------- 場五：2304 室、邀請卡、紀錄單、袖扣鏡頭、筆記本 */
const CALL_ZH: Record<HandLog['call'], string> = { UP: '喊漲', DOWN: '喊退', TIE: '喊平潮' }
const RESULT_ZH: Record<HandLog['result'], string> = { W: '奧斯卡贏', L: '夫人贏', T: '平潮，輸一半' }
export type BluePhase = 'room' | 'fink' | 'desk'
/** 芬克的筆記本：鋼筆一行一行寫 */
export interface NoteLine {
  text: string
  key: string
}
export function InviteCard({ small = false, className = '' }: { small?: boolean; className?: string }) {
  return (
    <div
      className={`paper-sheet relative overflow-hidden text-[#222930] ${small ? 'px-3.5 py-2.5' : 'px-6 py-5'} ${className}`}
      style={{
        background: 'linear-gradient(156deg, #E5DEC9 0%, #DCD2BC 52%, #CEC2A9 100%)',
        boxShadow: 'inset 0 0 24px rgba(34,26,18,0.16), 0 0 0 1px rgba(168,135,89,0.55), 0 18px 36px rgba(0,0,0,0.68)',
      }}
      data-testid="ch5-invite"
    >
      {/* 極淡紙纖維噪點 */}
      <div
        className="pointer-events-none absolute inset-0 opacity-[0.045]"
        style={{
          backgroundImage:
            "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='140' height='140'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.9' numOctaves='2' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E\")",
        }}
        aria-hidden
      />
      {/* 降飽和海事船錨極淡壓紋（唯讀重用 ch3_card_anchor.webp） */}
      <div className="pointer-events-none absolute inset-0 flex items-center justify-center overflow-hidden" aria-hidden>
        <Img
          path={ART.anchorCard}
          className={`${small ? 'h-[82%]' : 'h-[86%]'} w-auto object-contain opacity-[0.08]`}
          style={{ filter: 'grayscale(1) contrast(1.15)', mixBlendMode: 'multiply' }}
        />
      </div>
      {/* 內縮 5px 啞光舊黃銅細線框＋四角折線飾 */}
      <div
        className={`pointer-events-none absolute ${small ? 'inset-[4px]' : 'inset-[5px]'}`}
        style={{ border: '1px solid rgba(168,135,89,0.38)' }}
        aria-hidden
      >
        <span className="absolute -left-[1px] -top-[1px] h-[7px] w-[7px] border-l-[1.5px] border-t-[1.5px] border-[#A88759]/80" />
        <span className="absolute -right-[1px] -top-[1px] h-[7px] w-[7px] border-r-[1.5px] border-t-[1.5px] border-[#A88759]/80" />
        <span className="absolute -bottom-[1px] -left-[1px] h-[7px] w-[7px] border-b-[1.5px] border-l-[1.5px] border-[#A88759]/80" />
        <span className="absolute -bottom-[1px] -right-[1px] h-[7px] w-[7px] border-b-[1.5px] border-r-[1.5px] border-[#A88759]/80" />
      </div>
      <div className="relative z-10">
        {/* 抬頭微印＋右上暗酒紅壓印檔號章 DOC-13 */}
        <div className="flex items-center justify-between gap-2">
          <span className={`font-mono uppercase text-[#6D5A41] ${small ? 'text-[9.5px] tracking-[0.16em]' : 'text-[10.5px] tracking-[0.22em]'}`}>
            M.V. MERIDIAN · CAPTAIN&apos;S TABLE
          </span>
          <span
            className={`shrink-0 border border-[#6B2F2C]/65 bg-[#6B2F2C]/[0.06] font-mono font-semibold text-[#6B2F2C] ${
              small ? 'px-1.5 py-0 text-[10.5px] tracking-[0.12em]' : 'px-2 py-[1px] text-[11.5px] tracking-[0.14em]'
            }`}
          >
            DOC-13
          </span>
        </div>
        <div className={`border-b border-[#A88759]/45 pb-1 ${small ? 'mt-1' : 'mt-2 pb-1.5'}`}>
          <span className={`font-serif-tc font-bold tracking-[0.28em] text-[#1D242B] ${small ? 'text-[14px]' : 'text-[20px]'}`}>船長晚宴</span>
        </div>
        <div className={`font-serif-tc leading-relaxed text-[#283038] ${small ? 'mt-1.5 text-[12px]' : 'mt-3 text-[14.5px]'}`}>
          敬請林德先生光臨。星期日晚上九點，子午線號船長餐廳。
        </div>
        <div className={`text-right font-serif-tc italic text-[#5B473C] ${small ? 'mt-1.5 text-[11.5px]' : 'mt-3.5 text-[13.5px]'}`}>
          船東 卡西米爾・羅許 敬邀
        </div>
      </div>
    </div>
  )
}
export function BlueDeskPanel({
  phase,
  replay,
  sheet,
  video,
  onVideo,
  solved,
  notebook,
  writing,
  turning,
  closed,
}: {
  phase: BluePhase
  replay: Ch5Replay
  sheet: boolean
  video: boolean
  onVideo: (hand: number) => void
  solved: boolean
  notebook: NoteLine[] | null
  writing: boolean
  turning: boolean
  closed?: boolean
}) {
  const noLog = replay.origin === 'demo-fallback'
  const f = useMemo(() => blueFacts(replay.data.blue), [replay])
  const order = useMemo(() => {
    const hs = replay.data.blue
    return noLog ? hs : [...hs.filter((h) => h.kept), ...hs.filter((h) => !h.kept)]
  }, [replay, noLog])
  const [cell, setCell] = useState<number | null>(null)
  const room = phase !== 'desk'
  const showNotebook = !!(notebook && (notebook.length > 0 || writing || turning))
  return (
    <div className="relative h-full min-h-0 overflow-hidden bg-[#0B0F14]" data-testid="ch5-blue-room" data-phase={phase} data-origin={replay.origin}>
      {/* 2304 室全景 → 推近中間那張大桌 */}
      <motion.div className="absolute inset-0" animate={room ? { scale: 1, x: '0%', y: '0%', filter: 'brightness(0.95)' } : { scale: 2.3, x: '-14%', y: '-38%', filter: 'brightness(0.42) saturate(0.8)' }} transition={{ duration: 1.4, ease: [0.4, 0, 0.2, 1] }} style={{ transformOrigin: '50% 50%' }}>
        <Cover ratio={16 / 9}>
          <Img path={ART.office} className="absolute inset-0 h-full w-full object-cover" />
          {/* 電梯門上方的燈 */}
          <motion.span className="absolute left-[93.2%] top-[73%] h-[1.1%] w-[2.2%] rounded-full bg-[#F0A24B]" animate={{ opacity: phase === 'room' ? [0.3, 1, 0.3] : 0.25 }} transition={{ repeat: phase === 'room' ? Infinity : 0, duration: 1.2 }} style={{ boxShadow: '0 0 14px 6px rgba(240,162,75,0.6)' }} data-testid="ch5-lift-light" />
          {/* 芬克進門：門側極淡冷雨霧暗角過場（去粗糙幾何色塊，保留掛鉤） */}
          {phase !== 'room' && (
            <motion.div
              className="pointer-events-none absolute inset-y-0 right-0 w-[20%]"
              style={{ background: 'linear-gradient(270deg, rgba(12,20,28,0.62) 0%, rgba(16,28,38,0.22) 52%, transparent 100%)' }}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.9 }}
              data-testid="ch5-raincoat"
            />
          )}
        </Cover>
      </motion.div>
      <AnimatePresence>
        {!room && (
          <motion.div key="desk" className="absolute inset-0 grid grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] gap-3 p-3" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.9, duration: 0.6 }}>
            {/* 左：精緻 DOC-13 邀請卡與精煉十二手對帳紀錄單 */}
            <div className="relative flex min-h-0 flex-col gap-2 2xl:justify-center 2xl:gap-3.5">
              <motion.div className="w-[min(360px,96%)] shrink-0 self-center" initial={{ y: -260, rotate: 6, opacity: 0 }} animate={{ y: 0, rotate: -0.9, opacity: 1 }} transition={{ delay: 1.2, type: 'spring', stiffness: 70, damping: 14 }}>
                <InviteCard small />
              </motion.div>
              <AnimatePresence>
                {sheet && (
                  <motion.div
                    key="sheet"
                    className="paper-sheet relative flex min-h-0 flex-1 flex-col overflow-hidden px-3.5 py-2.5 text-[#242B31] shadow-[0_16px_34px_rgba(0,0,0,0.64)] 2xl:flex-none 2xl:px-4 2xl:py-3.5"
                    style={{ background: 'linear-gradient(168deg, #DAD2C2 0%, #D4CBB9 100%)', rotate: -0.25 }}
                    initial={{ opacity: 0, y: 34 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.5 }}
                    data-testid="ch5-record-sheet"
                  >
                    {/* 抬頭列：訓練用章並列於右側，絕不壓蓋第一列資料 */}
                    <div className="flex shrink-0 items-center justify-between gap-2 border-b border-[#2A3036]/30 pb-1.5">
                      <span className="font-serif-tc text-[13.5px] font-bold tracking-[0.12em] text-[#222A31]">{noLog ? '訓練牌局・十二手' : '藍廳・十二手紀錄單'}</span>
                      {noLog ? (
                        <span
                          className="shrink-0 rotate-[-2deg] border-[1.5px] border-[#6B2F2C]/80 bg-[#6B2F2C]/[0.07] px-2 py-[1px] font-serif-tc text-[12px] font-bold tracking-[0.26em] text-[#6B2F2C]"
                          data-testid="ch5-training-stamp"
                        >
                          訓練用
                        </span>
                      ) : (
                        <span className="truncate font-serif-tc text-[11.5px] text-[#5B5048]">{f.kept.length > 0 ? `那晚圈了：第 ${f.kept.join('、')} 手` : '那晚一手都沒圈'}</span>
                      )}
                    </div>
                    {/* 十二手復古賭場對帳表：緊湊等距、微淡橫格線、不硬拉大片空白 */}
                    <div className="relative mt-1 min-h-0 flex-1 overflow-y-auto pr-0.5" style={{ scrollbarWidth: 'thin' }}>
                      <div className="divide-y divide-[#2A3036]/14">
                        {order.map((h, i) => {
                          const c = fairCount(h)
                          const head = !noLog && h.kept && i === 0
                          const split = !noLog && i > 0 && order[i - 1].kept && !h.kept
                          const isKept = !noLog && h.kept
                          return (
                            <div key={h.n} className="contents">
                              {head && <div className="px-1 pb-0.5 pt-0.5 font-serif-tc text-[11.5px] italic leading-none text-[#6B2F2C]" data-testid="ch5-kept-head">那晚圈的</div>}
                              {split && <div className="my-0.5 border-t border-dashed border-[#2A3036]/35" />}
                              <motion.div
                                layout
                                className={`relative flex items-baseline gap-2 px-1.5 py-[3.5px] leading-tight 2xl:py-[7px] ${isKept ? 'bg-[#6B2F2C]/[0.08]' : ''}`}
                                transition={{ delay: 0.25 + i * 0.04 }}
                                data-sheet-row={h.n}
                                data-kept={isKept ? 1 : 0}
                              >
                                {isKept && (
                                  <span
                                    className="pointer-events-none absolute inset-y-[1px] left-0 right-0 border-b-[1.5px] border-l-[2.5px] border-[#6B2F2C]/78"
                                    data-testid="sheet-circle"
                                  />
                                )}
                                <span className={`w-5 shrink-0 text-right font-mono text-[11.5px] ${isKept ? 'font-bold text-[#6B2F2C]' : 'text-[#6A6256]'}`}>
                                  {isKept ? `✓${h.n}` : h.n}
                                </span>
                                <span className="min-w-0 flex-1 truncate font-serif-tc text-[12.5px] text-[#222930]">
                                  潮 {h.tide}，{CALL_ZH[h.call]}，開出 {h.card}
                                </span>
                                <span className="shrink-0 font-mono text-[11.5px] text-[#584E45]">
                                  {c.win}/{c.left}
                                </span>
                                <span className={`w-[66px] shrink-0 text-right font-serif-tc text-[11.5px] font-medium ${h.result === 'W' ? 'text-[#6B2F2C]' : 'text-[#44504A]'}`}>{RESULT_ZH[h.result]}</span>
                              </motion.div>
                            </div>
                          )
                        })}
                      </div>
                    </div>
                    {!noLog && f.kept.length === 0 && <div className="shrink-0 pt-0.5 text-right font-serif-tc text-[11.5px] italic text-[#5B5048]" data-testid="ch5-no-circle">一手都沒圈</div>}
                    {solved && (
                      <div className="mt-1.5 shrink-0 border-t border-[#2A3036]/25 pt-1.5" data-testid="ch5-blue-result">
                        <div className="grid grid-cols-4 gap-1.5 font-mono text-[12px] tabular text-[#222930]">
                          <span>該贏 {f.exp.toFixed(2)}</span>
                          <span className="font-bold text-[#6B2F2C]">實贏 {f.wins}</span>
                          <span>
                            差 {f.diff >= 0 ? '+' : ''}
                            {f.diff.toFixed(2)}
                          </span>
                          <span>起伏 {f.sd.toFixed(2)}</span>
                        </div>
                        <div className="mt-0.5 font-serif-tc text-[11.5px] leading-snug text-[#5B5048]">{noLog ? '訓練牌局的數字，只供練習。' : '右側圖表：紅線為實際累積贏，灰虛線為照規矩累積該贏。'}</div>
                      </div>
                    )}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
            {/* 右：袖扣鏡頭錄影（無錄影時收折為 46px 狀態條）、放大累積勝場走勢圖、有文字時才出現的芬克筆錄 */}
            <div className="relative flex min-h-0 flex-col gap-2.5">
              <AnimatePresence>
                {video && (
                  noLog ? (
                    <motion.div
                      key="video-off"
                      className="flex h-[46px] shrink-0 items-center justify-between gap-3 bg-[#0C1218]/92 px-3.5 shadow-[inset_0_0_0_1px_rgba(168,135,89,0.24),0_8px_20px_rgba(0,0,0,0.52)]"
                      initial={{ opacity: 0, y: -8 }}
                      animate={{ opacity: 1, y: 0 }}
                      data-testid="ch5-cuff-video"
                      data-off={1}
                    >
                      <div className="flex shrink-0 items-center gap-2">
                        <span className="inline-block h-[6px] w-[6px] rounded-full bg-[#5B6872]" aria-hidden />
                        <span className="font-serif-tc text-[12.5px] font-bold tracking-[0.14em] text-[#DDD4C2]">袖扣鏡頭錄影</span>
                      </div>
                      <span className="truncate font-serif-tc text-[12px] text-[#9AABB4]" data-testid="ch5-no-video">
                        藍廳那晚：沒有錄影 — 本局以訓練牌局驗算
                      </span>
                    </motion.div>
                  ) : (
                    <motion.div
                      key="video-on"
                      className="shrink-0 bg-[#0C1218]/92 p-2.5 shadow-[inset_0_0_0_1px_rgba(168,135,89,0.24),0_10px_24px_rgba(0,0,0,0.6)]"
                      initial={{ opacity: 0, y: -10 }}
                      animate={{ opacity: 1, y: 0 }}
                      data-testid="ch5-cuff-video"
                      data-off={0}
                    >
                      <div className="flex items-baseline justify-between gap-2 px-0.5 pb-1.5">
                        <span className="font-serif-tc text-[12.5px] font-bold tracking-[0.12em] text-[#E4DFD4]">袖扣鏡頭錄影</span>
                        {!cell ? (
                          <ActionCue text="點下方任一格觀看" />
                        ) : (
                          <span className="font-mono text-[12px] text-[#C2A274]">{`第 ${cell} 手・發牌前`}</span>
                        )}
                      </div>
                      <div className="relative mx-auto h-[156px] w-full overflow-hidden border border-[#2F404B]/60 bg-black xl:h-[218px]">
                        {cell ? (
                          <motion.div key={cell} className="absolute inset-0" initial={{ opacity: 0.2 }} animate={{ opacity: 1 }} transition={{ duration: 0.3 }}>
                            <Img path={cell % 2 ? ART.noorThumb : 'assets/illustrations/il_sp5_02_blue_thumb.webp'} className="absolute inset-0 h-full w-full object-cover" />
                            <div className="absolute inset-0" style={{ background: 'repeating-linear-gradient(0deg, rgba(0,0,0,0.16) 0 2px, transparent 2px 4px)' }} />
                          </motion.div>
                        ) : (
                          <div className="absolute inset-0 flex items-center justify-center font-serif-tc text-[12.5px] text-[#8E9BA3]">點下面任何一格</div>
                        )}
                      </div>
                      <div className="mt-1.5 grid grid-cols-12 gap-[3px]">
                        {Array.from({ length: 12 }, (_, i) => i + 1).map((k) => (
                          <button
                            key={k}
                            className="h-[20px] font-mono text-[12px] leading-[20px] text-[#B9C2C7] transition-colors hover:bg-[#283743] focus:outline-none focus-visible:ring-1 focus-visible:ring-[#A88759]"
                            style={{ background: cell === k ? '#6B2F2C' : '#18222B', color: cell === k ? '#EFE6D8' : undefined }}
                            onClick={() => {
                              audio.uiTick()
                              setCell(k)
                              onVideo(k)
                            }}
                            data-video-cell={k}
                          >
                            {k}
                          </button>
                        ))}
                      </div>
                    </motion.div>
                  )
                )}
              </AnimatePresence>
              {solved && <MarginLines facts={f} order={order} compact={showNotebook} />}
              {showNotebook && <Notebook lines={notebook!} writing={writing} turning={turning} closed={closed} compact />}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
function MarginLines({ facts, order, compact = false }: { facts: ReturnType<typeof blueFacts>; order: HandLog[]; compact?: boolean }) {
  /* 放大版累積勝場走勢統計卡：實贏（暗酒紅）vs 該贏（冷霧灰虛線）＋極淡差距填色＋±1 起伏淡帶＋終點氣泡 */
  const idx = order.map((h) => h.n - 1)
  const won = idx.map((i) => facts.won[i] ?? 0)
  const p = idx.map((i) => facts.p[i] ?? 0)
  const cw = won.reduce<number[]>((a, v) => [...a, (a[a.length - 1] ?? 0) + v], [])
  const ce = p.reduce<number[]>((a, v) => [...a, (a[a.length - 1] ?? 0) + v], [])
  const csd = p.reduce<number[]>((a, v) => {
    const prevVar = a.length ? a[a.length - 1] ** 2 : 0
    return [...a, Math.sqrt(prevVar + v * (1 - v))]
  }, [])
  const lastW = cw[cw.length - 1] ?? 0
  const lastE = ce[ce.length - 1] ?? 0
  const maxBand = Math.max(...ce.map((v, i) => v + (csd[i] ?? 0)), lastW, 1)
  const yMax = Math.max(4, Math.ceil(maxBand + 0.6))
  const n = Math.max(2, order.length)

  const W = 420
  const H = 205
  const padL = 30
  const padR = 54
  const padT = 18
  const padB = 26
  const pw = W - padL - padR
  const ph = H - padT - padB
  const xOf = (i: number) => padL + (i / (n - 1)) * pw
  const yOf = (v: number) => padT + (1 - Math.max(0, Math.min(yMax, v)) / yMax) * ph
  const pts = (ys: number[]) => ys.map((v, i) => `${xOf(i).toFixed(1)},${yOf(v).toFixed(1)}`).join(' ')

  /* ±1 起伏淡帶多邊形 */
  const bandPts = [
    ...ce.map((v, i) => `${xOf(i).toFixed(1)},${yOf(v + csd[i]).toFixed(1)}`),
    ...[...ce].reverse().map((v, ri) => {
      const i = ce.length - 1 - ri
      return `${xOf(i).toFixed(1)},${yOf(v - csd[i]).toFixed(1)}`
    }),
  ].join(' ')

  /* 實贏 vs 該贏 之間的極淡差距陰影填色 */
  const gapPts = [
    ...cw.map((v, i) => `${xOf(i).toFixed(1)},${yOf(v).toFixed(1)}`),
    ...[...ce].reverse().map((v, ri) => {
      const i = ce.length - 1 - ri
      return `${xOf(i).toFixed(1)},${yOf(v).toFixed(1)}`
    }),
  ].join(' ')

  const stepY = yMax <= 6 ? 2 : yMax <= 10 ? 2 : 3
  const yTicks: number[] = []
  for (let v = 0; v <= yMax; v += stepY) yTicks.push(v)
  if (yTicks[yTicks.length - 1] !== yMax) yTicks.push(yMax)

  /* 終點數值氣泡防重疊偏移 */
  const rawYW = yOf(lastW)
  const rawYE = yOf(lastE)
  const closeEnd = Math.abs(rawYW - rawYE) < 20
  const pillYW = closeEnd ? (rawYW <= rawYE ? rawYW - 9 : rawYW + 9) : rawYW
  const pillYE = closeEnd ? (rawYW <= rawYE ? rawYE + 9 : rawYE - 9) : rawYE

  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4 }}
      className={`flex flex-1 flex-col bg-[#0C1218]/92 px-3.5 py-2.5 shadow-[inset_0_0_0_1px_rgba(168,135,89,0.24),0_12px_26px_rgba(0,0,0,0.58)] ${compact ? 'min-h-[145px]' : 'min-h-[180px]'}`}
      data-testid="ch5-sheet-margin"
    >
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-[#2F404B]/60 pb-1.5">
        <div className="flex items-baseline gap-2">
          <span className="font-serif-tc text-[13px] font-bold tracking-[0.14em] text-[#DDD4C2]">累積勝場走勢</span>
          <span className="font-mono text-[11px] text-[#8E9BA3]">±1 起伏帶（sd {facts.sd.toFixed(2)}）</span>
        </div>
        <div className="flex items-center gap-3 font-serif-tc text-[12px]">
          <span className="flex items-center gap-1.5 text-[#D8A59E]">
            <span className="inline-block h-[2.5px] w-3.5 bg-[#A6433B]" />
            實贏 {lastW}
          </span>
          <span className="flex items-center gap-1.5 text-[#9AABB4]">
            <span className="inline-block h-0 w-3.5 border-t-[1.5px] border-dashed border-[#8A9095]" />
            該贏 {lastE.toFixed(2)}
          </span>
        </div>
      </div>
      <div className="mt-1.5 flex min-h-0 flex-1 items-center">
        <svg viewBox={`0 0 ${W} ${H}`} className="h-full max-h-full w-full" preserveAspectRatio="xMidYMid meet" aria-hidden>
          {/* 水平虛線格線與 Y 軸刻度 */}
          {yTicks.map((v) => {
            const yy = yOf(v)
            return (
              <g key={v}>
                <line x1={padL} y1={yy} x2={padL + pw} y2={yy} stroke={v === 0 ? '#364652' : '#212E38'} strokeWidth={v === 0 ? 1.1 : 0.9} strokeDasharray={v === 0 ? undefined : '4 4'} />
                <text x={padL - 7} y={yy + 4} textAnchor="end" fontSize="11" fill="#7D8E98" fontFamily="monospace">
                  {v}
                </text>
              </g>
            )
          })}
          {/* Y 軸主線 */}
          <line x1={padL} y1={padT} x2={padL} y2={padT + ph} stroke="#364652" strokeWidth="1.1" />
          {/* 第 1／4／8／12 手垂直淡刻度與標籤 */}
          {[0, 3, 7, n - 1]
            .filter((idxVal, pos, arr) => idxVal < n && arr.indexOf(idxVal) === pos)
            .map((i) => {
              const xx = xOf(i)
              return (
                <g key={i}>
                  <line x1={xx} y1={padT + ph} x2={xx} y2={padT + ph + 4} stroke="#4C5E6B" strokeWidth="1" />
                  <text x={xx} y={H - 6} textAnchor={i === 0 ? 'start' : i === n - 1 ? 'end' : 'middle'} fontSize="11" fill="#8A9AA4">
                    第 {i + 1} 手
                  </text>
                </g>
              )
            })}
          {/* ±1 起伏淡帶 */}
          <polygon points={bandPts} fill="rgba(138,144,149,0.10)" />
          {/* 實贏與該贏之間的極淡差距陰影 */}
          <polygon points={gapPts} fill="rgba(166,67,59,0.14)" />
          {/* 該贏（冷霧灰虛線） */}
          <motion.polyline fill="none" stroke="#8A9095" strokeWidth="1.8" strokeDasharray="5 4" points={pts(ce)} initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.9 }} />
          {/* 實贏（暗酒紅實線） */}
          <motion.polyline fill="none" stroke="#A6433B" strokeWidth="2.4" points={pts(cw)} initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.9, delay: 0.2 }} />
          {/* 逐手節點 */}
          {cw.map((v, i) => (
            <circle key={i} cx={xOf(i)} cy={yOf(v)} r={i === n - 1 ? 3.8 : 2.1} fill={i === n - 1 ? '#C65B52' : '#A6433B'} />
          ))}
          <circle cx={xOf(n - 1)} cy={rawYE} r="3.2" fill="#8A9095" />
          {/* 終點數值氣泡 */}
          <g transform={`translate(${xOf(n - 1) + 7}, ${pillYW})`}>
            <rect x="0" y="-9.5" width="44" height="19" rx="2" fill="#2A1516" stroke="#A6433B" strokeWidth="1" />
            <text x="22" y="3.5" textAnchor="middle" fontSize="11" fontWeight="700" fill="#EFE4D8" fontFamily="monospace">
              {lastW.toFixed(1)}
            </text>
          </g>
          <g transform={`translate(${xOf(n - 1) + 7}, ${pillYE})`}>
            <rect x="0" y="-9.5" width="44" height="19" rx="2" fill="#131D26" stroke="#6E7C86" strokeWidth="1" />
            <text x="22" y="3.5" textAnchor="middle" fontSize="11" fill="#C4CED4" fontFamily="monospace">
              {lastE.toFixed(2)}
            </text>
          </g>
        </svg>
      </div>
    </motion.div>
  )
}
export function Notebook({ lines, writing, turning, closed, compact = false }: { lines: NoteLine[]; writing: boolean; turning: boolean; closed?: boolean; compact?: boolean }) {
  return (
    <motion.div
      className={`relative overflow-hidden ${compact ? 'h-[118px] shrink-0' : 'min-h-[140px] flex-1'}`}
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      data-testid="ch5-notebook"
      data-closed={closed ? 1 : 0}
    >
      <motion.div
        className={`absolute origin-left px-3.5 py-2.5 shadow-[0_12px_26px_rgba(0,0,0,0.6)] ${compact ? 'inset-0' : 'inset-x-2 bottom-2 top-3'}`}
        style={{ background: '#D8D0C0', backgroundImage: 'repeating-linear-gradient(180deg, transparent 0 24px, rgba(70,90,110,0.16) 24px 25px)' }}
        animate={closed ? { scaleX: 0.04, opacity: 0.4 } : { scaleX: 1, opacity: 1 }}
        transition={{ duration: 0.7 }}
      >
        <div className="font-serif-tc text-[11.5px] tracking-[0.26em] text-[#635C51]">內部審查・芬克筆錄</div>
        <div className="mt-1.5 space-y-[4px]">
          {lines.map((l, i) => (
            <motion.div key={l.key} className="overflow-hidden whitespace-nowrap font-serif-tc text-[13.5px] italic text-[#1F2A44]" initial={{ width: 0 }} animate={{ width: '100%' }} transition={{ duration: Math.min(2.2, 0.08 * l.text.length + 0.3), ease: 'linear', delay: i === lines.length - 1 ? 0.25 : 0 }} data-note-line={i}>
              {l.text}
            </motion.div>
          ))}
        </div>
        {/* 翻頁：A123 的手把這一頁翻過去 */}
        <AnimatePresence>
          {turning && <motion.div key="page" className="absolute inset-0 origin-left" style={{ background: '#E2DACB' }} initial={{ rotateY: 0, opacity: 1 }} animate={{ rotateY: -88, opacity: 0.2 }} transition={{ duration: 0.9, delay: 0.5 }} />}
        </AnimatePresence>
      </motion.div>
      <AnimatePresence>
        {writing && (
          <motion.div key="pen" className={`pointer-events-none absolute right-[-4%] ${compact ? 'top-[-22%] w-[52%]' : 'top-[-18%] w-[78%]'}`} initial={{ y: '-60%', opacity: 0 }} animate={{ y: '0%', opacity: 1, x: ['0%', '-4%', '0%'] }} exit={{ y: '-70%', opacity: 0 }} transition={{ y: { duration: 0.5 }, x: { repeat: Infinity, duration: 0.9 } }} data-testid="ch5-pen-hand">
            <Img path={ART.pen} className="w-full" />
          </motion.div>
        )}
        {turning && (
          <motion.div key="turn" className={`pointer-events-none absolute right-[-4%] ${compact ? 'top-[-22%] w-[50%]' : 'top-[-20%] w-[76%]'}`} initial={{ y: '-60%', opacity: 0 }} animate={{ y: '0%', opacity: 1, x: ['0%', '-30%'] }} exit={{ y: '-70%', opacity: 0 }} transition={{ duration: 1 }} data-testid="ch5-turn-hand">
            <Img path={ART.turn} className="w-full" />
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  )
}

/* ----------------------------------------------------------------- 場六：證據夾（A125）、翻卡、指出那一格 */
export type TablePhase = 'pick' | 'locked' | 'swap'
export interface FinkSolved {
  postTwo: number
  postOne: number
  accepted: number
  same: boolean
  sens: TableSens
}
export function FolderPanel({
  cards,
  phase,
  fixed,
  flipped,
  solved,
  onConfirm,
  onSwap,
  open,
  compact = false,
  closed = false,
}: {
  cards: EvCard[]
  phase: TablePhase
  fixed: [string, string] | null
  flipped: string | null
  solved: FinkSolved | null
  onConfirm: (slots: [string, string]) => void
  onSwap: (id: string) => void
  open: boolean
  compact?: boolean
  notebook?: NoteLine[] | null
  writing?: boolean
  turning?: boolean
  closed?: boolean
}) {
  const [draft, setDraft] = useState<(string | null)[]>([null, null])
  const prevOpen = useRef(open)
  useEffect(() => {
    if (open && !prevOpen.current) audio.folderOpen()
    prevOpen.current = open
  }, [open])
  const slots: (string | null)[] = phase === 'pick' ? draft : fixed ? (phase === 'swap' ? fixed.map((id) => (id === flipped ? null : id)) : fixed) : [null, null]
  const byId = (id: string | null) => cards.find((c) => c.id === id) ?? null
  const onTable = slots.filter((x): x is string => !!x)
  const place = (id: string) => {
    if (byId(id)?.off) return
    audio.paperFlip()
    if (phase === 'swap') {
      onSwap(id)
      return
    }
    if (phase !== 'pick') return
    setDraft((d) => {
      if (d.includes(id)) return d.map((x) => (x === id ? null : x))
      const i = d.indexOf(null)
      if (i < 0) return [d[0], id]
      const nx = [...d]
      nx[i] = id
      return nx
    })
  }
  const ready = phase === 'pick' && draft[0] && draft[1]
  const folderCue = open && !compact ? (phase === 'pick' ? '挑兩張證據放進夾子' : phase === 'swap' ? '從盤子換一張上來' : undefined) : undefined
  return (
    <div className="relative flex h-full min-h-0 flex-col p-1.5" data-testid="ch5-fink-scale" data-compact={compact ? 1 : 0}>
      {!open ? (
        /* CH5_039–040A 過場：共用高級實體厚卡紙 InviteCard（DOC-13）與深灰筆錄檔案袋（A125c），全寬置中呈現 */
        <motion.div
          key="pre-folder"
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45 }}
          className="flex h-full min-h-0 flex-col items-center justify-center gap-5 px-4 py-3"
          data-testid="ch5-fink-intro"
        >
          <div className="flex w-full max-w-[740px] items-center justify-center gap-8">
            <div className="w-[min(450px,64%)] -rotate-1">
              <InviteCard />
            </div>
            <div className="relative flex w-[min(176px,24%)] rotate-2 flex-col items-center">
              <div className="relative w-full" style={{ aspectRatio: '205 / 421' }}>
                <Img
                  path={ART.pouch}
                  className="h-full w-full object-contain"
                  style={{ filter: 'brightness(0.86) contrast(1.06) drop-shadow(0 18px 30px rgba(0,0,0,0.75))' }}
                />
                <div className="pointer-events-none absolute inset-x-[14%] top-[40%] text-center font-serif-tc text-[12px] tracking-[0.18em] text-[#D8D0C3]/85">
                  內部審查
                  <div className="mt-0.5 font-mono text-[12px] text-[#C2A274]/85">FILE-05</div>
                </div>
              </div>
            </div>
          </div>
          <div className="text-center font-serif-tc text-[12.5px] tracking-[0.18em] text-[#9AABB4]">
            芬克將晚宴邀請卡推到桌中，準備檢視手上的證據
          </div>
        </motion.div>
      ) : (
        <motion.div
          key="open-folder"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.4 }}
          className="relative flex min-h-0 flex-1 flex-col gap-2"
        >
          {/* 證據夾（A125a）：寫 R 窄欄時適度縮小高度，寬版時充裕展現 */}
          <div className={`flex items-center justify-center ${compact ? 'h-[146px] shrink-0 xl:h-[172px]' : 'min-h-0 flex-1'}`}>
            <div className="relative h-full max-h-full max-w-full" style={{ aspectRatio: '1184 / 602' }}>
              <motion.div className="absolute inset-0" initial={{ scaleX: 0.6, opacity: 0 }} animate={{ scaleX: 1, opacity: 1 }} transition={{ duration: 0.6 }}>
                <Img path={ART.folder} className="absolute inset-0 h-full w-full object-contain" style={{ filter: 'brightness(0.92) drop-shadow(0 16px 28px rgba(0,0,0,0.68))' }} />
              </motion.div>
              <div className="absolute inset-[9%_5%_10%_5%] grid grid-cols-2 gap-[6%]" data-testid="ch5-slots" data-phase={phase}>
                {[0, 1].map((i) => {
                  const c = byId(slots[i])
                  const down = !!c && phase === 'locked' && c.id === flipped
                  return (
                    <div key={i} className="relative flex items-center justify-center" data-slot={i + 1} data-card={c?.id ?? ''} data-down={down ? 1 : 0}>
                      {c ? (
                        <motion.button key={`${c.id}-${down ? 'd' : 'u'}`} className="relative w-full text-left disabled:cursor-default" disabled={phase !== 'pick'} onClick={() => place(c.id)} initial={{ rotateY: down ? 180 : 0, opacity: 0 }} animate={{ rotateY: 0, opacity: 1 }} transition={{ duration: 0.5 }}>
                          <EvCardFace c={c} down={down} compact={compact} />
                        </motion.button>
                      ) : (
                        <div className="flex h-full w-full items-center justify-center border border-dashed border-[#A88759]/45 font-serif-tc text-[12px] text-[#9AABB4]">{phase === 'swap' ? '從盤子換一張' : `第 ${i + 1} 個位子`}</div>
                      )}
                    </div>
                  )
                })}
              </div>
              {/* A123 的手翻卡 */}
              <AnimatePresence>
                {flipped && phase === 'locked' && (
                  <motion.div key={`turn-${flipped}`} className="pointer-events-none absolute w-[46%]" style={{ left: slots[0] === flipped ? '2%' : '50%', top: '-34%' }} initial={{ y: '-40%', opacity: 0 }} animate={{ y: ['-40%', '0%', '-50%'], opacity: [0, 1, 0] }} transition={{ duration: 1.4, times: [0, 0.45, 1] }} data-testid="ch5-flip-hand">
                    <Img path={ART.turn} className="w-full" />
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>
          <div className="flex shrink-0 items-center justify-between gap-2">
            <span className="font-serif-tc text-[12px] tracking-[0.2em] text-[#9AABB4]">盤子裡的證據卡</span>
            {folderCue && <ActionCue text={folderCue} />}
          </div>
          {/* 寫 R 窄欄：改單欄橫條列表（絕不折斷 EV-2／標題）；寬版：全寬多欄展列 */}
          <div
            className={compact ? 'grid min-h-0 flex-1 grid-cols-1 content-start gap-1.5 overflow-y-auto pr-0.5' : 'grid shrink-0 gap-2.5'}
            style={compact ? { scrollbarWidth: 'thin' } : { gridTemplateColumns: `repeat(${cards.length}, minmax(0, 1fr))` }}
            data-testid="ch5-tray"
          >
            {cards.map((c) => {
              const used = onTable.includes(c.id) || (phase === 'swap' && c.id === flipped)
              const can = (phase === 'pick' || phase === 'swap') && !(phase === 'swap' && used) && !c.off
              return (
                <button
                  key={c.id}
                  className="text-left transition-transform hover:-translate-y-0.5 disabled:hover:translate-y-0"
                  disabled={!can}
                  style={{ opacity: c.off || (used && phase !== 'pick') ? 0.48 : 1, outline: used && phase === 'pick' ? `2px solid ${BRASS}` : undefined }}
                  onClick={() => place(c.id)}
                  data-ev={c.id}
                  data-used={used ? 1 : 0}
                  data-off={c.off ? 1 : 0}
                >
                  <EvTrayFace c={c} compact={compact} />
                </button>
              )
            })}
          </div>
          {solved ? (
            <div className="shrink-0 bg-[#0A1016]/88 px-3 py-1.5 shadow-[inset_0_0_0_1px_rgba(168,135,89,0.20)]" data-testid="ch5-fink-sens">
              <div className={`grid gap-x-2 gap-y-0.5 font-mono text-[12px] tabular text-[#E4DFD4] ${compact ? 'grid-cols-1' : 'grid-cols-3 text-[12.5px]'}`}>
                <span>兩張都算 {solved.postTwo.toFixed(3)}</span>
                <span>只留一張 {solved.postOne.toFixed(3)}</span>
                <span className="text-[#C2A274]" data-testid="ch5-fink-record">
                  筆錄採計 {solved.accepted.toFixed(3)}
                </span>
              </div>
              <div className="mt-1 flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5 font-mono text-[11.5px] tabular text-[#B9C2C7]" data-testid="ch5-fink-assume">
                <span className="font-serif-tc text-[#8E9BA3]">分量是假設，換一組：</span>
                <span>看輕一半 {solved.sens.half.toFixed(3)}</span>
                <span>照審查紀錄 {solved.sens.base.toFixed(3)}</span>
                <span>看重一倍 {solved.sens.double.toFixed(3)}</span>
              </div>
            </div>
          ) : (
            <div className="flex shrink-0 items-center gap-2">
              <span className="min-w-0 flex-1 font-serif-tc text-[12.5px] leading-snug text-[#9AABB4]">{!fixed && phase !== 'pick' ? '夾子還是空的。' : phase === 'pick' ? '夾子裡只放得下兩張。點盤子裡的卡放上去，再點一次拿回來；放定之前隨妳換。' : phase === 'swap' ? '挑一張換上空出來的那一格。' : '兩張已經放定。'}</span>
              {phase === 'pick' && (
                <button
                  className="shrink-0 bg-[#A88759] px-3.5 py-1 font-serif-tc text-[13px] font-bold tracking-[0.12em] text-[#0E151C] shadow-[0_4px_12px_rgba(0,0,0,0.45)] transition-colors hover:bg-[#BC9B6B] disabled:opacity-40"
                  disabled={!ready}
                  onClick={() => {
                    audio.uiTick()
                    onConfirm([draft[0]!, draft[1]!])
                  }}
                  data-testid="ch5-slots-confirm"
                >
                  就這兩張
                </button>
              )}
            </div>
          )}
        </motion.div>
      )}
      {/* CH5_045 尾拍：無佔位收筆暗角提示（不再常駐空白白紙欄） */}
      <AnimatePresence>
        {closed && (
          <motion.div
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="pointer-events-none absolute bottom-3 right-3 border border-[#A88759]/45 bg-[#0C1218]/92 px-3 py-1 font-serif-tc text-[12px] tracking-[0.16em] text-[#C2B39B] shadow-[0_8px_20px_rgba(0,0,0,0.6)]"
          >
            芬克收筆，闔上審查筆錄
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
/** 盤子裡的卡：寬版維持卡片排列，寫 R 窄欄改為精簡橫條列表（EV-1/2/3 與倍率一目了然，絕不折字） */
function EvTrayFace({ c, compact = false }: { c: EvCard; compact?: boolean }) {
  if (compact) {
    return (
      <div
        className="flex flex-col gap-0.5 border border-[#A88759]/40 px-2.5 py-1.5 text-[#222A31] shadow-[0_4px_10px_rgba(0,0,0,0.42)]"
        style={{ background: '#D6CEBE' }}
        data-ev-face={c.id}
      >
        <div className="flex items-baseline justify-between gap-2">
          <div className="flex min-w-0 items-baseline gap-1.5">
            <span className="shrink-0 whitespace-nowrap font-mono text-[12px] font-bold text-[#6B2F2C]">{c.id}</span>
            <span className="truncate font-serif-tc text-[12.5px] font-bold text-[#1E252C]">{c.zh}</span>
          </div>
          <span className="shrink-0 whitespace-nowrap font-serif-tc text-[11px] text-[#5B5048]">{c.srcZh}</span>
        </div>
        {c.off ? (
          <div className="font-serif-tc text-[11.5px] text-[#5B5048]">沒有紀錄，不能選</div>
        ) : (
          <div className="flex flex-wrap items-baseline gap-x-2.5 font-mono text-[11.5px] leading-tight text-[#3A3F44]">
            <span className="whitespace-nowrap">說法一 {c.p_h1.toFixed(2)}</span>
            <span className="whitespace-nowrap">說法二 {c.p_h2.toFixed(2)}</span>
          </div>
        )}
      </div>
    )
  }
  return (
    <div className="flex h-full flex-col gap-0.5 border border-[#A88759]/35 px-2.5 py-2 text-[#222A31] shadow-[0_6px_14px_rgba(0,0,0,0.45)]" style={{ background: PAPER }} data-ev-face={c.id}>
      <div className="flex flex-wrap items-baseline gap-x-1.5">
        <span className="shrink-0 whitespace-nowrap font-mono text-[12px] font-bold text-[#6B2F2C]">{c.id}</span>
        <span className="font-serif-tc text-[12px] leading-tight text-[#5B5048]">{c.srcZh}</span>
      </div>
      <div className="font-serif-tc text-[13px] font-bold leading-snug">{c.zh}</div>
      {c.off ? (
        <div className="mt-auto font-serif-tc text-[12px] text-[#5B5048]">沒有紀錄，不能選</div>
      ) : (
        <div className="mt-auto flex flex-wrap gap-x-2 font-mono text-[12px] leading-tight text-[#3A3F44]">
          <span className="whitespace-nowrap">說法一 {c.p_h1.toFixed(2)}</span>
          <span className="whitespace-nowrap">說法二 {c.p_h2.toFixed(2)}</span>
        </div>
      )}
    </div>
  )
}
function EvCardFace({ c, down = false, compact = false }: { c: EvCard; down?: boolean; compact?: boolean }) {
  return (
    <div className="relative w-full" style={{ aspectRatio: '454 / 298' }} data-ev-face={c.id}>
      <Img path={ART.card} className="absolute inset-0 h-full w-full object-fill" style={{ filter: PAPER_FILTER }} fallback={<div className="absolute inset-0" style={{ background: PAPER }} />} />
      {down ? (
        <div className={`absolute inset-[8%] flex items-center justify-center font-serif-tc text-[#5B5048] ${compact ? 'text-[11px]' : 'text-[12.5px]'}`} style={{ background: 'repeating-linear-gradient(135deg, rgba(36,45,53,0.12) 0 6px, transparent 6px 12px)' }}>
          芬克翻過去了
        </div>
      ) : (
        <div className={`absolute flex flex-col text-[#222A31] ${compact ? 'inset-[7%_6%_7%_13%]' : 'inset-[9%_8%_8%_15%]'}`}>
          <div className="flex items-baseline justify-between gap-1">
            <span className={`shrink-0 whitespace-nowrap font-mono font-bold text-[#6B2F2C] ${compact ? 'text-[10.5px]' : 'text-[12px]'}`}>{c.id}</span>
            {!compact && <span className="truncate font-serif-tc text-[12px] text-[#5B5048]">{c.srcZh}</span>}
          </div>
          <div className={`mt-0.5 font-serif-tc font-bold leading-tight ${compact ? 'line-clamp-2 text-[11px]' : 'text-[13px] leading-snug'}`}>{c.zh}</div>
          {c.off ? (
            <div className={`mt-auto font-serif-tc text-[#5B5048] ${compact ? 'text-[10px]' : 'text-[12px]'}`}>沒有紀錄，不能選</div>
          ) : (
            <div className={`mt-auto font-mono text-[#3A3F44] ${compact ? 'text-[10px] leading-tight' : 'text-[12px]'}`}>
              {compact ? `${c.p_h1.toFixed(2)} / ${c.p_h2.toFixed(2)}` : `說法一 ${c.p_h1.toFixed(2)}・說法二 ${c.p_h2.toFixed(2)}`}
            </div>
          )}
        </div>
      )}
    </div>
  )
}
/** 標準答案是誰填的：C／P 兩列 × 有沒有 GV-7。指格子的時候每一格都能點。 */
export function LabelSrcCard({ pointing, onCell, done, flash, compact = false }: { pointing: boolean; onCell: (row: 'C' | 'P') => void; done: boolean; flash: string | null; compact?: boolean }) {
  const k = sp5().kestrel
  const rows: ['C' | 'P', string, number, number][] = [
    ['C', 'C 公開確認', k.C_gv, k.C - k.C_gv],
    ['P', 'P 專屬來源', k.P_gv, k.P - k.P_gv],
  ]
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      className={`shrink-0 bg-[#0A1016]/90 py-1.5 font-serif-tc text-[12.5px] text-[#C9D0D4] shadow-[inset_0_0_0_1px_rgba(168,135,89,0.22)] ${compact ? 'px-2.5' : 'px-4'}`}
      data-testid="ch5-label-src"
      data-pointing={pointing ? 1 : 0}
    >
      <div className="mx-auto w-full max-w-[540px]">
        <div className="mb-1 flex items-center justify-between gap-2">
          <span className="truncate font-mono text-[12px] tracking-[0.08em] text-[#9AABB4]">label_src（情報員來源交叉表）</span>
          {pointing && !compact && <ActionCue text="點表上異常的那一格" />}
        </div>
        <table className="w-full border-collapse">
          <thead>
            <tr className="border-b border-[#2F404B]/70 text-[12px] text-[#8E9BA3]">
              <th className="pb-0.5 text-left font-normal">來源分類</th>
              <th className={`${compact ? 'w-[76px]' : 'w-[120px]'} pb-0.5 text-center font-normal`}>有 GV-7</th>
              <th className={`${compact ? 'w-[76px]' : 'w-[120px]'} pb-0.5 text-center font-normal`}>沒有 GV-7</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(([id, zh, gv, no]) => (
              <tr key={id} data-src-row={id}>
                <td className={`py-0.5 text-[#E4DFD4] ${compact ? 'text-[12px]' : 'text-[13px]'}`}>{zh}</td>
                {[gv, no].map((v, j) => (
                  <td key={j} className={`${compact ? 'px-1' : 'px-1.5'} py-0.5 text-center`}>
                    <motion.button
                      className={`w-full border py-0.5 text-center font-mono tabular transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#A88759] disabled:cursor-default ${
                        compact ? 'min-w-[58px] px-1.5 text-[14px]' : 'min-w-[84px] px-3 text-[15px]'
                      } ${
                        pointing
                          ? 'border-[#A88759]/65 bg-[#151F28] text-[#EFE8DA] hover:border-[#C2A274] hover:bg-[#1E2B36]'
                          : done && id === 'P'
                            ? 'border-[#6B2F2C]/80 bg-[#231415] text-[#D9A29A]'
                            : 'border-[#2F404B]/60 bg-[#111921] text-[#C9D0D4]'
                      }`}
                      disabled={!pointing}
                      animate={flash === `${id}${j}` ? { backgroundColor: ['rgba(107,47,44,0)', 'rgba(107,47,44,0.65)', 'rgba(107,47,44,0)'] } : {}}
                      transition={{ duration: 0.5 }}
                      onClick={() => onCell(id)}
                      data-src-cell={`${id}${j}`}
                    >
                      {v}
                    </motion.button>
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
        {done && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="mt-1.5 border-l-2 border-[#6B2F2C] pl-2.5 text-[12px] text-[#D9A29A]" data-testid="ch5-label-src-line">
            全部有 GV-7：標準答案是用 GV-7 篩出來的
          </motion.div>
        )}
      </div>
    </motion.div>
  )
}

/* ----------------------------------------------------------------- 場七：匯入工具、克羅爾的檔案、散布圖、存根 */
export function ImportTool({ annex, inline = false }: { annex: boolean; inline?: boolean }) {
  if (inline) {
    return (
      <motion.div
        initial={{ opacity: 0, y: 4 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex shrink-0 flex-wrap items-center justify-between gap-x-3 gap-y-1 bg-[#0A1016]/88 px-3 py-1.5 font-serif-tc text-[12px] text-[#C9D0D4] shadow-[inset_0_0_0_1px_rgba(168,135,89,0.24)]"
        data-testid="ch5-import-tool"
      >
        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
          <span className="font-bold tracking-[0.12em] text-[#EFE8DA]">灰鷗商旅・企業補登</span>
          <span className="text-[#56646E]">｜</span>
          <span>每日 20:00 同步</span>
          <span className="text-[#56646E]">｜</span>
          <span>上限 5 筆</span>
          <span className="text-[#56646E]">｜</span>
          <span>每筆約 1 成來不及</span>
          <span className="text-[#56646E]">｜</span>
          <span className="text-[#C2A274]">附件二第九條</span>
        </div>
        {annex && (
          <span className="border-l-2 border-[#A88759] pl-2 font-serif-tc text-[12px] text-[#C2B39B]" data-testid="ch5-annex2-late">
            第九條　舊紀錄匯入
          </span>
        )}
      </motion.div>
    )
  }
  return (
    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="flex shrink-0 gap-3" data-testid="ch5-import-tool">
      <div className="min-w-0 flex-1 bg-[#0B1117]/90 px-3 py-2 shadow-[inset_0_0_0_1px_rgba(168,135,89,0.3)]">
        <div className="font-serif-tc text-[13px] font-bold tracking-[0.16em] text-[#E4DFD4]">灰鷗商旅・企業補登</div>
        <div className="mt-1 space-y-0.5 font-serif-tc text-[12.5px] text-[#C9D0D4]">
          <div>每日 20:00 與合作系統同步</div>
          <div>每日上限 5 筆</div>
          <div>每筆約 1 成來不及在當次同步送出</div>
        </div>
        <div className="mt-1 font-serif-tc text-[12px] text-[#8E9BA3]">附件二　第九條：舊紀錄匯入</div>
      </div>
      <AnimatePresence>
        {annex && (
          <motion.div key="annex" className="w-[38%] shrink-0 px-3 py-2 font-serif-tc text-[#242D35] shadow-[0_10px_24px_rgba(0,0,0,0.45)]" style={{ background: '#CFC6B4' }} initial={{ x: 60, opacity: 0, rotate: 4 }} animate={{ x: 0, opacity: 1, rotate: 1 }} transition={{ type: 'spring', stiffness: 80, damping: 15 }} data-testid="ch5-annex2-late">
            <div className="text-[12.5px] font-bold tracking-[0.2em]">附件二　子帳功能</div>
            <div className="mt-1 text-[12px] leading-snug">
              {ANNEX2.slice(6).map((x, i) => (
                <div key={x}>
                  第{['七', '八', '九'][i]}條　{x}
                </div>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  )
}
function ScatterPlot({ pts, compact = false }: { pts: [number, number][]; compact?: boolean }) {
  const padL = 32
  const padR = 14
  const padT = 14
  const padB = 26
  const W = 300
  const H = compact ? 185 : 250
  const pw = W - padL - padR
  const ph = H - padT - padB
  const xOf = (v: number) => padL + v * pw
  const yOf = (v: number) => padT + (1 - v) * ph
  const x80 = xOf(0.8)
  const y80 = yOf(0.8)
  return (
    <div className="flex min-h-0 flex-1 flex-col justify-between" data-testid="ch5-scatter">
      <svg viewBox={`0 0 ${W} ${H}`} className="min-h-0 w-full flex-1" aria-hidden>
        {/* 細線座標軸與網格 */}
        <line x1={padL} y1={padT + ph} x2={padL + pw} y2={padT + ph} stroke="#364652" strokeWidth="1" />
        <line x1={padL} y1={padT} x2={padL} y2={padT + ph} stroke="#364652" strokeWidth="1" />
        <line x1={padL} y1={yOf(0.5)} x2={padL + pw} y2={yOf(0.5)} stroke="#1E2A33" strokeWidth="0.8" />
        <line x1={xOf(0.5)} y1={padT} x2={xOf(0.5)} y2={padT + ph} stroke="#1E2A33" strokeWidth="0.8" />
        {/* 0.80 警戒門檻虛線 */}
        <line x1={padL} y1={y80} x2={padL + pw} y2={y80} stroke="#6B2F2C" strokeWidth="1" strokeDasharray="4 3" opacity="0.85" />
        <line x1={x80} y1={padT} x2={x80} y2={padT + ph} stroke="#6B2F2C" strokeWidth="1" strokeDasharray="4 3" opacity="0.85" />
        {/* 對角線 y = x */}
        <line x1={xOf(0)} y1={yOf(0)} x2={xOf(1)} y2={yOf(1)} stroke="#46535C" strokeWidth="1" strokeDasharray="3 3" />
        {/* 600 個散點 */}
        {pts.map(([x, y], i) => (
          <circle key={i} cx={xOf(x)} cy={yOf(y)} r={compact ? '1.5' : '1.7'} fill={BRASS_HI} opacity="0.72" />
        ))}
        {/* 刻度與軸名 */}
        <text x={padL - 5} y={yOf(0) + 4} textAnchor="end" fontSize="12" fill="#6F7E88">0.0</text>
        <text x={padL - 5} y={y80 + 4} textAnchor="end" fontSize="12" fill="#C28A84">0.8</text>
        <text x={padL - 5} y={yOf(1) + 4} textAnchor="end" fontSize="12" fill="#6F7E88">1.0</text>
        <text x={xOf(0)} y={H - 6} textAnchor="middle" fontSize="12" fill="#6F7E88">0.0</text>
        <text x={x80} y={H - 6} textAnchor="middle" fontSize="12" fill="#C28A84">0.8</text>
        <text x={xOf(1)} y={H - 6} textAnchor="end" fontSize="12" fill="#6F7E88">1.0</text>
        <text x={padL + 6} y={padT + 12} fontSize="12" fill="#9AABB4">複製品</text>
        <text x={padL + pw} y={padT + ph - 6} textAnchor="end" fontSize="12" fill="#9AABB4">紅隼</text>
      </svg>
      <div className="mt-1.5 shrink-0 font-serif-tc text-[12px] leading-snug text-[#B9C2C7]">600 個點全落在對角線上：不是複製，是影印。</div>
    </div>
  )
}
export function KrollPanel({
  scatter,
  onScatter,
  scatterOpen,
  stubs,
  onStub,
  scored,
  importTool,
  compact = false,
}: {
  scatter: boolean
  onScatter: () => void
  scatterOpen: boolean
  stubs: number
  onStub: () => void
  scored: boolean
  importTool: ReactNode
  compact?: boolean
}) {
  const t = sp5()
  const k = t.kroll
  const s = k.mimic[stubs]
  const pts = useMemo(() => t.rows.map((r, i) => [r[9], t.mimic.pred[i]] as [number, number]), [t])
  const fileRef = useRef<HTMLDivElement>(null)
  const prevStubs = useRef(stubs)
  useEffect(() => {
    if (stubs > prevStubs.current) audio.stampThud()
    prevStubs.current = stubs
  }, [stubs])
  const canStub = scored && stubs < 3
  /** 拖著放開時瀏覽器會先送一次 click，再輪到 onDragEnd：拖的那一下只由 onDragEnd 算 */
  const dragging = useRef(false)
  const dropped = (pt: { x: number; y: number }) => {
    const r = fileRef.current?.getBoundingClientRect()
    if (r && pt.x >= r.left && pt.x <= r.right && pt.y >= r.top && pt.y <= r.bottom) onStub()
  }
  const cue = !compact ? (scatter && !scatterOpen ? '點右側按鈕檢視散布圖' : canStub ? '點選或拖曳下方存根進卷宗' : undefined) : undefined

  /* 寫 R6 窄欄模式（30fr）：垂直上下堆疊 — 上方精簡克羅爾肖像＋數值卡，下方撐滿寬度的精簡散布圖 */
  if (compact) {
    return (
      <Frame title="複製品・克羅爾補登" testid="ch5-mimic">
        <div className="flex h-full min-h-0 flex-col gap-2.5">
          {importTool}
          <div
            ref={fileRef}
            className="shrink-0 bg-[#0A1016]/88 p-2.5 shadow-[inset_0_0_0_1px_rgba(168,135,89,0.22)]"
            data-testid="ch5-kroll-file"
            data-stubs={stubs}
          >
            <div className="flex items-start gap-2.5">
              <div className="h-[64px] w-[64px] shrink-0 overflow-hidden border border-[#A88759]/45 bg-[#121A22]">
                <Img path={ART.krollPortrait} className="h-full w-full object-cover" style={{ filter: 'saturate(0.85) brightness(0.92)' }} />
              </div>
              <div className="min-w-0 flex-1">
                <div className="font-serif-tc text-[13px] font-bold tracking-[0.12em] text-[#EFE8DA]">克羅爾・羅許的保全主管</div>
                <div className="mt-1 grid grid-cols-2 gap-x-2 gap-y-0.5 font-mono text-[12px] text-[#B9C2C7]">
                  <span>trips = {k.profile.trips_12m}</span>
                  <span>oneway = {k.profile.oneway_ratio.toFixed(2)}</span>
                  <span>corp = {k.profile.pay_corp}</span>
                  <span>lead = {k.profile.lead_days}</span>
                </div>
                <div className="mt-1 flex items-center justify-between font-mono text-[12px]">
                  <span className="text-[#C2A274]">gv7_n = {stubs}</span>
                  {scored ? (
                    <span className="font-bold tabular" style={{ color: s >= 0.8 ? '#D0837B' : '#EFE8DA' }} data-testid="ch5-kroll-score">
                      分數 {f3(s)}
                    </span>
                  ) : (
                    <span className="text-[#6F7E88]" data-testid="ch5-kroll-score-hidden">
                      分數 ?
                    </span>
                  )}
                </div>
              </div>
            </div>
            {scored && (
              <div className="mt-2">
                <div className="relative h-[7px] bg-[#141D26]">
                  <motion.div className="absolute inset-y-0 left-0" style={{ background: s >= 0.8 ? WINE : '#46535C' }} animate={{ width: `${s * 100}%` }} />
                  <div className="absolute inset-y-[-2px] w-[2px] bg-[#A88759]" style={{ left: '80%' }} />
                </div>
              </div>
            )}
          </div>
          <div className="flex min-h-0 flex-1 flex-col bg-[#0A1016]/88 p-2.5 shadow-[inset_0_0_0_1px_rgba(168,135,89,0.20)]">
            <div className="mb-1 flex shrink-0 items-center justify-between gap-2">
              <button className={`btn !px-2 !py-0.5 !text-[12px] ${scatterOpen ? 'btn-on' : ''}`} disabled={!scatter || scatterOpen} onClick={onScatter} data-testid="ch5-scatter-btn">
                散布圖：複製品對紅隼
              </button>
              <span className="shrink-0 font-mono text-[12px] text-[#C2A274]">最大誤差 0.0003</span>
            </div>
            {scatterOpen ? (
              <ScatterPlot pts={pts} compact />
            ) : (
              <div className="flex flex-1 items-center justify-center font-serif-tc text-[12px] text-[#6F7E88]">點上方按鈕展開散布圖</div>
            )}
          </div>
        </div>
      </Frame>
    )
  }

  /* 寬版模式（!writingR）：左右滿版雙欄（1.25fr 0.85fr）— 左上 A107 卷宗＋肖像、左下三張 A120 存根、右欄散布圖 */
  return (
    <Frame title="複製品・克羅爾補登" right={cue ? <ActionCue text={cue} /> : undefined} testid="ch5-mimic" className="bg-[#0C1218]/72">
      <div className="flex h-full min-h-0 flex-col gap-2.5">
        {importTool}
        <div className="grid min-h-0 flex-1 grid-cols-[minmax(0,1.25fr)_minmax(0,0.85fr)] gap-4">
          {/* 左欄：上 A107 精裝卷宗＋克羅爾肖像，下三張 A120 打孔訂位存根 */}
          <div className="flex min-h-0 flex-col gap-2.5">
            <div className="flex min-h-0 flex-1 items-center justify-center">
              <div
                ref={fileRef}
                className="relative max-h-full w-full max-w-[660px]"
                style={{
                  aspectRatio: '1536 / 1024',
                  filter: canStub ? 'drop-shadow(0 0 12px rgba(168,135,89,0.34))' : 'drop-shadow(0 18px 30px rgba(0,0,0,0.72))',
                }}
                data-testid="ch5-kroll-file"
                data-stubs={stubs}
              >
                <Img path={ART.aaltoFile} className="h-full w-full object-contain" style={{ filter: PAPER_FILTER }} />
                {/* 左頁相片角精準嵌入 portrait_kroll.webp */}
                <div
                  className="pointer-events-none absolute overflow-hidden bg-[#151D24] shadow-[inset_0_0_12px_rgba(0,0,0,0.45)]"
                  style={{
                    left: '20.8%',
                    top: '22.4%',
                    width: '18.8%',
                    height: '28.2%',
                    clipPath: 'polygon(14% 0%, 86% 0%, 100% 14%, 100% 86%, 86% 100%, 14% 100%, 0% 86%, 0% 14%)',
                  }}
                >
                  <Img path={ART.krollPortrait} className="h-full w-full object-cover" style={{ filter: 'saturate(0.82) brightness(0.90) contrast(1.04)' }} />
                </div>
                {/* 右頁：克羅爾基本數值、GV-7 紅章與分數條 */}
                <div className="absolute bottom-[18.5%] left-[53.5%] right-[16%] top-[20.5%] flex flex-col justify-between text-[#222A31]">
                  <div>
                    <div className="whitespace-nowrap border-b border-[#222A31]/25 pb-0.5 font-serif-tc text-[12px] font-bold tracking-[0.04em] text-[#1D252C] xl:pb-1 xl:text-[13.5px] xl:tracking-[0.14em]">
                      克羅爾・羅許的保全主管
                    </div>
                    <div className="mt-1 space-y-0 font-mono text-[12px] leading-[1.35] text-[#2E353C] xl:mt-1.5 xl:space-y-0.5 xl:leading-snug">
                      <div>trips_12m = {k.profile.trips_12m}</div>
                      <div>oneway_ratio = {k.profile.oneway_ratio.toFixed(2)}</div>
                      <div>pay_corp = {k.profile.pay_corp}</div>
                      <div>lead_days = {k.profile.lead_days}</div>
                      <div>
                        gv7_n = <b className="text-[#6B2F2C]">{stubs}</b>
                      </div>
                    </div>
                    {/* 隨補登筆數逐個顯影的 GV-7 紅章 */}
                    <div className="mt-1 flex flex-wrap gap-1 xl:mt-2 xl:gap-1.5">
                      {Array.from({ length: stubs }, (_, i) => (
                        <motion.span
                          key={i}
                          className="px-1 py-0 font-mono text-[12px] font-bold leading-tight text-[#6B2F2C] xl:px-1.5 xl:py-[1px]"
                          style={{ boxShadow: 'inset 0 0 0 1.5px rgba(107,47,44,0.82)', rotate: -6 + i * 5 }}
                          initial={{ scale: 1.7, opacity: 0 }}
                          animate={{ scale: 1, opacity: 0.92 }}
                          data-testid="ch5-gv7-stamp"
                        >
                          GV-7
                        </motion.span>
                      ))}
                    </div>
                  </div>
                  <div className="border-t border-[#222A31]/22 pt-1 xl:pt-1.5">
                    <div className="flex items-baseline justify-between">
                      <span className="font-serif-tc text-[12px] tracking-[0.08em] text-[#4E463E]">複製品分數</span>
                      {scored ? (
                        <motion.span
                          key={stubs}
                          initial={{ scale: 1.15 }}
                          animate={{ scale: 1 }}
                          className="font-mono text-[19px] font-bold leading-none tabular xl:text-[24px]"
                          style={{ color: s >= 0.8 ? '#6B2F2C' : '#242D35' }}
                          data-testid="ch5-kroll-score"
                        >
                          {f3(s)}
                        </motion.span>
                      ) : (
                        <span className="font-mono text-[19px] leading-none text-[#6E675C] xl:text-[22px]" data-testid="ch5-kroll-score-hidden">
                          ?
                        </span>
                      )}
                    </div>
                    {scored && (
                      <>
                        <div className="relative mt-1 h-[7px] bg-[#222A31]/18 xl:mt-1.5 xl:h-[8px]">
                          <motion.div className="absolute inset-y-0 left-0" style={{ background: s >= 0.8 ? WINE : '#46535C' }} animate={{ width: `${s * 100}%` }} />
                          <div className="absolute inset-y-[-2px] w-[2px] bg-[#6B2F2C]" style={{ left: '80%' }} />
                        </div>
                        <div className="mt-0.5 flex justify-between font-mono text-[12px] leading-none text-[#5B5048]">
                          <span>0.00</span>
                          <span className="font-bold text-[#6B2F2C]">門檻 0.80</span>
                        </div>
                      </>
                    )}
                  </div>
                </div>
              </div>
            </div>
            {/* 左下：三張可點擊／拖曳的打孔訂位存根 A120 */}
            <div className="shrink-0 bg-[#0A1016]/82 px-3 py-2 shadow-[inset_0_0_0_1px_rgba(168,135,89,0.18)]">
              <div className="mb-1.5 flex items-baseline justify-between">
                <span className="font-serif-tc text-[12px] tracking-[0.16em] text-[#C2A274]">GV-7 訂位補登存根</span>
                <span className="font-mono text-[12px] text-[#9AABB4]">
                  {scored ? (stubs < 3 ? `已補登 ${stubs} / 3・點選或拖曳進卷宗` : '已完成 3 筆補登') : '完成 R6 計算後開放補登'}
                </span>
              </div>
              {scored ? (
                stubs < 3 ? (
                  <div className="flex min-h-[68px] items-center justify-center gap-3" data-testid="ch5-stubs">
                    {Array.from({ length: 3 - stubs }, (_, i) => (
                      <motion.button
                        key={`${stubs}-${i}`}
                        drag
                        dragSnapToOrigin
                        dragMomentum={false}
                        whileHover={{ y: -6 }}
                        whileDrag={{ scale: 1.06, zIndex: 50 }}
                        onDragStart={() => (dragging.current = true)}
                        onDragEnd={(_, info) => {
                          dropped(info.point)
                          window.setTimeout(() => (dragging.current = false), 60)
                        }}
                        className="relative w-[30%] max-w-[190px] cursor-grab focus:outline-none focus-visible:ring-2 focus-visible:ring-[#A88759] active:cursor-grabbing"
                        style={{ aspectRatio: '1880 / 940', rotate: -2 + i * 2.5 }}
                        onClick={() => {
                          if (!dragging.current) onStub()
                        }}
                        aria-label="把一張存根放到克羅爾的檔案上"
                        data-stub={i}
                      >
                        <Img
                          path={ART.stub}
                          className="h-full w-full object-contain"
                          style={{ filter: `${PAPER_FILTER} drop-shadow(0 8px 16px rgba(0,0,0,0.62))` }}
                        />
                      </motion.button>
                    ))}
                  </div>
                ) : (
                  <div className="flex flex-col items-center gap-1.5" data-testid="ch5-stubs">
                    <div className="flex w-full items-center justify-center gap-3">
                      {[-1.6, 0.4, 1.8].map((deg, i) => (
                        <motion.div
                          key={i}
                          initial={{ opacity: 0.4, scale: 0.96 }}
                          animate={{ opacity: 1, scale: 1 }}
                          transition={{ delay: i * 0.08 }}
                          className="relative w-[29%] max-w-[172px]"
                          style={{ aspectRatio: '1880 / 940', transform: `rotate(${deg}deg)` }}
                        >
                          <Img
                            path={ART.stub}
                            className="h-full w-full object-contain"
                            style={{ filter: 'saturate(0.45) brightness(0.76) contrast(1.04) drop-shadow(0 6px 12px rgba(0,0,0,0.58))' }}
                          />
                          <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                            <span
                              className="-rotate-6 border-[1.5px] border-[#6B2F2C]/90 bg-[#DDD4C2]/88 px-1.5 py-[1px] font-serif-tc text-[10.5px] font-bold tracking-[0.14em] text-[#6B2F2C] shadow-[0_2px_6px_rgba(0,0,0,0.38)]"
                              style={{ backdropFilter: 'blur(1px)' }}
                            >
                              GV-7 已補登
                            </span>
                          </div>
                        </motion.div>
                      ))}
                    </div>
                    <div className="font-serif-tc text-[12px] tracking-[0.14em] text-[#C2A274]">三筆舊紀錄已全數蓋章進克羅爾卷宗</div>
                  </div>
                )
              ) : (
                <div className="flex min-h-[54px] items-center justify-center gap-3 opacity-45">
                  {[0, 1, 2].map((i) => (
                    <div key={i} className="w-[26%] max-w-[160px]" style={{ aspectRatio: '1880 / 940', transform: `rotate(${-2 + i * 2}deg)` }}>
                      <Img path={ART.stub} className="h-full w-full object-contain" style={{ filter: 'saturate(0.45) brightness(0.72)' }} />
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* 右欄：單一克制暗底「複製品對紅隼」散布圖 */}
          <div className="flex min-h-0 flex-col bg-[#0A1016]/88 p-4 shadow-[inset_0_0_0_1px_rgba(168,135,89,0.22)]">
            <div className="flex shrink-0 items-center justify-between gap-2 border-b border-[#2F404B]/65 pb-2.5">
              <button
                className={`px-3 py-1 font-serif-tc text-[13px] tracking-[0.1em] transition-colors focus:outline-none focus-visible:ring-1 focus-visible:ring-[#A88759] disabled:cursor-default ${
                  scatterOpen
                    ? 'bg-[#1D2832] text-[#EFE8DA]'
                    : scatter
                      ? 'bg-[#A88759] font-bold text-[#0E151C] shadow-[0_4px_12px_rgba(0,0,0,0.45)] hover:bg-[#BC9B6B]'
                      : 'bg-[#151F28] text-[#6F7E88]'
                }`}
                disabled={!scatter || scatterOpen}
                onClick={onScatter}
                data-testid="ch5-scatter-btn"
              >
                散布圖：複製品對紅隼
              </button>
              <span className="shrink-0 border border-[#A88759]/45 bg-[#151E26] px-2 py-0.5 font-mono text-[12px] text-[#C2A274]">
                最大誤差 0.0003
              </span>
            </div>
            {scatterOpen ? (
              <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="mt-3 flex min-h-0 flex-1 flex-col">
                <ScatterPlot pts={pts} />
              </motion.div>
            ) : (
              <div className="flex flex-1 flex-col items-center justify-center gap-2 text-center font-serif-tc text-[13px] text-[#8E9BA3]">
                <div>驗證表 600 筆分數對照已就緒</div>
                <div className="text-[12px] text-[#C2B39B]">點上方按鈕檢視複製品與紅隼的一致程度</div>
              </div>
            )}
          </div>
        </div>
      </div>
    </Frame>
  )
}

/* ----------------------------------------------------------------- 尾聲：衣架上的兩件白襯衫（A127） */
export function ShirtRack({ bagged }: { bagged: boolean }) {
  const blendFilter = 'brightness(0.84) contrast(1.04) sepia(0.12) drop-shadow(0 12px 24px rgba(0,0,0,0.75))'
  return (
    <motion.div className="pointer-events-none absolute bottom-[160px] right-[7%] z-20 w-[min(360px,28vw)]" style={{ aspectRatio: '1060 / 900' }} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.6, duration: 0.8 }} data-testid="ch5-shirts" data-bagged={bagged ? 1 : 0}>
      {/* 衣架後方柔和局部暗角，讓清晨 04:40 光影自然包覆襯衫 */}
      <div
        className="pointer-events-none absolute -inset-6 rounded-full"
        style={{ background: 'radial-gradient(64% 64% at 50% 52%, rgba(7,11,16,0.62) 0%, rgba(7,11,16,0.22) 55%, rgba(7,11,16,0) 78%)' }}
        aria-hidden
      />
      <Img path={ART.rod} className="absolute left-0 top-0 w-full" style={{ filter: 'brightness(0.82) contrast(1.06) drop-shadow(0 8px 16px rgba(0,0,0,0.75))' }} />
      <motion.div className="absolute left-[8%] top-[9%] w-[48%]" animate={bagged ? { x: '-160%', opacity: 0 } : { x: 0, opacity: 1 }} transition={{ delay: 2.4, duration: 1.6, ease: [0.5, 0, 0.6, 1] }} data-testid="ch5-shirt-men">
        <Img path={ART.shirtMen} className="w-full" style={{ filter: blendFilter }} />
        <AnimatePresence>
          {bagged && (
            <>
              <motion.div key="bag" className="absolute inset-[4%_-3%_-2%_-3%] rounded-t-[30%]" style={{ background: 'linear-gradient(180deg, rgba(196,208,218,0.26), rgba(168,182,194,0.42))', boxShadow: 'inset 0 0 0 1px rgba(215,224,230,0.32)' }} initial={{ opacity: 0, y: -20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8 }} />
              <motion.div key="tag" className="absolute -left-[6%] top-[34%] rotate-[-8deg] whitespace-nowrap bg-[#D9D1C1] px-2 py-1 font-serif-tc text-[12.5px] font-bold text-[#1D252D] shadow-[0_6px_14px_rgba(0,0,0,0.58)]" initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: 1 }} data-testid="ch5-shirt-tag">
                07:00 白鴿洗衣店二樓
              </motion.div>
            </>
          )}
        </AnimatePresence>
      </motion.div>
      <div className="absolute right-[6%] top-[10%] w-[40%]" data-testid="ch5-shirt-women">
        <Img path={ART.shirtWomen} className="w-full" style={{ filter: blendFilter }} />
      </div>
    </motion.div>
  )
}
