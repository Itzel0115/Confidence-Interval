// DOC-15 阿爾托博士的卷宗（場一，製作人 12/19，樣子照專案根目錄 CH4_file_mock_720.png）：A107 攤開的卷宗當底，
// 左頁四個相角夾 A106 照片、口袋標籤寫名字；右頁兩張紙由程式排字：上面一張是秘書傳來的簡歷，下面一張是阿爾托那篇論文的第一頁。
// 紙的上緣有「簡歷」「論文首頁」兩個標籤，點標籤換一張，後面那張露出一點邊；論文那一張右上角有「中文」按鈕，按了換成中文、按鈕變「English」。
// 左緣標籤亮起來的動畫在 ch4desk.css（Ch4BriefDesk 載入；檢查會打包這一支，這裡不 import css）。
// 位置量自 A107 原圖（1536×1024）。欄寬不夠攤開時，左右兩頁上下疊放（同一張圖裁兩塊），字不縮小。
import { useLayoutEffect, useRef, useState } from 'react'
import type { CSSProperties, ReactNode } from 'react'
import { audio } from '../../audio/AudioManager'
import { hasMedia } from '../../components/Media'

const DIR = 'assets/ch4stage/'
export const FILE_SRC = `${DIR}ch4_aalto_file_A107.webp`
export const PHOTO_SRC = `${DIR}ch4_aalto_portrait_A106.webp`

/** 第一張紙：秘書傳來的簡歷（CH4_spec 場一第 6 節；年份照製作人寫成 19XX、20XX，論文摘要那一行搬到第二張紙） */
export const DOC15 = {
  title: '彼得・阿爾托博士',
  code: 'DOC-15',
  lines: ['19XX 年生，52 歲。不搭飛機，只坐火車和船。', '專長：存活分析。代表作：北海船殼理賠的存活分析（19XX 到 20XX 年）。', '顧問費 40,000，范德堡夫人已付。'],
  /** 口袋上那張標籤 */
  label: '彼得・阿爾托博士',
}
/** 第二張紙：論文的第一頁（預設英文，按「中文」才換） */
export const PAPER = {
  en: {
    journal: 'Journal of Marine Risk and Insurance, 20XX',
    title: 'Survival Analysis of Hull Claims in the North Sea Fleet, 19XX–20XX',
    author: 'Peter Aalto',
    head: 'ABSTRACT',
    abstract:
      'We study the time to first hull claim for vessels insured in the North Sea between 19XX and 20XX. When observation ended, 14% of the vessels had not yet filed a claim. We treat them as right-censored and keep them in the analysis. Dropping them, as is common in practice, makes the fleet look riskier than it is.',
    keywords: 'Keywords: survival analysis; right censoring; hull insurance',
  },
  zh: {
    journal: '《海事風險與保險期刊》20XX 年',
    title: '北海船殼理賠的存活分析（19XX 到 20XX 年）',
    author: '彼得・阿爾托',
    head: '摘要',
    abstract:
      '本文研究 19XX 到 20XX 年在北海投保的船隻，從投保到第一次船殼理賠隔了多久。觀察結束時，有 14% 的船還沒出過險。我們把這些船當作被截尾的資料，留在分析裡。實務上常把它們直接丟掉，這樣會把整個船隊看得比實際危險。',
    keywords: '關鍵詞：存活分析、截尾、船殼保險',
  },
} as const
export const FILE_TABS = ['簡歷', '論文首頁'] as const
export type FileSheet = 0 | 1
export type FileLang = 'en' | 'zh'

type Rect = { x: number; y: number; w: number; h: number }
const IW = 1536
const IH = 1024
/** 量自 A107：相角圍出的照片範圍、口袋上露出的標籤、右頁上程式排的兩張紙（蓋住原圖那疊紙）、四個相角、左右兩頁 */
export const FILE_GEOM = {
  photo: { x: 310, y: 221, w: 310, h: 308 } as Rect,
  label: { x: 292, y: 654, w: 332, h: 80 } as Rect,
  /** 前面那張紙；後面那張往右下錯開 BACK_OFFSET，露出一點邊。原圖那疊紙在 x 808–1313、y 200–856，整個蓋住 */
  paper: { x: 792, y: 146, w: 580, h: 724 } as Rect,
  corners: [
    [[304, 215], [386, 217], [306, 297]],
    [[543, 216], [625, 215], [624, 298]],
    [[305, 451], [306, 534], [387, 533]],
    [[625, 451], [625, 534], [544, 533]],
  ] as [number, number][][],
  leftPage: { x: 140, y: 128, w: 632, h: 770 } as Rect,
  rightPage: { x: 762, y: 92, w: 640, h: 806 } as Rect,
}
const BACK_OFFSET = { x: 9, y: 8 }
/** 標籤的高（原圖 px），貼在紙的上緣外面 */
const TAB_H = 40
const pct = (r: Rect): CSSProperties => ({ position: 'absolute', left: `${(r.x / IW) * 100}%`, top: `${(r.y / IH) * 100}%`, width: `${(r.w / IW) * 100}%`, height: `${(r.h / IH) * 100}%` })
const poly = (pts: [number, number][]) => `polygon(${pts.map(([x, y]) => `${((x / IW) * 100).toFixed(2)}% ${((y / IH) * 100).toFixed(2)}%`).join(', ')})`

/** 整本寬 S px → 紙上內文字級：1280×720 攤開時 13 px，大圖時跟著放大，最多 20 px */
export const bodyPx = (S: number) => Math.min(20, Math.max(13, S * 0.0163))
/** 整本寬 S px → 紙的寬、高（px） */
export const paperPx = (S: number) => ({ w: (S * FILE_GEOM.paper.w) / IW, h: (S * FILE_GEOM.paper.h) / IW })

const PAPER_BG = '#E6DDC8'
const PAPER_BACK = '#D9CFB8'
const INKC = '#2A2620'
const MUTED = '#5E564A'
const RED = '#8A2F2A'
const SERIF_EN = "'Baskerville', 'Baskerville Old Face', 'Times New Roman', serif"

/** 紙上的字：簡歷或論文首頁（中文或英文） */
function SheetBody({ sheet, lang, body, onLang }: { sheet: FileSheet; lang: FileLang; body: number; onLang?: () => void }) {
  const small = Math.max(12, body * 0.88)
  if (sheet === 0)
    return (
      <div data-testid="doc15-resume">
        <div className="text-right font-mono" style={{ fontSize: small, color: '#6F665A' }} data-doc={DOC15.code}>
          {DOC15.code}
        </div>
        <div className="font-serif-tc" style={{ fontSize: body, lineHeight: 1.75, marginTop: body * 0.5 }}>
          {DOC15.lines.map((l) => (
            <p key={l} style={{ margin: `0 0 ${body * 0.75}px` }}>
              {l}
            </p>
          ))}
        </div>
      </div>
    )
  const t = PAPER[lang]
  const en = lang === 'en'
  return (
    <div data-testid="doc15-paper" data-lang={lang}>
      <div className="flex items-start justify-between gap-2" style={{ paddingBottom: body * 0.45, borderBottom: `1px solid rgba(42,38,32,0.45)` }}>
        <span style={{ fontSize: small, lineHeight: 1.3, color: MUTED, fontStyle: en ? 'italic' : undefined, fontFamily: en ? SERIF_EN : undefined }} className={en ? '' : 'font-serif-tc'}>
          {t.journal}
        </span>
        <button
          className="shrink-0 font-serif-tc"
          style={{ fontSize: small, lineHeight: 1, padding: `${small * 0.28}px ${small * 0.5}px`, color: RED, border: `1px solid ${RED}`, borderRadius: 2, background: 'rgba(255,255,255,0.18)' }}
          onClick={(e) => {
            if (e.detail > 0) e.currentTarget.blur()
            e.stopPropagation()
            audio.uiTick()
            onLang?.()
          }}
          data-testid="doc15-lang"
        >
          {en ? '中文' : 'English'}
        </button>
      </div>
      <div style={{ fontSize: body * 1.16, lineHeight: 1.28, fontWeight: 700, marginTop: body * 0.65, fontFamily: en ? SERIF_EN : undefined }} className={en ? '' : 'font-serif-tc'}>
        {t.title}
      </div>
      <div style={{ fontSize: body, marginTop: body * 0.45, fontFamily: en ? SERIF_EN : undefined }} className={en ? '' : 'font-serif-tc'}>
        {t.author}
      </div>
      <div style={{ fontSize: small, fontWeight: 700, marginTop: body * 0.7, letterSpacing: en ? '0.04em' : '0.2em', fontFamily: en ? SERIF_EN : undefined }} className={en ? '' : 'font-serif-tc'}>
        {t.head}
      </div>
      <p style={{ fontSize: body, lineHeight: en ? 1.36 : 1.6, margin: `${body * 0.25}px 0 0`, fontFamily: en ? SERIF_EN : undefined }} className={en ? '' : 'font-serif-tc'} data-testid="doc15-abstract">
        {t.abstract}
      </p>
      <div style={{ fontSize: small, lineHeight: 1.35, marginTop: body * 0.7, color: MUTED, fontStyle: en ? 'italic' : undefined, fontFamily: en ? SERIF_EN : undefined }} className={en ? '' : 'font-serif-tc'}>
        {t.keywords}
      </div>
    </div>
  )
}

/** 整本攤開的卷宗，寬 S px */
function Spread({ S, sheet, lang, onSheet, onLang }: { S: number; sheet: FileSheet; lang: FileLang; onSheet: (s: FileSheet) => void; onLang: () => void }) {
  const body = bodyPx(S)
  const k = S / IW
  const P = FILE_GEOM.paper
  const pad = { x: P.w * k * 0.06, y: P.w * k * 0.06 }
  const tabFont = Math.max(12, body * 0.92)
  const tab = (i: FileSheet, front: boolean): ReactNode => (
    <button
      key={i}
      className="absolute font-serif-tc"
      style={{
        left: (P.x + 24 + i * 128) * k + (front ? 0 : 0),
        top: (P.y - TAB_H + 4) * k,
        width: (i === 0 ? 112 : 136) * k,
        height: TAB_H * k,
        fontSize: tabFont,
        fontWeight: front ? 700 : 400,
        color: front ? INKC : MUTED,
        background: front ? PAPER_BG : PAPER_BACK,
        borderRadius: `${4 * k}px ${4 * k}px 0 0`,
        boxShadow: front ? '0 -1px 0 rgba(42,38,32,0.18)' : 'inset 0 -2px 3px rgba(42,38,32,0.12)',
        zIndex: front ? 4 : 1,
        letterSpacing: '0.12em',
      }}
      onClick={(e) => {
        if (e.detail > 0) e.currentTarget.blur()
        e.stopPropagation()
        if (sheet === i) return
        audio.paperFlip()
        onSheet(i)
      }}
      aria-pressed={front}
      data-testid={`doc15-tab-${i}`}
    >
      {FILE_TABS[i]}
    </button>
  )
  return (
    <div className="relative select-none" style={{ width: S, height: (S * IH) / IW }} data-testid="doc15-file" data-sheet={sheet}>
      <img src={`./${FILE_SRC}`} alt="" draggable={false} className="absolute inset-0 h-full w-full" />
      {hasMedia(PHOTO_SRC) && (
        <img src={`./${PHOTO_SRC}`} alt={DOC15.label} draggable={false} className="object-cover" style={{ ...pct(FILE_GEOM.photo), objectPosition: '50% 30%', boxShadow: '0 2px 6px rgba(0,0,0,0.45)', filter: 'saturate(0.92) brightness(0.96)' }} data-testid="doc15-photo" />
      )}
      {FILE_GEOM.corners.map((c, i) => (
        <div key={i} className="absolute inset-0" style={{ backgroundImage: `url(./${FILE_SRC})`, backgroundSize: '100% 100%', clipPath: poly(c) }} aria-hidden />
      ))}
      <div className="flex items-center justify-center font-serif-tc font-bold text-[#242D35]" style={{ ...pct(FILE_GEOM.label), fontSize: Math.max(13, S * 0.0175), letterSpacing: '0.18em' }} data-testid="doc15-label">
        {DOC15.label}
      </div>
      {/* 後面那張：往右下錯開，露出一點邊 */}
      <div className="absolute" style={{ left: (P.x + BACK_OFFSET.x) * k, top: (P.y + BACK_OFFSET.y) * k, width: P.w * k, height: P.h * k, background: PAPER_BACK, boxShadow: '2px 4px 8px rgba(0,0,0,0.35)', zIndex: 1 }} aria-hidden />
      {tab(sheet === 0 ? 1 : 0, false)}
      <div
        className="absolute overflow-hidden"
        style={{ left: P.x * k, top: P.y * k, width: P.w * k, height: P.h * k, padding: `${pad.y}px ${pad.x}px`, background: PAPER_BG, color: INKC, boxShadow: '1px 3px 7px rgba(0,0,0,0.38)', zIndex: 3 }}
        data-testid="doc15-sheet"
      >
        <SheetBody sheet={sheet} lang={lang} body={body} onLang={onLang} />
      </div>
      {tab(sheet, true)}
    </div>
  )
}

/** 只露出卷宗的一塊（疊放用）：寬 w px */
function Window({ r, w, children }: { r: Rect; w: number; children: (S: number) => ReactNode }) {
  const S = (w * IW) / r.w
  return (
    <div className="relative shrink-0 overflow-hidden" style={{ width: w, height: (w * r.h) / r.w }}>
      <div className="absolute" style={{ left: (-r.x * S) / IW, top: (-r.y * S) / IW }}>
        {children(S)}
      </div>
    </div>
  )
}

/**
 * 阿爾托博士的卷宗。width：攤開時整本的寬；stack：欄太窄時左右兩頁上下疊放，width 是每一頁的寬。
 * 看哪一張、英文還是中文由這個元件自己記；收起來再打開時從簡歷、英文開始。
 */
export function AaltoFile({ width, stack = false }: { width: number; stack?: boolean }) {
  const [sheet, setSheet] = useState<FileSheet>(0)
  const [lang, setLang] = useState<FileLang>('en')
  const spread = (S: number) => <Spread S={S} sheet={sheet} lang={lang} onSheet={setSheet} onLang={() => setLang((l) => (l === 'en' ? 'zh' : 'en'))} />
  if (!stack)
    return (
      <div className="drop-shadow-[0_24px_40px_rgba(0,0,0,0.55)]" data-file-view="spread">
        {spread(width)}
      </div>
    )
  return (
    <div className="flex flex-col items-center gap-2 drop-shadow-[0_18px_30px_rgba(0,0,0,0.5)]" data-file-view="stack">
      <Window r={FILE_GEOM.leftPage} w={width}>
        {spread}
      </Window>
      <Window r={FILE_GEOM.rightPage} w={width}>
        {spread}
      </Window>
    </div>
  )
}

/** 量容器大小（文件分頁用） */
export function useBox<T extends HTMLElement>() {
  const ref = useRef<T>(null)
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
  return [ref, box] as const
}

/** 攤開時紙上內文 13 px、論文首頁英文和中文都放得下的最小整本寬度；比這窄就疊放 */
export const MIN_SPREAD = 797
export function fileLayout(boxW: number, boxH: number, reserve = 0): { width: number; stack: boolean } {
  const fit = Math.min(boxW, Math.max(0, boxH - reserve) * (IW / IH))
  if (fit >= MIN_SPREAD) return { width: Math.floor(fit), stack: false }
  if (boxW >= MIN_SPREAD) return { width: MIN_SPREAD, stack: false }
  return { width: Math.floor(Math.min(boxW, 520)), stack: true }
}
/** 疊放時每一頁寬 w → 整本寬 */
export const stackSpreadWidth = (w: number) => (w * IW) / FILE_GEOM.rightPage.w

// ============================================================================ 工作站上的卷宗（場一第 6 拍）
/** 卷宗打開時的說明和按鈕（照 CH4_file_mock_720.png） */
export const FILE_HELP = '點紙張上面的標籤換一張。讀完按「收起來」，之後可從頂部工具列「阿爾托的卷宗 [F]」隨時再打開。'
export const FILE_EDGE = '阿爾托的卷宗'
/** 視窗大小 → 卷宗攤開的寬：上下各留說明列的位置，1280×720 大約 804 px（紙高約 379 px） */
export function modalSpread(vw: number, vh: number) {
  return fileLayout(Math.min(vw - 48, 1180), vh - 185)
}
function useViewport() {
  const [v, setV] = useState({ w: typeof window === 'undefined' ? 1280 : window.innerWidth, h: typeof window === 'undefined' ? 720 : window.innerHeight })
  useLayoutEffect(() => {
    const upd = () => setV({ w: window.innerWidth, h: window.innerHeight })
    window.addEventListener('resize', upd)
    return () => window.removeEventListener('resize', upd)
  }, [])
  return v
}
/** 卷宗落在鍵盤上：蓋住整個工作站，按「收起來」或 Esc 收到左緣 */
export function AaltoFileModal({ onClose }: { onClose: () => void }) {
  const vp = useViewport()
  const L = modalSpread(vp.w, vp.h)
  const btn = useRef<HTMLButtonElement>(null)
  useLayoutEffect(() => {
    audio.folderOpen()
    btn.current?.focus({ preventScroll: true })
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        audio.folderOpen()
        onClose()
      }
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [onClose])
  return (
    <div className="fixed inset-0 z-[70] flex flex-col items-center justify-center bg-[#0B1117]/[0.94]" role="dialog" aria-label={FILE_EDGE} data-testid="ch4-file-modal">
      <div className="flex min-h-0 flex-1 items-center justify-center pt-6">
        <AaltoFile width={L.width} stack={L.stack} />
      </div>
      <div className="flex w-full max-w-[880px] shrink-0 items-center justify-between gap-4 px-6 pb-6 pt-3">
        <span className="font-serif-tc text-[13px] text-[#9AA6AE]">{FILE_HELP}</span>
        <button
          ref={btn}
          className="btn shrink-0 !px-3.5 !py-1 !text-[14px]"
          onClick={() => {
            audio.folderOpen()
            onClose()
          }}
          data-testid="ch4-file-close"
        >
          收起來
        </button>
      </div>
    </div>
  )
}
/** 收起來之後置於頂部工具列「提奧多的便條 [Tab]」旁的按鈕（零遮擋）；glow＝場二 032 之後微亮提醒 */
export function AaltoFileTab({ onOpen, glow, active = false }: { onOpen: () => void; glow: boolean; active?: boolean }) {
  return (
    <button
      type="button"
      className={`inline-flex items-center gap-1.5 border px-2 py-0.5 font-serif-tc text-[12px] tracking-[0.12em] transition-colors ${
        active
          ? 'border-[#B59E78] bg-[#1F2C38] text-[#DCD4C4]'
          : glow
            ? 'ch4-file-glow border-[#B59E78] bg-[#18232D] text-[#DCD4C4]'
            : 'border-[#B59E78]/35 bg-[#B59E78]/[0.07] text-[#DCD4C4] hover:border-[#B59E78]/70 hover:bg-[#18232D]'
      }`}
      onClick={(e) => {
        audio.folderOpen()
        if (e.detail > 0) e.currentTarget.blur()
        onOpen()
      }}
      title={`${FILE_EDGE}（F）`}
      aria-label={`打開${FILE_EDGE}`}
      data-testid="ch4-file-tab"
      data-glow={glow ? 1 : 0}
    >
      <span>{FILE_EDGE}</span>
      <span className="font-mono text-[10px] tracking-normal opacity-75">[F]</span>
    </button>
  )
}
