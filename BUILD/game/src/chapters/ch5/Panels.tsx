/* CH5 工作站左欄面板（第二輪保留的部分）：HashPanel（場四示範名單比對）、MicroPanel（右欄倒數選項）、DrawerNote（場七抽屜便條）。
   第一輪的拆解台、公文卡、港區卡、樓下的車、藍廳、證據天平、通訊鍵、複製品平板已由 Desk.tsx 取代。所有數值讀自 sp5_truth.json。 */
import { AnimatePresence, motion } from 'framer-motion'
import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { audio } from '../../audio/AudioManager'
import { hasMedia } from '../../components/Media'
import { crc32Hex } from './crc32'
import { BASE, sp5 } from './data'

const BRASS = '#A88759'
const f3 = (x: number) => x.toFixed(3)
const PANEL_ART = {
  oscarPhoto: 'assets/ch2desk/ch2_oscar_staff_photo_A95.webp',
  drawerDice: 'assets/illustrations/il_sp2_03_drawer_dice.webp',
  drawerOpen: 'assets/illustrations/il_sp2_07_drawer_open.webp',
  tornNote: 'assets/ch2desk/ch2_concierge_note_A87.webp',
} as const

/* ----------------------------------------------------------------- 共用外框 */
export function PanelFrame({ title, code, children, right, testid }: { title: string; code?: string; children: ReactNode; right?: ReactNode; testid?: string }) {
  return (
    <div className="flex h-full min-h-0 flex-col gap-2 bg-[#0C1218]/84 p-3.5 shadow-[inset_0_0_0_1px_rgba(168,135,89,0.22)]" data-testid={testid}>
      <div className="flex shrink-0 items-center justify-between gap-3">
        <div className="flex min-w-0 items-baseline gap-2">
          <span className="font-serif-tc text-[14px] font-bold tracking-[0.22em] text-[#E4DFD4]">{title}</span>
          {code && <span className="font-mono text-[12px] text-[#C2A274]">{code}</span>}
        </div>
        {right}
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto pr-1">{children}</div>
    </div>
  )
}
/* ----------------------------------------------------------------- B06 HashPanel */
/** v＝程式內部照真的年份算；shown＝畫面上顯示的字（生日一律 19XX） */
type Tok = { v: string; kind: 'sur' | 'given' | 'date'; shown?: string }
const TOKENS: Tok[] = [
  { v: 'LIND', kind: 'sur' },
  { v: 'OSCAR', kind: 'given' },
  { v: 'OSKAR', kind: 'given' },
  { v: '1972-06-02', kind: 'date', shown: '19XX-06-02' },
  { v: '02-06-1972', kind: 'date', shown: '02-06-19XX' },
  { v: '1972/06/02', kind: 'date', shown: '19XX/06/02' },
]
const shownOf = (t: Tok, lower: boolean) => (t.shown ?? (lower ? t.v.toLowerCase() : t.v))
export interface HashTry {
  key: string
  hex: string
  hits: number
  hint: string
}
function hashHint(slots: Tok[], lower: boolean, spaced: boolean): string {
  if (slots.length < 3) return '三格都要填：姓、名、生日。'
  if (slots[0].kind !== 'sur' || slots[1].kind !== 'given' || slots[2].kind !== 'date') return '米洛：「格式是姓在前，接著名，最後生日，順序一換編號就全變了。」'
  if (lower) return '米洛：「名字要全部大寫。」'
  if (spaced) return '米洛：「直線兩邊不能有空白，多一個空白編號就對不上。」'
  if (slots[2].v !== '1972-06-02') return '米洛：「生日要寫成年、月、日，中間用短橫。」'
  if (slots[1].v === 'OSKAR') return '米洛：「人事卡上是本地的拼法，訂機票用的是護照上的拼法。」'
  return '米洛：「再對一次格式。」'
}
export function HashPanel({ found, misses, onTry, autoAvailable, onAuto }: { found: boolean; misses: number; onTry: (r: HashTry) => void; autoAvailable: boolean; onAuto: () => void }) {
  const t = sp5()
  const refs = useMemo(() => [...t.demo].sort((a, b) => a.order - b.order), [t])
  const [slots, setSlots] = useState<Tok[]>([])
  const [lower, setLower] = useState(false)
  const [spaced, setSpaced] = useState(false)
  const [last, setLast] = useState<HashTry | null>(null)
  const sep = spaced ? ' | ' : '|'
  const key = slots.map((s) => (lower ? s.v.toLowerCase() : s.v)).join(sep)
  /* 畫面上的編號原文：生日顯示 19XX */
  const keyShown = slots.map((s) => shownOf(s, lower)).join(sep)
  const compute = () => {
    if (slots.length < 3) {
      setLast({ key, hex: '', hits: 0, hint: hashHint(slots, lower, spaced) })
      return
    }
    audio.terminalKey()
    const hex = crc32Hex(key)
    const hits = refs.filter((r) => r.demo_ref === hex).length
    const r: HashTry = { key, hex, hits, hint: hits ? '' : hashHint(slots, lower, spaced) }
    setLast(r)
    onTry(r)
  }
  const hitHex = found ? t.oscar.demo_ref : null
  const slotHeads = ['① 姓', '② 名', '③ 生日'] as const
  return (
    <PanelFrame
      title="示範名單比對"
      testid="ch5-hash"
      right={
        !found ? (
          <span className="flex items-center gap-1.5 font-serif-tc text-[12px] tracking-[0.08em] text-[#C2B39B]">
            <span className="hint-pulse inline-block h-[5px] w-[5px] rounded-full bg-[#A88759]" aria-hidden />
            依格式填入三格再轉成編號
          </span>
        ) : undefined
      }
    >
      <div className="flex h-full min-h-0 flex-col justify-between gap-3">
        <div className="grid min-h-0 flex-1 grid-cols-[minmax(0,0.95fr)_minmax(0,1.05fr)] gap-4">
          <div className="flex flex-col bg-[#0A1016]/86 p-3 shadow-[inset_0_0_0_1px_rgba(168,135,89,0.14)]" data-testid="ch5-doc24">
            <div className="border-b border-[#2F404B]/60 pb-1.5 font-serif-tc text-[12px] tracking-[0.12em] text-[#9AABB4]">現場示範名單・最後修改 11/19 23:40</div>
            <div className="mt-2 grid flex-1 grid-cols-2 content-between gap-x-4 gap-y-1 font-mono text-[12.5px] tabular">
              {refs.map((r) => {
                const hit = hitHex === r.demo_ref
                return (
                  <motion.div
                    key={r.order}
                    className="flex items-center justify-between px-1.5 py-[2px]"
                    style={{ background: hit ? '#6B2F2C' : undefined, color: hit ? '#F5ECE0' : '#B9C2C7' }}
                    animate={hit ? { scale: [1, 1.06, 1] } : {}}
                    data-ref={r.demo_ref}
                  >
                    <span className={hit ? 'text-[#E4CFC4]' : 'text-[#63727B]'}>{String(r.order).padStart(2, '0')}</span>
                    <span>{r.demo_ref}</span>
                  </motion.div>
                )
              })}
            </div>
            {found && (
              <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="mt-2.5 border-l-2 border-[#A88759] bg-[#241616] px-2.5 py-1.5 font-serif-tc text-[12.5px] text-[#EFE6D8]" data-testid="ch5-hash-hit">
                第 {t.oscar.row} 列・第 {t.oscar.rank} 名・分數 {f3(t.oscar.score)}
              </motion.div>
            )}
          </div>
          <div className="flex flex-col justify-center gap-3">
            {/* P1-D：復古機關人事卡檔案（含降飽和黑白奧斯卡職員照 A95，嚴守 19XX 生日規則） */}
            <div
              className="paper-sheet relative overflow-hidden px-4 py-3.5 text-[#222930] shadow-[0_16px_34px_rgba(0,0,0,0.62)]"
              style={{
                background: 'linear-gradient(158deg, #E0D7C5 0%, #D5CBB7 56%, #C8BDA6 100%)',
                boxShadow: 'inset 0 0 22px rgba(34,26,18,0.16), 0 0 0 1px rgba(168,135,89,0.45), 0 16px 34px rgba(0,0,0,0.62)',
                transform: 'rotate(0.4deg)',
              }}
              data-doc="DOC-25"
            >
              {/* 雙細線公文抬頭 */}
              <div className="flex items-center justify-between gap-2 border-b-[3px] border-double border-[#242D35]/35 pb-1.5">
                <div className="flex min-w-0 items-baseline gap-2">
                  <span className="font-serif-tc text-[14px] font-bold tracking-[0.22em] text-[#1D242B]">人事卡影本</span>
                  <span className="hidden font-mono text-[10.5px] tracking-[0.14em] text-[#63594C] xl:inline">PERSONNEL ARCHIVE</span>
                </div>
                <span className="shrink-0 border border-[#6B2F2C]/70 bg-[#6B2F2C]/[0.06] px-1.5 py-[1px] font-mono text-[11.5px] font-semibold tracking-[0.12em] text-[#6B2F2C]">
                  DOC-25
                </span>
              </div>
              {/* 左：黑白職員照 A95；右：工整檔案欄位 */}
              <div className="mt-3 flex items-start gap-3.5">
                <div className="relative w-[84px] shrink-0 border border-[#2A333B]/48 bg-[#182027] p-[2px] shadow-[0_4px_10px_rgba(0,0,0,0.32)] xl:w-[100px]" style={{ aspectRatio: '4 / 5' }}>
                  {hasMedia(PANEL_ART.oscarPhoto) && (
                    <img
                      src={`${BASE}${PANEL_ART.oscarPhoto}`}
                      alt="奧斯卡職員檔案照"
                      className="h-full w-full object-cover object-top grayscale contrast-110 brightness-90"
                      draggable={false}
                    />
                  )}
                  <span className="pointer-events-none absolute inset-0 shadow-[inset_0_0_10px_rgba(0,0,0,0.35)]" aria-hidden />
                </div>
                <div className="flex min-w-0 flex-1 flex-col divide-y divide-[#242D35]/18 font-serif-tc text-[12.5px] leading-[1.65] xl:text-[13px]">
                  <div className="flex flex-wrap items-baseline justify-between gap-x-3 pb-1">
                    <span>
                      <span className="text-[#5B5246]">姓：</span>
                      <b className="font-mono tracking-[0.06em] text-[#1C232A]">LIND</b>
                    </span>
                    <span>
                      <span className="text-[#5B5246]">名：</span>
                      <b className="font-mono text-[#1C232A]">Oskar</b>
                      <span className="ml-1 text-[11.5px] text-[#5B5246]">（本處手寫）</span>
                    </span>
                  </div>
                  <div className="py-1">
                    <span className="text-[#5B5246]">護照英文名：</span>
                    <b className="font-mono tracking-[0.08em] text-[#6B2F2C]">OSCAR</b>
                  </div>
                  <div className="py-1 text-[#1E252C]">出生：19XX 年 6 月 2 日</div>
                  <div className="flex items-center justify-between pt-1 font-mono text-[10.5px] tracking-[0.12em] text-[#6A6052]">
                    <span>DEPT. IV · COPY</span>
                    <span className="text-[#6B2F2C]/80">VERIFIED</span>
                  </div>
                </div>
              </div>
            </div>
            {/* 下方深底規範條 */}
            <motion.div animate={misses >= 3 && !found ? { scale: [1, 1.02, 1] } : {}} transition={{ repeat: misses >= 3 && !found ? Infinity : 0, duration: 1.6 }}>
              <div
                className={`border-l-[3px] border-[#A88759] bg-[#0A1016]/92 px-3.5 py-2.5 font-serif-tc text-[#E4DFD4] shadow-[inset_0_0_0_1px_rgba(168,135,89,0.22)] ${misses >= 3 && !found ? 'text-[15.5px] font-bold ring-1 ring-[#A88759]' : 'text-[13px]'}`}
                data-testid="ch5-hash-format"
              >
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-[11.5px] tracking-[0.16em] text-[#C2A274]">編號格式規範</span>
                  <span className="font-mono text-[10.5px] tracking-[0.1em] text-[#7F8E97]">CRC-32 · UTF-8</span>
                </div>
                <div className="mt-1 text-[#EAE2D2]">姓｜名｜生日（年-月-日），英文全部大寫</div>
              </div>
            </motion.div>
          </div>
        </div>

        {!found && (
          <div className="shrink-0 bg-[#0A1016]/88 p-3.5 shadow-[inset_0_0_0_1px_rgba(168,135,89,0.20)]" data-testid="ch5-hash-builder">
            <div className="grid grid-cols-3 gap-2.5">
              {[0, 1, 2].map((i) => (
                <div key={i} className="flex flex-col gap-1">
                  <div className="font-serif-tc text-[12px] tracking-[0.14em] text-[#C2A274]">{slotHeads[i]}</div>
                  <button
                    className="w-full bg-[#151F28] px-2.5 py-2 text-center font-mono text-[13.5px] text-[#EFE8DA] transition-colors hover:bg-[#1C2833] focus:outline-none focus-visible:ring-1 focus-visible:ring-[#A88759]"
                    style={{ boxShadow: `inset 0 0 0 1px ${slots[i] ? BRASS : 'rgba(142,155,163,0.32)'}` }}
                    onClick={() => setSlots((s) => s.filter((_, j) => j !== i))}
                    data-slot={i}
                  >
                    {slots[i] ? shownOf(slots[i], lower) : <span className="font-serif-tc text-[12px] text-[#6F7C84]">{['第一格', '第二格', '第三格'][i]}</span>}
                  </button>
                </div>
              ))}
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              {TOKENS.map((tk) => (
                <button
                  key={tk.v}
                  className="btn !border-[#3A4A56] !bg-[#162029] !px-2.5 !py-1 font-mono !text-[12.5px] hover:!border-[#A88759]"
                  disabled={slots.length >= 3 || slots.includes(tk)}
                  onClick={() => {
                    audio.terminalKey()
                    setSlots((s) => (s.length >= 3 ? s : [...s, tk]))
                  }}
                  data-token={tk.v}
                >
                  {tk.shown ?? tk.v}
                </button>
              ))}
            </div>
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#2F404B]/60 pt-2.5">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="font-serif-tc text-[12px] tracking-[0.1em] text-[#8E9BA3]">格式：</span>
                <button
                  className={`rounded-[2px] border px-2.5 py-1 font-serif-tc text-[12px] transition-colors ${lower ? 'border-[#A88759]/80 bg-[#252E37] text-[#E4DFD4]' : 'border-[#3A4A56]/75 bg-[#121A22] text-[#9AABB4] hover:border-[#6A7B86] hover:text-[#E4DFD4]'}`}
                  onClick={() => setLower((v) => !v)}
                  data-testid="ch5-hash-case"
                >
                  {lower ? '小寫' : '大寫'}
                </button>
                <button
                  className={`rounded-[2px] border px-2.5 py-1 font-serif-tc text-[12px] transition-colors ${spaced ? 'border-[#A88759]/80 bg-[#252E37] text-[#E4DFD4]' : 'border-[#3A4A56]/75 bg-[#121A22] text-[#9AABB4] hover:border-[#6A7B86] hover:text-[#E4DFD4]'}`}
                  onClick={() => setSpaced((v) => !v)}
                  data-testid="ch5-hash-space"
                >
                  {spaced ? '直線兩側有空白' : '直線兩側無空白'}
                </button>
              </div>
              <div className="flex items-center gap-2">
                {autoAvailable && (
                  <button className="btn btn-ghost !px-2.5 !py-1 !text-[12px] !text-[#C2B39B]" onClick={onAuto} data-testid="ch5-hash-auto">
                    讓米洛照格式拼
                  </button>
                )}
                <button
                  className="bg-[#A88759] px-4 py-1.5 font-serif-tc text-[13px] font-bold tracking-[0.14em] text-[#0E151C] shadow-[0_6px_16px_rgba(0,0,0,0.5)] transition-colors hover:bg-[#BC9B6B] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#D9C7A3]"
                  onClick={compute}
                  data-testid="ch5-hash-compute"
                >
                  轉成編號
                </button>
              </div>
            </div>
            <div className="mt-2.5 flex flex-wrap items-baseline justify-between gap-2 font-mono text-[12.5px] text-[#9AABB4]">
              <div>
                <span className="font-serif-tc text-[#8E9BA3]">要轉的字：</span>
                <span className="text-[#EFE8DA]">{keyShown || '（空）'}</span>
              </div>
              {last && last.hex && (
                <span className="font-serif-tc text-[12px] text-[#EFE8DA]" data-testid="ch5-hash-result">
                  編號 <span className="font-mono text-[#C2A274]">{last.hex}</span>・名單上對到 {last.hits} 個
                </span>
              )}
            </div>
            {last && last.hint && (
              <div className="mt-1 font-serif-tc text-[12.5px] text-[#C2A274]" data-testid={last.hex ? undefined : 'ch5-hash-result'}>
                {last.hint}
              </div>
            )}
          </div>
        )}
      </div>
    </PanelFrame>
  )
}

/** 樓下那台車可以查的三條線索（字在 Desk.tsx 的 CLUE_ZH） */
export type Intel = 'cam' | 'log' | 'ask'

/** 右欄微即時窗：倒數條（untimed 時不顯示） */
export interface MicroReq {
  prompt: string
  options: { id: string; label: string }[]
  deadline: { at: number; total: number } | null
}
export function MicroPanel({ req, onPick }: { req: MicroReq; onPick: (id: string) => void }) {
  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="flex flex-col gap-1.5 bg-[#2A1D1B]/80 p-2" data-testid="ch5-micro">
      <div className="font-serif-tc text-[12.5px] font-bold text-[#F5E9DA]">{req.prompt}</div>
      {req.deadline && (
        <div className="relative h-[4px] bg-[#0B1117]">
          <motion.div className="absolute inset-y-0 left-0 bg-[#C89A5B]" initial={{ width: `${Math.max(0, (req.deadline.at - Date.now()) / req.deadline.total) * 100}%` }} animate={{ width: '0%' }} transition={{ duration: Math.max(0, req.deadline.at - Date.now()) / 1000, ease: 'linear' }} />
        </div>
      )}
      {req.options.map((o) => (
        <button key={o.id} className="choice !py-1.5 !text-[12.5px]" onClick={() => onPick(o.id)} data-micro={o.id}>
          {o.label}
        </button>
      ))}
    </motion.div>
  )
}

/* ----------------------------------------------------------------- B10 DrawerNote（P0-3：重用 CH2 手繪油畫與手繪舊紙 A87） */
function DrawerCover({ ratio, children }: { ratio: number; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null)
  const [box, setBox] = useState({ w: 0, h: 0 })
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const upd = () => {
      const W = el.clientWidth
      const H = el.clientHeight
      if (W <= 0 || H <= 0) return
      const w = Math.max(W, H * ratio)
      setBox({ w, h: w / ratio })
    }
    upd()
    const ro = new ResizeObserver(upd)
    ro.observe(el)
    return () => ro.disconnect()
  }, [ratio])
  return (
    <div ref={ref} className="absolute inset-0 overflow-hidden">
      <div className="absolute left-1/2 top-1/2" style={{ width: box.w, height: box.h, transform: 'translate(-50%, -50%)' }}>
        {children}
      </div>
    </div>
  )
}
export function DrawerNote({ text }: { text: string | null }) {
  return (
    <div className="relative flex h-full min-h-0 items-center justify-center overflow-hidden bg-[#0A1016]" data-testid="ch5-drawer">
      <DrawerCover ratio={16 / 9}>
        {/* 尚未寫便條：提奧多的抽屜、手與暗紅二十面骰（il_sp2_03_drawer_dice.webp） */}
        {hasMedia(PANEL_ART.drawerDice) && (
          <motion.img
            src={`${BASE}${PANEL_ART.drawerDice}`}
            alt="提奧多的抽屜與二十面骰"
            className="absolute inset-0 h-full w-full object-cover"
            animate={{ opacity: text ? 0 : 1 }}
            transition={{ duration: 0.75, ease: 'easeInOut' }}
            draggable={false}
          />
        )}
        {/* 寫完便條：平滑過渡至同角度開抽屜淨景（il_sp2_07_drawer_open.webp） */}
        {hasMedia(PANEL_ART.drawerOpen) && (
          <motion.img
            src={`${BASE}${PANEL_ART.drawerOpen}`}
            alt="打開的抽屜"
            className="absolute inset-0 h-full w-full object-cover"
            initial={{ opacity: 0 }}
            animate={{ opacity: text ? 1 : 0 }}
            transition={{ duration: 0.75, ease: 'easeInOut' }}
            draggable={false}
          />
        )}
        {/* 玩家寫好的便條：以手繪撕邊舊紙（A87）優雅落進抽屜右側空位，不遮黃銅鑰匙 */}
        <AnimatePresence>
          {text && (
            <motion.div
              className="absolute z-10 flex items-center justify-center"
              style={{
                left: '48.5%',
                top: '50.5%',
                width: '23.5%',
                aspectRatio: '1.38 / 1',
              }}
              initial={{ opacity: 0, y: -22, scale: 1.08, rotate: -14 }}
              animate={{ opacity: 1, y: 0, scale: 1, rotate: -8 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.65, delay: 0.2, ease: [0.22, 1, 0.36, 1] }}
              data-testid="ch5-note-text"
            >
              {hasMedia(PANEL_ART.tornNote) ? (
                <img
                  src={`${BASE}${PANEL_ART.tornNote}`}
                  alt=""
                  className="pointer-events-none absolute inset-0 h-full w-full object-fill"
                  style={{
                    filter: 'saturate(0.84) brightness(0.86) contrast(1.02) drop-shadow(0 12px 20px rgba(0,0,0,0.78))',
                  }}
                  draggable={false}
                />
              ) : (
                <div className="pointer-events-none absolute inset-0 bg-[#D4C9B6] shadow-[0_12px_20px_rgba(0,0,0,0.78)]" />
              )}
              <span className="relative z-10 px-4 py-2 text-center font-serif-tc text-[clamp(14px,1.55vw,22px)] font-bold leading-snug tracking-[0.18em] text-[#1B222A]">
                {text}
              </span>
            </motion.div>
          )}
        </AnimatePresence>
      </DrawerCover>
      {/* 微冷暗角漸層 */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{ background: 'radial-gradient(78% 76% at 50% 50%, transparent 48%, rgba(7,11,16,0.58) 100%)' }}
        aria-hidden
      />
      <div className="absolute left-3 top-3 border border-[#A88759]/35 bg-[#0B1218]/86 px-2.5 py-1 font-serif-tc text-[12px] tracking-[0.2em] text-[#DDD4C2]">
        抽屜・二十面骰旁
      </div>
    </div>
  )
}
