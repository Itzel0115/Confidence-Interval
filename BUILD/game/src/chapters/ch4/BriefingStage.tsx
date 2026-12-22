// CH4 上半場左欄：三個分頁。實景與投影片（S1–S6＋B8 原始表鏡像）／夜車時刻條（X6）／檔案與議程（DOC-15／16／17）。
// 第二輪場一（製作人 12/19）：21:06 進圖書室之前沒有「實景與投影片」那個分頁（tabs 決定有哪幾個）；登船時左欄疊一個歪一點的袖扣鏡頭小畫面。
// 進圖書室到 21:10 海爾開場之前，實景那一格是舊的圖書室插畫（plate），沒有「袖扣鏡頭」的標籤；036 才換成現在的圖書室鏡頭。
// 實景與投影片（CH4_LIBRARY_Claude.md）：一個 16:9 的袖扣鏡頭，整張橫的圖書室，投影片投在畫裡的銀幕上。
// 遠景看整個房間；拼詞塊時、或點銀幕／角落的按鈕，鏡頭拉近銀幕；「放大註腳」再拉近到銀幕最下面那一行。
// 寫 R（wide 為假）時只放一個窄鏡頭，固定在近景。取表時 RawMirror 佔滿鏡頭的範圍，左上角一個遠景子畫面。
import { AnimatePresence, motion } from 'framer-motion'
import { useEffect, useMemo, useRef, useState } from 'react'
import type { MouseEvent } from 'react'
import { audio } from '../../audio/AudioManager'
import { KestrelBriefingSlides } from '../../components/KestrelBriefingSlides'
import { ASSET, MediaImage, hasMedia } from '../../components/Media'
import { FILE_SRC, fileLayout, useBox } from './AaltoFile'
import { BoardingCutaway } from './BoardingCutaway'
import type { BoardView } from './BoardingCutaway'
import { Doc15, PaperDoc } from './Ch4Office'
import { sp4 } from './data'
import { LibraryCam } from './LibraryCam'
import { camRect, effectiveZoom, miniRect, nextZoom, viewFor } from './libraryView'
import type { Rect, Zoom } from './libraryView'

/** ship＝登船時（21:05 到 21:06）的船剖面，進圖書室就收掉 */
export type BriefTab = 'live' | 'train' | 'docs' | 'ship'
/** S0＝海爾開場時銀幕上只有產品名（036 到 035A），036E「都在這一頁上」才換到 S1 */
export type SlideId = 'S0' | 'S1' | 'S2' | 'S3' | 'S4' | 'S5' | 'S6' | 'B8'
export interface TrainView {
  /** 已回報的站數（2 凱瑟、3 瓦恩、4 倫德、5 中央） */
  known: 2 | 3 | 4 | 5
  /** 選的是「照今晚這三段」 */
  trend: boolean
  /** 最晚離開（21:00 起算分鐘） */
  wrap: number
  /** R2 做完：時刻條上有兩個估計和「最晚離開」的線 */
  estimates: boolean
  /** 21:31 之後中央車站那一列寫「還沒回報」 */
  overdue: boolean
}
/** 袖扣鏡頭小畫面（21:05 登船）：glow＝022B 時裡面的人亮一下 */
export interface CuffView {
  glow: boolean
}
export interface CaptureView {
  pct: number
  rows: number
  done: boolean
}

const BRASS = '#B59E78'

const TAB_ZH: Record<BriefTab, string> = { live: '實景與投影片', train: '夜車時刻條', docs: '檔案與議程', ship: '船剖面' }
function Tabs({ tab, onTab, live, tabs }: { tab: BriefTab; onTab: (t: BriefTab) => void; live?: boolean; tabs: BriefTab[] }) {
  const items = tabs.map((id) => [id, TAB_ZH[id]] as const)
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
  tabs,
  onTab,
  slide,
  footnote,
  onFootnote,
  capture,
  train,
  onTrend,
  onWrap,
  wide,
  prompting = false,
  plate = false,
  cuff = null,
  board = null,
}: {
  tab: BriefTab
  /** 有哪幾個分頁（21:06 之前沒有 live） */
  tabs: BriefTab[]
  onTab: (t: BriefTab) => void
  slide: SlideId
  footnote: boolean
  onFootnote?: () => void
  capture: CaptureView | null
  train: TrainView
  onTrend?: (v: boolean) => void
  onWrap?: (m: number) => void
  wide: boolean
  /** 提詞器的三排詞塊開著：鏡頭自動拉近，這一窗結束拉遠（小題、選項不算） */
  prompting?: boolean
  /** 實景那一格放舊的圖書室插畫（進圖書室到 036 之前） */
  plate?: boolean
  /** 登船時疊在左欄的袖扣鏡頭小畫面 */
  cuff?: CuffView | null
  /** 登船時「船剖面」分頁的內容（船內線的 ShipCutaway，整艘蓋著、逐格揭開） */
  board?: BoardView | null
}) {
  // 鏡頭的遠近放在這一層：切到別的分頁再切回來，距離不變
  const [zoom, setZoom] = useState<Zoom>(() => (prompting ? 'near' : 'far'))
  const prevPrompt = useRef(prompting)
  useEffect(() => {
    if (prevPrompt.current === prompting) return
    prevPrompt.current = prompting
    setZoom((z) => nextZoom(z, prompting ? 'prompt-on' : 'prompt-off'))
  }, [prompting])
  const prevFoot = useRef(footnote)
  useEffect(() => {
    if (!prevFoot.current && footnote) setZoom((z) => nextZoom(z, 'footnote'))
    prevFoot.current = footnote
  }, [footnote])
  const prevSlide = useRef(slide)
  useEffect(() => {
    if (prevSlide.current !== slide) {
      prevSlide.current = slide
      if (slide !== 'B8') audio.slideClick()
    }
    if (slide !== 'S6') setZoom((z) => nextZoom(z, 'leave-s6'))
  }, [slide])
  return (
    <div className="flex min-h-0 flex-1 flex-col" data-testid="ch4-briefing-stage">
      <Tabs tab={tab} tabs={tabs} onTab={onTab} live={!!capture && !capture.done} />
      <div className="relative min-h-0 flex-1 overflow-hidden">
        {tab === 'live' && tabs.includes('live') && (
          <AnimatePresence initial={false} mode="wait">
            {plate ? (
              <motion.div key="plate" className="absolute inset-0" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.45 }}>
                <LibraryPlate />
              </motion.div>
            ) : (
              <motion.div key="cam" className="absolute inset-0" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.45 }}>
                <LiveStage slide={slide} footnote={footnote} onFootnote={onFootnote} capture={capture} narrow={!wide} zoom={zoom} onToggle={() => setZoom((z) => nextZoom(z, 'toggle'))} />
              </motion.div>
            )}
          </AnimatePresence>
        )}
        {tab === 'train' && <TrainStrip v={train} onTrend={onTrend} onWrap={onWrap} />}
        {tab === 'docs' && <Docs />}
        {tab === 'ship' && board && <BoardingCutaway v={board} />}
        <AnimatePresence>{cuff && !board && <CuffCam glow={cuff.glow} />}</AnimatePresence>
      </div>
    </div>
  )
}

// ----------------------------------------------------------------- 進圖書室：舊的圖書室插畫（製作人 12/19 指定）
/** 從觀眾席後方看的定場畫面；不標「袖扣鏡頭」。16:9 放進左欄，上下留黑。暖身的詞塊在這張圖上拼。 */
export const LIBRARY_PLATE = 'il_sp4_01_library'
function LibraryPlate() {
  return (
    <div className="flex h-full w-full items-center justify-center bg-[#0B1117]" data-testid="ch4-library-plate">
      <div className="relative w-full" style={{ aspectRatio: '16 / 9', maxHeight: '100%' }}>
        <MediaImage path={ASSET.illustration(LIBRARY_PLATE)} alt="子午線號七層圖書室" className="absolute inset-0 h-full w-full object-cover" fallback={<div className="absolute inset-0 bg-[#141C24]" />} />
        <div className="pointer-events-none absolute left-2 top-2 bg-[#0D141A]/80 px-2 py-0.5 font-serif-tc text-[11px] tracking-[0.2em] text-[#D6CEBE]">21:06 子午線號七層圖書室</div>
      </div>
    </div>
  )
}

// ----------------------------------------------------------------- 登船：袖扣鏡頭小畫面
/** il_sp4_05_gangway_guards：從棧橋下往上看登船口，上面站著三個人（中間那個雙手交握）。鏡頭有點斜，所以小畫面微微歪一點。
 *  三個人的位置量自原圖（1920×1080），022B 時亮一下。 */
export const CUFF_PLATE = 'il_sp4_05_gangway_guards'
export const CUFF_PEOPLE = [
  { x: 1118, y: 268, r: 120 },
  { x: 1408, y: 220, r: 150 },
  { x: 1650, y: 258, r: 105 },
]
function CuffCam({ glow }: { glow: boolean }) {
  return (
    <motion.div
      className="absolute bottom-3 right-3 z-10 w-[42%] min-w-[180px] max-w-[380px] shadow-[0_16px_34px_rgba(0,0,0,0.65)]"
      style={{ rotate: -2.5, outline: '1px solid rgba(200,166,121,0.5)' }}
      initial={{ opacity: 0, scale: 0.86, y: 14 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
      data-testid="ch4-cuff-cam"
      data-glow={glow ? 1 : 0}
    >
      <div className="relative w-full overflow-hidden" style={{ aspectRatio: '16 / 9' }}>
        <MediaImage path={ASSET.illustration(CUFF_PLATE)} alt="袖扣鏡頭：登船口" className="absolute inset-0 h-full w-full object-cover" fallback={<div className="absolute inset-0 bg-[#141C24]" />} />
        <svg viewBox="0 0 1920 1080" className="pointer-events-none absolute inset-0 h-full w-full" aria-hidden>
          {CUFF_PEOPLE.map((p, i) => (
            <motion.ellipse
              key={i}
              cx={p.x}
              cy={p.y + 40}
              rx={p.r * 0.75}
              ry={p.r * 1.45}
              fill="rgba(241,202,135,0.18)"
              stroke="rgba(241,202,135,0.85)"
              strokeWidth="6"
              initial={false}
              animate={{ opacity: glow ? [0, 1, 0.35, 1, 0] : 0 }}
              transition={{ duration: 2.2, ease: 'easeInOut' }}
            />
          ))}
        </svg>
        <div className="pointer-events-none absolute left-1.5 top-1.5 bg-[#0D141A]/80 px-1.5 py-px font-serif-tc text-[11px] tracking-[0.2em] text-[#D6CEBE]">袖扣鏡頭</div>
      </div>
    </motion.div>
  )
}

// ----------------------------------------------------------------- 實景：袖扣鏡頭
/** 用滑鼠按的按鈕放開焦點，免得之後按空白鍵跳台詞時又按到它；鍵盤操作（Tab、Enter）照常 */
const blurIfMouse = (e: MouseEvent<HTMLButtonElement>) => {
  if (e.detail > 0) e.currentTarget.blur()
}
const CAM_LABEL = 'pointer-events-none absolute left-2 top-2 bg-[#0D141A]/80 px-2 py-0.5 font-serif-tc text-[11px] tracking-[0.2em] text-[#D6CEBE]'
const CAM_BTN = 'btn !bg-[#0D141A]/85 !px-2 !py-0.5 !text-[11.5px] !text-[#E4DFD4]'

function LiveStage({
  slide,
  footnote,
  onFootnote,
  capture,
  narrow,
  zoom,
  onToggle,
}: {
  slide: SlideId
  footnote: boolean
  onFootnote?: () => void
  capture: CaptureView | null
  narrow: boolean
  zoom: Zoom
  onToggle: () => void
}) {
  const [ref, area] = useBox<HTMLDivElement>()
  // 取表時銀幕上還是最後一張投影片（遠景子畫面裡看得到）
  const last = useRef<Exclude<SlideId, 'B8'>>('S1')
  if (slide !== 'B8') last.current = slide
  const shown = last.current
  const raw = slide === 'B8'
  const ez = effectiveZoom(zoom, narrow)
  const cam = area.w > 0 ? camRect(area.w, area.h, narrow) : null
  const screen =
    (narrowCam: boolean) =>
    ({ w, h }: { w: number; h: number }) => (
      <AnimatePresence mode="wait" initial={false}>
        <motion.div key={shown} className="absolute inset-0" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.28 }}>
          <KestrelBriefingSlides id={shown} data={sp4()} surface="projector" footnote={footnote} size={{ w, h }} narrow={narrowCam} />
        </motion.div>
      </AnimatePresence>
    )
  // 場二：零誤報那一頁（S1）038 之後也要點註腳才進 R1（製作人 12/18）
  const showFootBtn = !raw && (shown === 'S6' || shown === 'S1') && !footnote && !!onFootnote
  const mirror = raw && cam ? (narrow ? { x: 0, y: 0, w: area.w, h: area.h } : cam) : null
  const mini = mirror ? miniRect(mirror.w) : null
  return (
    <div ref={ref} className="relative h-full w-full" data-testid="ch4-live" data-zoom={ez} data-narrow={narrow ? '1' : '0'}>
      <AnimatePresence initial={false}>
        {cam && !raw && (
          <motion.div
            key="cam"
            className="absolute"
            style={{ left: cam.x, top: cam.y, width: cam.w, height: cam.h }}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.3 }}
            data-testid="ch4-library-cam"
          >
            <LibraryCam
              key={narrow ? 'narrow' : 'wide'}
              view={viewFor(ez, cam.w / cam.h, narrow)}
              zoomKey={narrow ? 'narrow' : ez}
              screen={screen(narrow)}
              onScreenClick={narrow ? undefined : onToggle}
              className="absolute inset-0"
            />
            <div className={CAM_LABEL}>袖扣鏡頭・七層圖書室</div>
            <div className="absolute bottom-2 right-2 flex gap-1.5">
              {showFootBtn && (
                <button
                  className={`${CAM_BTN} !bg-[#1D252D] !text-[#F1ECE2]`}
                  onClick={(e) => {
                    blurIfMouse(e)
                    onFootnote?.()
                  }}
                  data-testid="s6-zoom"
                >
                  放大註腳
                </button>
              )}
              {!narrow && (
                <button
                  className={CAM_BTN}
                  onClick={(e) => {
                    blurIfMouse(e)
                    audio.uiTick()
                    onToggle()
                  }}
                  aria-pressed={ez !== 'far'}
                  data-testid="lib-zoom"
                >
                  {ez === 'far' ? '拉近銀幕' : '拉遠'}
                </button>
              )}
            </div>
          </motion.div>
        )}
        {mirror && mini && (
          <motion.div
            key="mirror"
            className="absolute"
            style={{ left: mirror.x, top: mirror.y, width: mirror.w, height: mirror.h }}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.3 }}
          >
            <RawMirror capture={capture} inset={mini} side={!narrow} />
            <div className="absolute overflow-hidden" style={{ left: mini.x, top: mini.y, width: mini.w, height: mini.h, boxShadow: '0 0 0 1px rgba(200,166,121,0.45)' }} data-testid="lib-mini">
              <LibraryCam view={viewFor('far', mini.w / mini.h)} zoomKey="mini" screen={screen(false)} className="absolute inset-0" testId="lib-mini-cam" />
              <div className="pointer-events-none absolute left-1 top-1 bg-[#0D141A]/80 px-1.5 font-serif-tc text-[10.5px] tracking-[0.12em] text-[#D6CEBE]">袖扣鏡頭・七層圖書室</div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

// ----------------------------------------------------------------- 投影片（共用元件 KestrelBriefingSlides，S0–S6 與 CH5 同步）
// 見 src/components/KestrelBriefingSlides.tsx

// ----------------------------------------------------------------- B8 原始表鏡像（90 秒擷取儀表化＋全寬可捲動斑馬紋表＋279→280 斷崖黃銅標記）
type MirrorRange = 'top' | 'mid' | 'tail'
const MIRROR_RANGES: { id: MirrorRange; short: string; label: string; start: number }[] = [
  { id: 'top', short: '前段', label: '前段 1–60', start: 0 },
  { id: 'mid', short: '中段', label: '中段 265–324', start: 264 },
  { id: 'tail', short: '尾段', label: '尾段 541–600', start: 540 },
]
function RawMirror({ capture, inset, side }: { capture: CaptureView | null; inset: Rect; side: boolean }) {
  const t = sp4()
  const rows = useMemo(() => [...t.kestrel_rows].sort((a, b) => a[10] - b[10]), [t])
  const [range, setRange] = useState<MirrorRange>('mid')
  const got = capture?.rows ?? 0
  const pct = capture?.pct ?? 0
  const pctNum = Math.round(pct * 100)
  const remainSec = capture?.done ? 0 : Math.max(0, Math.round((1 - pct) * 90))
  const page = Math.min(19, Math.floor(pct * 20))
  const view = useMemo(() => {
    if (capture?.done) {
      const start = MIRROR_RANGES.find((r) => r.id === range)?.start ?? 264
      return rows.slice(start, start + 60)
    }
    const start = Math.max(0, Math.min(570, page * 30 - 6))
    return rows.slice(start, start + 30)
  }, [capture?.done, page, range, rows])
  const title = <span className="font-serif-tc text-[13px] tracking-[0.18em] text-[#DCD4C4] 2xl:text-[14px]">原始驗證表・鏡像</span>
  const badge = (
    <span
      className="shrink-0 border px-1.5 py-px font-serif-tc text-[10.5px] tracking-[0.12em]"
      style={
        capture?.done
          ? { borderColor: '#64807A', color: '#88A49E', background: 'rgba(100,128,122,0.14)' }
          : { borderColor: 'rgba(181,158,120,0.45)', color: '#B59E78', background: 'rgba(181,158,120,0.08)' }
      }
    >
      {capture?.done ? '已存檔' : '鏡像中'}
    </span>
  )
  const count = (
    <span className="font-mono text-[11px] tabular text-[#8E9BA3] 2xl:text-[12px]" data-testid="ch4-capture-count">
      第 {page + 1} / 20 頁 ・ {got} 列
    </span>
  )
  const bar = (
    <div className="h-[6px] flex-1 bg-[#18232D]">
      <motion.div
        className="h-full"
        style={{ background: capture?.done ? '#64807A' : BRASS }}
        animate={{ width: `${pct * 100}%` }}
        transition={{ duration: 0.3 }}
        data-testid="ch4-capture-bar"
      />
    </div>
  )
  const note = (
    <div className="text-[11.5px] leading-relaxed text-[#8E9BA3] 2xl:text-[12px]">
      {capture?.done ? '擷取完成。表格關上之後，這些列還在米洛手上。' : '米洛的第二條連線撐大約九十秒。'}
    </div>
  )
  const rangeBar = capture?.done ? (
    <div className="flex flex-wrap items-center gap-1" data-testid="ch4-mirror-ranges">
      {MIRROR_RANGES.map((r) => {
        const active = range === r.id
        return (
          <button
            key={r.id}
            type="button"
            onClick={() => {
              audio.uiTick()
              setRange(r.id)
            }}
            className="border px-2 py-0.5 font-serif-tc text-[11px] transition-colors 2xl:text-[12px]"
            style={{
              background: active ? '#1F2C38' : '#0E161E',
              borderColor: active ? '#B59E78' : 'rgba(181,158,120,0.24)',
              color: active ? '#ECE5D8' : '#8E9BA3',
            }}
          >
            {side ? r.label : r.short}
          </button>
        )
      })}
    </div>
  ) : null
  const cols = side
    ? 'grid-cols-[0.75fr_0.85fr_0.85fr_0.8fr_0.95fr_1.1fr_1.45fr]'
    : 'grid-cols-[0.8fr_0.85fr_0.85fr_0.8fr_0.95fr_1.15fr]'
  const table = (
    <div className={`min-h-0 flex-1 overflow-y-auto font-mono tabular w-full ${side ? 'text-[13px] 2xl:text-[14px]' : 'text-[12px] 2xl:text-[13px]'}`}>
      <div
        className={`sticky top-0 z-10 grid ${cols} gap-x-2 border-b border-[#B59E78]/30 bg-[#0A1118] text-[#8E9BA3] ${
          side ? 'px-3 py-1.5 text-[11.5px] 2xl:text-[12.5px]' : 'px-2.5 py-1.5 text-[11px] 2xl:text-[11.5px]'
        }`}
      >
        <span>排名</span>
        <span className="text-right">列號</span>
        <span className="text-right">gv7_n</span>
        <span className="text-right">趟數</span>
        <span className="text-right">退票</span>
        <span className="text-right">分數</span>
        {side && <span className="text-right">註記</span>}
      </div>
      {view.map((r, idx) => {
        const is279 = r[10] === 279
        const is280 = r[10] === 280
        const cliff = is279 || is280
        return (
          <div
            key={r[0]}
            className={`grid ${cols} items-center gap-x-2 ${side ? 'px-3 py-[4.5px] 2xl:py-[6px]' : 'px-2.5 py-[3.5px] 2xl:py-[5px]'} ${
              !cliff && idx % 2 === 1 ? 'bg-[#121B23]/60' : ''
            }`}
            style={
              cliff
                ? {
                    background: is279 ? 'rgba(181,158,120,0.18)' : 'rgba(158,79,76,0.26)',
                    borderLeft: `3px solid ${is279 ? '#B59E78' : '#BF7A76'}`,
                    color: '#ECE5D8',
                  }
                : undefined
            }
            data-rank={r[10]}
            data-cliff={cliff ? 1 : 0}
          >
            <span className="text-[#9AABB5]">{r[10]}</span>
            <span className="text-right">{r[0]}</span>
            <span className="text-right">{r[1]}</span>
            <span className="text-right">{r[2]}</span>
            <span className="text-right">{r[6].toFixed(2)}</span>
            <span className="text-right font-semibold" style={cliff ? { color: is279 ? '#EFE8D8' : '#DDA9A5' } : undefined}>
              {r[9].toFixed(3)}
            </span>
            {side && (
              <span className="truncate text-right font-serif-tc text-[11px] 2xl:text-[12px]" style={{ color: is279 ? '#C8B18A' : is280 ? '#CF8B87' : 'transparent' }}>
                {is279 ? '◀ 分數斷崖' : is280 ? '◀ 中間無人' : ''}
              </span>
            )}
          </div>
        )
      })}
    </div>
  )
  if (side)
    return (
      <div className="flex h-full border border-[#B59E78]/20 bg-[#0C141B] text-[#D4CEC2]" data-testid="ch4-raw-mirror">
        {/* 左側：90 秒即時擷取狀態儀表＋欄位說明（消除子畫面下方黑空） */}
        <div
          className="flex shrink-0 flex-col gap-2.5 pb-3 pr-3"
          style={{ width: Math.max(256, inset.x + inset.w + 18), paddingLeft: inset.x, paddingTop: inset.y + inset.h + 12 }}
          data-testid="ch4-mirror-hud"
        >
          <div className="flex items-center justify-between gap-2">
            {title}
            {badge}
          </div>
          <div className="border border-[#B59E78]/20 bg-[#091016] p-2.5">
            <div className="mb-1 flex items-baseline justify-between font-mono text-[11px]">
              <span className="font-serif-tc text-[#8E9BA3]">擷取進度</span>
              <span className="text-[14px] font-semibold text-[#DCD4C4]">{pctNum}%</span>
            </div>
            <div className="flex items-center">{bar}</div>
            <div className="mt-2.5 grid grid-cols-2 gap-1.5 border-t border-[#B59E78]/15 pt-2">
              <div className="bg-[#101820] px-2 py-1.5">
                <div className="font-serif-tc text-[10.5px] text-[#7F8D96]">已抓列數</div>
                <div className="font-mono text-[13px] text-[#DCD4C4]">
                  {got} <span className="text-[10.5px] text-[#7F8D96]">/ 600</span>
                </div>
              </div>
              <div className="bg-[#101820] px-2 py-1.5">
                <div className="font-serif-tc text-[10.5px] text-[#7F8D96]">剩餘連線</div>
                <div className="font-mono text-[13px]" style={{ color: remainSec <= 15 && !capture?.done ? '#BF7A76' : '#B59E78' }}>
                  {remainSec} 秒
                </div>
              </div>
            </div>
            <div className="mt-2 border-t border-[#B59E78]/15 pt-1.5">{count}</div>
          </div>
          <div className="border border-[#B59E78]/15 bg-[#091016]/85 px-2.5 py-2 text-[11px] leading-[1.6] text-[#8E9BA3] 2xl:text-[12px]">
            <div className="mb-1 font-serif-tc text-[10.5px] tracking-[0.18em] text-[#B59E78]">欄位對照</div>
            <div className="grid grid-cols-[4.2em_1fr] gap-y-0.5">
              <span className="font-mono text-[#DCD4C4]">gv7_n</span>
              <span className="font-serif-tc">訂票紀錄裡標著 GV-7 的筆數</span>
              <span className="font-mono text-[#DCD4C4]">趟數</span>
              <span className="font-serif-tc">近一年訂票總趟數</span>
              <span className="font-mono text-[#DCD4C4]">退票</span>
              <span className="font-serif-tc">退改票比率</span>
              <span className="font-mono text-[#DCD4C4]">分數</span>
              <span className="font-serif-tc">紅隼模型輸出分數</span>
            </div>
          </div>
          <div className="mt-auto">{note}</div>
        </div>
        <div className="flex min-w-0 flex-1 flex-col" style={{ boxShadow: 'inset 1px 0 0 rgba(181,158,120,0.18)' }}>
          <div className="flex shrink-0 items-center justify-between gap-2 border-b border-[#B59E78]/20 bg-[#0A1118]/90 px-3 py-2">
            <div className="flex items-center gap-2">
              <span className="font-serif-tc text-[11.5px] tracking-[0.12em] text-[#8E9BA3]">檢視區段</span>
              {rangeBar ?? <span className="font-mono text-[11px] text-[#B59E78]">即時捲動擷取中…</span>}
            </div>
            <span className="font-mono text-[11px] text-[#7F8D96]">共 600 列・依分數排序</span>
          </div>
          {table}
        </div>
      </div>
    )
  /* 寫 R 窄欄：將擷取摘要與區段按鈕並排於左上角 lib-mini 右側，消除上方與右側黑空，表格滿寬滿高可捲動 */
  return (
    <div className="flex h-full flex-col border border-[#B59E78]/20 bg-[#0C141B] text-[#D4CEC2]" data-testid="ch4-raw-mirror">
      <div
        className="flex shrink-0 flex-col justify-between gap-1.5 border-b border-[#B59E78]/20 bg-[#0A1118]/85 pb-2 pr-3"
        style={{ minHeight: inset.y + inset.h + 10, paddingLeft: inset.x + inset.w + 12, paddingTop: inset.y }}
      >
        <div className="flex items-center justify-between gap-1.5">
          {title}
          {badge}
        </div>
        <div className="flex items-center gap-2">
          {bar}
          <span className="shrink-0 font-mono text-[11.5px] font-semibold text-[#DCD4C4]">{pctNum}%</span>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-1.5">
          {count}
          {rangeBar}
        </div>
      </div>
      {table}
      <div className="shrink-0 border-t border-[#B59E78]/15 bg-[#0A1118]/80 px-2.5 py-1.5">{note}</div>
    </div>
  )
}

// ----------------------------------------------------------------- 夜車時刻條（冷暗諜戰風險儀表板）
// 頂部五站橫向鐵路進度條＋中部雙 KPI 對比卡與半透明常態鐘形機率山丘＋底部「最晚離開」互動滑桿。
export const TRAIN_SOURCE = '過去的紀錄：誤點夜車一段平均追回 4 分鐘'
/** 三個預設時間（21:00 起算分鐘） */
export const WRAPS: [number, string, string][] = [
  [50, '21:50', '21:50 保守'],
  [55, '21:55', '21:55 折衷'],
  [65, '22:05', '22:05 等散會'],
]
export const hm = (m: number) => {
  const r = Math.round(m)
  return `${21 + Math.floor(r / 60)}:${String(((r % 60) + 60) % 60).padStart(2, '0')}`
}
const hmClock = (min: number) => `${Math.floor(min / 60)}:${String(min % 60).padStart(2, '0')}`
const toMin = (hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number)
  return h * 60 + m
}
const T_MIN = 10 // 21:10
const T_MAX = 88 // 22:28
const SVG_W = 800
const BASE_Y = 108
const PEAK_H = 76
const xPctOfMin = (m: number) => ((Math.min(T_MAX, Math.max(T_MIN, m)) - T_MIN) / (T_MAX - T_MIN)) * 100
const xOfMin = (m: number) => (xPctOfMin(m) / 100) * SVG_W

/** 依真實均值與標準差畫出常態鐘形機率曲線（正規化峰高 PEAK_H，平滑封閉路徑） */
function bellPath(muMin: number, sdMin: number): string {
  const sd = Math.max(1.8, sdMin)
  const steps = 64
  const pts: string[] = []
  for (let i = 0; i <= steps; i++) {
    const m = T_MIN + ((T_MAX - T_MIN) * i) / steps
    const z = (m - muMin) / sd
    const dens = Math.exp(-0.5 * z * z)
    const x = xOfMin(m)
    const y = BASE_Y - dens * PEAK_H
    pts.push(`${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`)
  }
  return `${pts.join(' ')} L ${xOfMin(T_MAX).toFixed(1)} ${BASE_Y} L ${xOfMin(T_MIN).toFixed(1)} ${BASE_Y} Z`
}

function wrapAdvice(m: number): { color: string; text: string } {
  const txt = hm(m)
  if (m <= 50)
    return {
      color: '#88A49E',
      text: `安全撤離（${txt}）：在今晚加速趨勢的最早登船時間（21:50）前離席，撤離餘裕最高，但若問答拖長會提早收尾。`,
    }
  if (m <= 55)
    return {
      color: '#B59E78',
      text: `折衷方案（${txt}）：能多留幾分鐘問夫人的問題，但已逼近真博士可能提前登船的區間，離席時可能被佩爾攔一下。`,
    }
  return {
    color: '#BF7A76',
    text: `高風險（${txt}）：幾乎撐到散會才走，照今晚追回速度，真博士極可能在奧斯卡離開前就抵達登船口。`,
  }
}

function TrainStrip({ v, onTrend, onWrap }: { v: TrainView; onTrend?: (b: boolean) => void; onWrap?: (m: number) => void }) {
  const t = sp4()
  const st = t.train.stations
  const f = t.train.forecasts
  const est = v.estimates && v.known >= 4
  const pct0 = (p: number) => `${Math.round(p * 100)}%`
  const [box, area] = useBox<HTMLDivElement>()
  const narrow = area.w > 0 && area.w < 560
  const ticks = narrow ? [20, 40, 60, 80] : [10, 20, 30, 40, 50, 60, 70, 80]
  const lastIdx = Math.min(st.length - 1, Math.max(0, v.known - 1))
  const fillPct = (lastIdx / (st.length - 1)) * 100
  const advice = wrapAdvice(v.wrap)
  const wrapPct = xPctOfMin(v.wrap)
  const wrapBoxPct = Math.max(10, Math.min(90, wrapPct))

  return (
    <div
      ref={box}
      className="flex h-full flex-col gap-2.5 overflow-y-auto border border-[#B59E78]/20 bg-[#0C141B] px-4 py-3"
      data-testid="ch4-train-strip"
      data-narrow={narrow ? 1 : 0}
      data-known={v.known}
      data-estimates={est ? 1 : 0}
    >
      {/* 標題與五站橫向鐵路加速進度條 */}
      <div className="shrink-0">
        <div className="mb-1.5 flex flex-wrap items-baseline justify-between gap-2">
          <span className="font-serif-tc text-[13px] tracking-[0.16em] text-[#DCD4C4]">
            {v.known >= 4 ? 'N37 夜車・真博士正在加速追回誤點' : 'N37 夜車・阿爾托博士'}
          </span>
          {v.known >= 3 && (
            <span className="font-serif-tc text-[11.5px] text-[#BF7A76]">
              原本晚 {st[0].late} 分 → {st[lastIdx].station}只剩晚 {st[lastIdx].late} 分{v.known >= 4 ? '（連追三段）' : ''}
            </span>
          )}
        </div>
        <div className="relative grid grid-cols-5 pb-1 pt-2.5" data-testid="train-track">
          {/* 鐵軌底線與進度填色 */}
          <div className="pointer-events-none absolute left-[10%] right-[10%] top-[24px] h-[2px] bg-[#1E2B36]">
            <div
              className="h-full transition-all duration-500"
              style={{ width: `${fillPct}%`, background: 'linear-gradient(90deg, #526A75, #9A8666, #9E4F4C)' }}
            />
          </div>
          {st.map((s, i) => {
            const known = i < v.known
            const isNow = known && i === v.known - 1
            const overdue = !known && i === 4 && v.overdue
            const delta = s.delta !== null ? -s.delta : null
            const actClock = hmClock(toMin(s.sched) + s.late)
            return (
              <div key={s.station} className="relative z-[2] text-center" data-row={i} data-known={known ? 1 : 0}>
                {/* 站間追回徽章 */}
                {i > 0 && known && delta !== null && (
                  <span className="absolute -top-2 -left-[22%] whitespace-nowrap border border-[#9E4F4C]/45 bg-[#9E4F4C]/18 px-1.5 py-px font-mono text-[10px] text-[#CFA09D]">
                    {narrow ? `-${delta}分` : `追回 ${delta} 分`}
                  </span>
                )}
                {!known && i === 4 && (
                  <span
                    className={`absolute -top-2 -left-[22%] whitespace-nowrap border px-1.5 py-px font-serif-tc text-[10px] ${
                      overdue
                        ? 'border-[#9E4F4C]/60 bg-[#9E4F4C]/22 text-[#BF7A76]'
                        : 'border-dashed border-[#4A5964] bg-transparent text-[#7F8D96]'
                    }`}
                    data-testid={overdue ? 'train-overdue' : undefined}
                  >
                    {overdue ? '還沒回報' : '預測？'}
                  </span>
                )}
                {/* 站點圓點 */}
                <div
                  className="mx-auto mb-1.5 mt-2 h-3 w-3 rounded-full border-[1.8px] transition-all"
                  style={
                    isNow
                      ? { background: '#DCD4C4', borderColor: '#B59E78', boxShadow: '0 0 10px rgba(220,212,196,0.7)' }
                      : known
                        ? { background: '#15202A', borderColor: '#6E818C' }
                        : { background: '#101820', borderColor: '#4A5964', borderStyle: 'dashed' }
                  }
                />
                <div className={`font-serif-tc ${narrow ? 'text-[11px]' : 'text-[12.5px]'} ${isNow ? 'text-[#DCD4C4]' : known ? 'text-[#D4CEC2]' : 'text-[#7F8D96]'}`}>
                  {s.station}
                  {isNow && !narrow && v.known < 5 ? '（剛過）' : ''}
                </div>
                <div className={`font-mono ${narrow ? 'text-[10px]' : 'text-[11px]'} ${isNow ? 'text-[#B59E78]' : 'text-[#7F8D96]'}`}>
                  {known ? `${actClock}（晚${s.late}）` : overdue ? '還沒回報' : `表定 ${s.sched}`}
                </div>
              </div>
            )
          })}
        </div>
      </div>

      {/* 中部雙 KPI 對比卡 */}
      {v.known >= 3 && (
        <div className={`grid shrink-0 gap-2.5 ${v.known === 4 && est && !narrow ? 'grid-cols-2' : 'grid-cols-1'}`}>
          {v.known === 3 && (
            <div className="flex items-center justify-between border border-[#B59E78]/45 bg-[#131E27] px-3.5 py-2" style={{ boxShadow: 'inset 2px 0 0 #B59E78' }}>
              <div>
                <div className="font-serif-tc text-[12px] text-[#DCD4C4]">照過去紀錄（每段平均追 4 分）</div>
                <div className="font-serif-tc text-[11.5px] text-[#7F8D96]">
                  預計 <b className="font-mono text-[#D4CEC2]">{hm(f.vaern_model.lib - 1260)}</b> 進圖書室 ・ 最早{' '}
                  <b className="font-mono text-[#D4CEC2]">{hm(f.vaern_model.gang_lo90 - 1260)}</b> 到登船口
                </div>
              </div>
              <div className="text-right">
                <div className="font-mono text-[23px] font-semibold leading-none text-[#8597A4]">{pct0(f.vaern_model.p2205)}</div>
                <div className="mt-0.5 font-serif-tc text-[10.5px] text-[#7F8D96]">散會前撞上</div>
              </div>
            </div>
          )}

          {v.known === 4 && !est && (
            <div className="flex items-center justify-between border border-[#B59E78]/45 bg-[#131E27] px-3.5 py-2" style={{ boxShadow: 'inset 2px 0 0 #B59E78' }}>
              <div>
                <div className="font-serif-tc text-[12px] text-[#DCD4C4]">照過去紀錄（尚未納入今晚三段趨勢）</div>
                <div className="font-serif-tc text-[11.5px] text-[#7F8D96]">
                  預計 <b className="font-mono text-[#D4CEC2]">{hm(f.lund_model.lib - 1260)}</b> 進圖書室
                </div>
              </div>
              <div className="text-right">
                <div className="font-mono text-[23px] font-semibold leading-none text-[#8597A4]">{pct0(f.lund_model.p2205)}</div>
                <div className="mt-0.5 font-serif-tc text-[10.5px] text-[#7F8D96]">散會前撞上</div>
              </div>
            </div>
          )}

          {v.known === 4 && est && (
            <>
              <button
                type="button"
                disabled={!onTrend}
                onClick={() => {
                  audio.uiTick()
                  onTrend?.(false)
                }}
                className="flex items-center justify-between border px-3.5 py-2 text-left transition-all disabled:cursor-default"
                style={{
                  background: !v.trend ? '#16222D' : '#101922',
                  borderColor: !v.trend ? '#B59E78' : 'rgba(181,158,120,0.18)',
                  boxShadow: !v.trend ? 'inset 2px 0 0 #B59E78' : undefined,
                }}
                data-testid="train-model"
              >
                <div className="min-w-0 pr-2">
                  <div className="font-serif-tc text-[12px] text-[#7F8D96]">照過去紀錄（每段平均追 4 分）</div>
                  <div className="mt-0.5 font-serif-tc text-[11.5px] text-[#7F8D96]">
                    預計 <b className="font-mono text-[#D4CEC2]">{hm(f.lund_model.lib - 1260)}</b> 進圖書室 ・ 最早{' '}
                    <b className="font-mono text-[#D4CEC2]">{hm(f.lund_model.gang_lo90 - 1260)}</b> 到登船口
                  </div>
                </div>
                <div className="shrink-0 text-right">
                  <div className="font-mono text-[24px] font-semibold leading-none text-[#8597A4]">{pct0(f.lund_model.p2205)}</div>
                  <div className="mt-0.5 font-serif-tc text-[10.5px] text-[#7F8D96]">散會前撞上</div>
                </div>
              </button>

              <button
                type="button"
                disabled={!onTrend}
                onClick={() => {
                  audio.uiTick()
                  onTrend?.(true)
                }}
                className="flex items-center justify-between border px-3.5 py-2 text-left transition-all disabled:cursor-default"
                style={{
                  background: v.trend ? '#16222D' : '#101922',
                  borderColor: v.trend ? '#BF7A76' : 'rgba(181,158,120,0.18)',
                  boxShadow: v.trend ? 'inset 2px 0 0 #BF7A76' : undefined,
                }}
                data-testid="train-trend"
              >
                <div className="min-w-0 pr-2">
                  <div className="font-serif-tc text-[12px] text-[#BF7A76]">照今晚這三段（正在加速追誤點）</div>
                  <div className="mt-0.5 font-serif-tc text-[11.5px] text-[#7F8D96]">
                    預計 <b className="font-mono text-[#D4CEC2]">{hm(f.lund_trend.lib - 1260)}</b> 進圖書室 ・ 最早{' '}
                    <b className="font-mono text-[#BF7A76]">{hm(f.lund_trend.gang_lo90 - 1260)}</b> 到登船口
                  </div>
                </div>
                <div className="shrink-0 text-right">
                  <div className="font-mono text-[24px] font-semibold leading-none text-[#BF7A76]">{pct0(f.lund_trend.p2205)}</div>
                  <div className="mt-0.5 font-serif-tc text-[10.5px] text-[#BF7A76]">風險翻倍</div>
                </div>
              </button>
            </>
          )}

          {v.known >= 5 && (
            <div className="flex items-center justify-between border border-[#9E4F4C]/60 bg-[#161D24] px-3.5 py-2" style={{ boxShadow: 'inset 2px 0 0 #BF7A76' }}>
              <div>
                <div className="font-serif-tc text-[12px] text-[#BF7A76]">中央車站已到站・真博士正前往碼頭</div>
                <div className="font-serif-tc text-[11.5px] text-[#7F8D96]">
                  預計 <b className="font-mono text-[#DCD4C4]">{hm(f.central_known.lib - 1260)}</b> 走進七層圖書室
                </div>
              </div>
              <div className="text-right">
                <div className="font-mono text-[22px] font-semibold leading-none text-[#BF7A76]">{hm(f.central_known.gang - 1260)}</div>
                <div className="mt-0.5 font-serif-tc text-[10.5px] text-[#BF7A76]">抵達登船口</div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* 鐘形機率山丘時間軸（SVG 僅畫幾何曲線與色帶，文字採 HTML 疊層確保窄欄零變形、零重疊） */}
      {v.known >= 3 && (
        <div
          className="relative flex min-h-[156px] flex-1 flex-col border border-[#B59E78]/18 bg-[#091016] px-3.5 pb-1.5 pt-2"
          data-testid="train-timeline"
        >
          <div className="mb-1 flex flex-wrap items-center justify-between gap-2 font-serif-tc text-[11px] text-[#7F8D96]">
            <span>{narrow ? '真博士進圖書室機率分布' : '真博士走到七層圖書室的可能時間分布（山丘越高＝越可能在那時出現）'}</span>
            {!narrow && (
              <span>
                <span className="text-[#88A49E]">■</span> 較安全　<span className="text-[#BF7A76]">■</span> 說明會內撞面區
              </span>
            )}
          </div>
          <div className="relative min-h-[104px] flex-1">
            <svg className="absolute inset-0 h-full w-full" viewBox={`0 0 ${SVG_W} ${BASE_Y + 2}`} preserveAspectRatio="none">
              {/* 說明會區間 21:10-22:05 與高風險撞面區 21:50-22:05 */}
              <rect x={xOfMin(10)} y={0} width={xOfMin(65) - xOfMin(10)} height={BASE_Y} fill="rgba(181,158,120,0.06)" />
              <rect x={xOfMin(50)} y={0} width={xOfMin(65) - xOfMin(50)} height={BASE_Y} fill="rgba(158,79,76,0.12)" />
              {/* 22:05 散會虛線 */}
              <line x1={xOfMin(65)} y1={0} x2={xOfMin(65)} y2={BASE_Y} stroke="rgba(181,158,120,0.55)" strokeDasharray="4 4" strokeWidth="1.4" vectorEffect="non-scaling-stroke" />

              {/* 鐘形機率曲線（依 sp4().train.forecasts 真實繪製） */}
              {v.known === 3 && (
                <path
                  d={bellPath(f.vaern_model.lib - 1260, f.vaern_model.sd_lib)}
                  fill="rgba(127,141,150,0.22)"
                  stroke="#8597A4"
                  strokeWidth="1.8"
                  vectorEffect="non-scaling-stroke"
                  data-testid="train-est-model"
                  data-on={1}
                />
              )}
              {v.known === 4 && (
                <path
                  d={bellPath(f.lund_model.lib - 1260, f.lund_model.sd_lib)}
                  fill="rgba(127,141,150,0.18)"
                  stroke="#7F8D96"
                  strokeWidth="1.6"
                  vectorEffect="non-scaling-stroke"
                  opacity={est && v.trend ? 0.4 : 1}
                  style={{ transition: 'opacity 0.25s ease' }}
                  data-testid="train-est-model"
                  data-on={!est || !v.trend ? 1 : 0}
                />
              )}
              {v.known === 4 && est && (
                <path
                  d={bellPath(f.lund_trend.lib - 1260, f.lund_trend.sd_lib)}
                  fill="rgba(158,79,76,0.28)"
                  stroke="#B8706C"
                  strokeWidth="2"
                  vectorEffect="non-scaling-stroke"
                  opacity={v.trend ? 1 : 0.28}
                  style={{ transition: 'opacity 0.25s ease' }}
                  data-testid="train-est-trend"
                  data-on={v.trend ? 1 : 0}
                />
              )}
              {v.known >= 5 && (
                <path
                  d={bellPath(f.central_known.lib - 1260, f.central_known.sd_lib)}
                  fill="rgba(158,79,76,0.34)"
                  stroke="#BF7A76"
                  strokeWidth="2"
                  vectorEffect="non-scaling-stroke"
                  data-testid="train-est-known"
                  data-on={1}
                />
              )}

              {/* 最晚離開舊黃銅垂直警戒線 */}
              {v.estimates && (
                <line
                  x1={xOfMin(v.wrap)}
                  y1={0}
                  x2={xOfMin(v.wrap)}
                  y2={BASE_Y}
                  stroke="#CFC1A3"
                  strokeWidth="2"
                  vectorEffect="non-scaling-stroke"
                />
              )}
              {/* 橫軸底線 */}
              <line x1={0} y1={BASE_Y} x2={SVG_W} y2={BASE_Y} stroke="#22303C" strokeWidth="1" vectorEffect="non-scaling-stroke" />
            </svg>

            {/* HTML 零變形區間與警戒線標註 */}
            <div className="pointer-events-none absolute top-[26px] left-[1.5%] font-serif-tc text-[10.5px] text-[#9E8B6B]">
              {narrow ? '說明會' : '說明會進行中（21:10–22:05）'}
            </div>
            <div
              className="pointer-events-none absolute top-[26px] whitespace-nowrap font-serif-tc text-[10.5px] text-[#BF7A76]"
              style={{ left: `${xPctOfMin(50) + 0.8}%` }}
            >
              {narrow ? '撞面區' : '高風險撞面區'}
            </div>
            <div
              className="pointer-events-none absolute top-[26px] whitespace-nowrap font-serif-tc text-[10.5px] text-[#9E8B6B]"
              style={{ left: `${xPctOfMin(65) + 0.8}%` }}
            >
              22:05 散會
            </div>
            {v.estimates && (
              <div
                className="pointer-events-none absolute top-[2px] -translate-x-1/2 whitespace-nowrap border border-[#B59E78] bg-[#18232D] px-2 py-px font-serif-tc text-[10.5px] text-[#DCD4C4] shadow-sm"
                style={{ left: `${wrapBoxPct}%` }}
                data-testid="train-wrap-line"
                data-wrap={v.wrap}
              >
                最晚離開 {hm(v.wrap)}
              </div>
            )}
          </div>
          {/* HTML 零變形時間軸刻度 */}
          <div className="relative mt-1 h-[16px] shrink-0 font-mono text-[10.5px] text-[#7F8D96]">
            {ticks.map((m) => (
              <span
                key={m}
                className="absolute -translate-x-1/2"
                style={{ left: `${xPctOfMin(m)}%`, color: m === 50 ? '#DCD4C4' : '#7F8D96' }}
              >
                {hm(m)}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* 底部「最晚離開紅線」互動滑桿面板 */}
      {v.estimates && (
        <div className="flex shrink-0 flex-col gap-2 border border-[#B59E78]/25 bg-[#101922] px-3.5 py-2.5" data-testid="train-wraps">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="font-serif-tc text-[12.5px] text-[#DCD4C4]">
              訂下奧斯卡的「最晚離開時間」：
              <b className="ml-1 font-mono text-[15px] text-[#B59E78]" data-testid="train-wrap-val">
                {hm(v.wrap)}
              </b>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                className="border border-[#B59E78]/30 bg-[#121B23] px-2 py-0.5 font-mono text-[11px] text-[#B7C0C6] hover:border-[#B59E78] hover:text-[#DCD4C4] disabled:opacity-40"
                disabled={!onWrap || v.wrap <= 45}
                onClick={() => onWrap?.(v.wrap - 1)}
                aria-label="最晚離開提早一分鐘"
              >
                -1分
              </button>
              <button
                type="button"
                className="border border-[#B59E78]/30 bg-[#121B23] px-2 py-0.5 font-mono text-[11px] text-[#B7C0C6] hover:border-[#B59E78] hover:text-[#DCD4C4] disabled:opacity-40"
                disabled={!onWrap || v.wrap >= 70}
                onClick={() => onWrap?.(v.wrap + 1)}
                aria-label="最晚離開延後一分鐘"
              >
                +1分
              </button>
              {WRAPS.map(([m, , label]) => {
                const active = v.wrap === m
                return (
                  <button
                    key={m}
                    type="button"
                    disabled={!onWrap}
                    onClick={() => {
                      audio.uiTick()
                      onWrap?.(m)
                    }}
                    className="border px-2.5 py-0.5 font-serif-tc text-[11.5px] transition-all disabled:opacity-50"
                    style={{
                      background: active ? '#1F2C38' : '#121B23',
                      borderColor: active ? '#B59E78' : 'rgba(181,158,120,0.30)',
                      color: active ? '#DCD4C4' : '#B7C0C6',
                      boxShadow: active ? 'inset 0 -2px 0 #B59E78' : undefined,
                    }}
                    data-wrap={m}
                  >
                    {label}
                  </button>
                )
              })}
            </div>
          </div>
          <input
            type="range"
            min={45}
            max={70}
            value={v.wrap}
            disabled={!onWrap}
            onChange={(e) => onWrap?.(Number(e.target.value))}
            className="w-full cursor-pointer accent-[#B59E78] disabled:cursor-default disabled:opacity-50"
            aria-label="最晚離開時間滑桿"
            data-testid="train-wrap-slider"
          />
          <div className="font-serif-tc text-[11.5px] leading-snug" style={{ color: advice.color }} data-testid="train-wrap-explain">
            {advice.text}
          </div>
        </div>
      )}

      <div className="mt-auto shrink-0 border-t border-[#B59E78]/15 pt-1 font-serif-tc text-[11.5px] text-[#7F8D96]" data-testid="train-source">
        {TRAIN_SOURCE}
      </div>
    </div>
  )
}

// ----------------------------------------------------------------- 檔案
function Docs() {
  // DOC-15 換成 A107 卷宗：照分頁大小攤開，下面留一截讓 DOC-16、17 的抬頭露出來；欄太窄（寫 R 時）就左右頁上下疊放
  const [ref, box] = useBox<HTMLDivElement>()
  const file = hasMedia(FILE_SRC)
  const L = fileLayout(box.w - 8, box.h - 8, 64)
  return (
    <div ref={ref} className="flex h-full flex-wrap content-start items-start gap-3 overflow-y-auto p-1" data-testid="ch4-docs">
      <div style={file ? { flexBasis: '100%', display: 'flex', justifyContent: 'center' } : { zoom: 0.86 }}>
        {(!file || box.w > 0) && <Doc15 width={file ? L.width : undefined} stack={L.stack} />}
      </div>
      <div style={{ zoom: 0.86 }}>
        <PaperDoc title="紅隼技術說明會議程" code="DOC-16" w={380}>
          <div>21:10 效能預覽 ・ ROC ・ 混淆矩陣</div>
          <div>21:25 校準 ・ 個案研究</div>
          <div>21:38 外部驗證</div>
          <div>21:43 問答（海爾小姐主持）</div>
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
