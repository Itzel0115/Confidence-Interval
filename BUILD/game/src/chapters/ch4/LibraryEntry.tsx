// 進圖書室的人物介紹（場二，視覺質感精修）：
// 取消 2.5 秒自動掃過，改由玩家點「下一位 ▸」（或點畫面／按空白鍵）控節奏推進，右上角保留「略過介紹」。
// 移除圓圈框，改為諜戰檔案「細黃銅折線引導線＋5px 羊皮紙菱形錨點」與柔和無邊界放射壓暗，四張卡片嚴格避開人物頭部（含佩爾）。
// 頂部常駐「已辨識名牌列（1/4 → 4/4）」，點任一已辨識名牌可當場回看。
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { useEffect, useState } from 'react'
import { audio } from '../../audio/AudioManager'
import { Subtitles } from '../../components/Comms'
import { ASSET, MediaImage } from '../../components/Media'
import { useEngine } from '../../engine'
import { Ch4Portrait, PORTRAIT_META } from './Plates'
import type { Ch4PortraitId } from './Plates'

export const ENTRY_PLATE = 'il_sp4_01_library'
export const ENTRY_TAG = '21:06 子午線號七層圖書室'
/** 028 依序亮的三張、030 亮的一張 */
export const SEAT_CARDS: Ch4PortraitId[] = ['vanderbilt', 'dask', 'pell']
export const STAGE_CARDS: Ch4PortraitId[] = ['sabine']
export const ALL_ENTRY_CARDS: Ch4PortraitId[] = [...SEAT_CARDS, ...STAGE_CARDS]

/** 四位角色在 16:9 舞台（viewBox 1000×562）的零遮頭卡片座標、細黃銅折線與菱形錨點 */
export interface EntryLayout {
  spot: [string, string]
  card: { left: number; top: number } // 百分比（0..100）
  leader: string
  anchor: [number, number]
}
export const ENTRY_LAYOUT: Record<Ch4PortraitId, EntryLayout> = {
  vanderbilt: {
    spot: ['9%', '67%'],
    card: { left: 16, top: 18 },
    leader: '160,210 112,210 92,350',
    anchor: [92, 350],
  },
  dask: {
    spot: ['35%', '68%'],
    card: { left: 55, top: 18 },
    leader: '550,210 438,210 366,358',
    anchor: [366, 358],
  },
  pell: {
    spot: ['71%', '66%'],
    card: { left: 12, top: 18 },
    leader: '415,212 612,212 686,348',
    anchor: [686, 348],
  },
  sabine: {
    spot: ['45%', '38%'],
    card: { left: 57, top: 19 },
    leader: '570,205 516,205 492,226',
    anchor: [492, 226],
  },
}

export type EntryStage = 'seats' | 'stage' | 'shrink'
export interface EntryView {
  stage: EntryStage
  /** 目前主線進度停在哪一張卡 */
  card: Ch4PortraitId | null
  /** 已經登場辨識過的角色 */
  seen: Ch4PortraitId[]
  /** 該句台詞說完、等待玩家點「下一位 ▸」推進 */
  waiting: boolean
  /** 是否為最後一位（薩賓娜） */
  isLast?: boolean
  /** 縮回左欄時的目標（工作站左欄在視窗裡的位置） */
  to?: { x: number; y: number; w: number; h: number } | null
}

function useViewport() {
  const get = () => ({ w: typeof window === 'undefined' ? 1280 : window.innerWidth, h: typeof window === 'undefined' ? 720 : window.innerHeight })
  const [vp, setVp] = useState(get)
  useEffect(() => {
    const f = () => setVp(get())
    window.addEventListener('resize', f)
    return () => window.removeEventListener('resize', f)
  }, [])
  return vp
}

/** 諜戰人物情報卡（378px 基準等比縮放，保留雙層舊黃銅細框＋低飽和陣營標籤＋一句立場提醒） */
export function IntroCard({ id, k = 1 }: { id: Ch4PortraitId; k?: number }) {
  const meta = PORTRAIT_META(id)
  return (
    <div
      className="flex gap-3 border border-[#B59E78]/60 bg-[#0A1016]/[0.93] p-3 shadow-[0_18px_46px_rgba(0,0,0,0.78)]"
      style={{
        width: 378,
        outline: '1px solid rgba(181,158,120,0.20)',
        outlineOffset: 4,
        transform: `scale(${k})`,
        transformOrigin: 'top left',
      }}
      data-testid="ch4-intro-card"
      data-card={id}
    >
      <Ch4Portrait id={id} className="h-[108px] w-[92px] shrink-0 border border-[#B59E78]/45" />
      <div className="min-w-0 flex-1">
        <span
          className="mb-1 inline-block border bg-[#0E151C]/85 px-1.5 py-px font-serif-tc text-[10.5px] tracking-[0.12em]"
          style={{ color: meta.tagCol, borderColor: meta.tagCol }}
        >
          {meta.tag}
        </span>
        <div className="font-serif-tc text-[19px] font-medium tracking-[0.1em] text-[#DCD4C4]">{meta.name}</div>
        <div className="mt-0.5 mb-1.5 font-serif-tc text-[11.5px] text-[#7F8D96]">{meta.role}</div>
        <div className="border-t border-[#B59E78]/25 pt-1.5 font-serif-tc text-[12px] leading-[1.5] text-[#C8C0B2]">{meta.memo}</div>
      </div>
    </div>
  )
}

export function LibraryEntry({
  v,
  onNext,
  onSkip,
}: {
  v: EntryView
  onNext: () => void
  onSkip: () => void
}) {
  const eng = useEngine()
  const reduce = useReducedMotion() ?? false
  const vp = useViewport()
  // 使用者點擊頂部名牌列時暫時切回檢視已看過的角色；主線換新角色時自動切回最新
  const [inspect, setInspect] = useState<Ch4PortraitId | null>(null)
  useEffect(() => {
    setInspect(null)
  }, [v.card])

  const activeId = inspect ?? v.card
  const layout = activeId ? ENTRY_LAYOUT[activeId] : null

  // 16:9 舞台計算（對齊 object-cover，確保 1280×720 與 1920×1080 折線與卡片邊緣零偏差）
  const W = Math.max(vp.w, (vp.h * 16) / 9)
  const H = (W * 9) / 16
  const ox = (vp.w - W) / 2
  const oy = (vp.h - H) / 2
  const k = W / 1280

  const handleAdvance = () => {
    if (eng.speaking || eng.awaiting) {
      eng.skipLine()
      return
    }
    if (v.waiting) {
      audio.uiTick()
      onNext()
    }
  }

  // 空白鍵推進（僅在沒有打字或台詞結束等待時推進下一位；正在說話時交給引擎原有的 skipLine）
  useEffect(() => {
    if (v.stage === 'shrink') return
    const onKey = (e: KeyboardEvent) => {
      if (e.code !== 'Space' && e.code !== 'Enter') return
      if (e.target instanceof HTMLElement && e.target.tagName === 'BUTTON') return
      if (eng.speaking || eng.awaiting) return
      if (v.waiting) {
        e.preventDefault()
        audio.uiTick()
        onNext()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [v.stage, v.waiting, eng.speaking, eng.awaiting, onNext])

  const shrink = v.stage === 'shrink' && v.to
  const seenCount = v.seen.length

  return (
    <motion.div
      className="fixed z-[60] cursor-pointer overflow-hidden bg-[#070B0F]"
      initial={{ opacity: 0, left: 0, top: 0, width: vp.w, height: vp.h }}
      animate={
        shrink && !reduce
          ? { opacity: 0.4, left: v.to!.x, top: v.to!.y, width: v.to!.w, height: v.to!.h }
          : { opacity: v.stage === 'shrink' ? 0 : 1, left: 0, top: 0, width: vp.w, height: vp.h }
      }
      exit={{ opacity: 0, transition: { duration: 0.3 } }}
      transition={{ duration: v.stage === 'shrink' ? 0.65 : 0.6, ease: [0.22, 1, 0.36, 1] }}
      onClick={handleAdvance}
      role="dialog"
      aria-label="進圖書室"
      data-testid="ch4-library-entry"
      data-stage={v.stage}
      data-card={activeId ?? ''}
      data-waiting={v.waiting ? 1 : 0}
    >
      {/* 16:9 精準對齊舞台：底圖、柔和放射壓暗、細黃銅折線與卡片共享同一座標系 */}
      <div className="pointer-events-none absolute" style={{ left: ox, top: oy, width: W, height: H }}>
        <MediaImage
          path={ASSET.illustration(ENTRY_PLATE)}
          alt="子午線號七層圖書室"
          className="absolute inset-0 h-full w-full object-cover"
          fallback={<div className="absolute inset-0 bg-[#141C24]" />}
        />
        {/* 柔和無邊界放射壓暗：聚焦人物肩部，絕不畫圓圈框 */}
        <div
          className="absolute inset-0 transition-all duration-500"
          style={{
            background: layout
              ? `radial-gradient(ellipse 30% 38% at ${layout.spot[0]} ${layout.spot[1]}, rgba(9,14,19,0.04) 0%, rgba(9,14,19,0.44) 55%, rgba(7,11,15,0.78) 100%)`
              : 'radial-gradient(ellipse 65% 65% at 50% 50%, rgba(9,14,19,0.12) 0%, rgba(7,11,15,0.72) 100%)',
          }}
        />
        {/* 細黃銅折線引導線＋5px 羊皮紙菱形錨點 */}
        {v.stage !== 'shrink' && layout && (
          <svg
            className="absolute inset-0 h-full w-full"
            viewBox="0 0 1000 562"
            preserveAspectRatio="none"
            aria-hidden
            data-testid="ch4-entry-callout"
          >
            <polyline points={layout.leader} fill="none" stroke="rgba(197,179,146,0.76)" strokeWidth="1.25" />
            <polygon
              points={`${layout.anchor[0]},${layout.anchor[1] - 5} ${layout.anchor[0] + 5},${layout.anchor[1]} ${layout.anchor[0]},${layout.anchor[1] + 5} ${layout.anchor[0] - 5},${layout.anchor[1]}`}
              fill="#DCD4C4"
              stroke="#070B0F"
              strokeWidth="1.2"
            />
          </svg>
        )}
        {/* 人物情報卡：嚴格避開人物頭部 */}
        {v.stage !== 'shrink' && (
          <AnimatePresence mode="wait">
            {activeId && layout && (
              <motion.div
                key={activeId}
                className="pointer-events-none absolute z-[13]"
                style={{ left: `${layout.card.left}%`, top: `${layout.card.top}%` }}
                initial={reduce ? { opacity: 0 } : { opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                transition={{ duration: reduce ? 0.15 : 0.32, ease: [0.22, 1, 0.36, 1] }}
              >
                <IntroCard id={activeId} k={k} />
              </motion.div>
            )}
          </AnimatePresence>
        )}
      </div>

      {v.stage !== 'shrink' && (
        <>
          {/* 頂部常駐已辨識名牌列（1/4 → 4/4）＋場景標籤＋略過介紹 */}
          <div className="absolute inset-x-4 top-3.5 z-[15] flex items-center justify-between gap-3">
            <div className="flex items-center gap-1.5" data-testid="ch4-entry-roster">
              {ALL_ENTRY_CARDS.map((id) => {
                const seen = v.seen.includes(id)
                const cur = activeId === id
                const meta = PORTRAIT_META(id)
                return (
                  <button
                    key={id}
                    type="button"
                    disabled={!seen}
                    onClick={(e) => {
                      e.stopPropagation()
                      if (!seen) return
                      audio.uiTick()
                      setInspect(id)
                    }}
                    className="flex items-center gap-2 border px-2 py-1 text-left transition-all duration-200 disabled:cursor-default"
                    style={{
                      opacity: seen ? 1 : 0.36,
                      background: cur ? 'rgba(22,32,42,0.94)' : 'rgba(10,16,22,0.84)',
                      borderColor: cur ? '#B59E78' : seen ? 'rgba(181,158,120,0.38)' : 'rgba(181,158,120,0.16)',
                      boxShadow: cur ? 'inset 0 -2px 0 #B59E78' : undefined,
                    }}
                    data-roster={id}
                    data-seen={seen ? 1 : 0}
                  >
                    <Ch4Portrait id={id} className="h-[26px] w-[26px] shrink-0 border border-[#B59E78]/35" />
                    <div className="leading-tight">
                      <div className="font-serif-tc text-[12px] text-[#DCD4C4]">{seen ? meta.short : '未辨識'}</div>
                      <div className="font-serif-tc text-[10px] text-[#B59E78]">{seen ? meta.tag.split('・')[0] : '—'}</div>
                    </div>
                  </button>
                )
              })}
            </div>

            <div className="flex shrink-0 items-center gap-2">
              <div
                className="pointer-events-none border border-[#B59E78]/25 bg-[#0A1016]/85 px-2.5 py-1 font-serif-tc text-[12px] tracking-[0.14em] text-[#DCD4C4]"
                data-testid="ch4-entry-tag"
              >
                {ENTRY_TAG}
              </div>
              <button
                type="button"
                className="border border-[#B59E78]/35 bg-[#121B23] px-2.5 py-1 font-serif-tc text-[12px] tracking-[0.1em] text-[#B7C0C6] transition-colors hover:border-[#B59E78]/70 hover:bg-[#1A2631] hover:text-[#DCD4C4]"
                onClick={(e) => {
                  e.stopPropagation()
                  audio.uiTick()
                  onSkip()
                }}
                data-testid="ch4-entry-skip"
              >
                略過介紹
              </button>
            </div>
          </div>

          {/* 底部字幕與推進列 */}
          <div
            className="pointer-events-none absolute inset-x-0 bottom-0 z-[15] flex items-end justify-between gap-4 px-6 pb-4 pt-12"
            style={{ background: 'linear-gradient(0deg, rgba(7,11,15,0.96) 55%, transparent)' }}
          >
            <div className="w-[140px] shrink-0 font-serif-tc text-[12px] text-[#7F8D96]" data-testid="ch4-entry-count">
              已辨識 <b className="font-mono text-[#DCD4C4]">{seenCount} / 4</b>
            </div>
            <div className="pointer-events-auto min-w-0 flex-1">
              <Subtitles variant="overlay" />
            </div>
            <div className="pointer-events-auto flex w-[140px] shrink-0 justify-end">
              <button
                type="button"
                className="border border-[#B59E78] bg-[#1F2C38] px-3.5 py-1.5 font-serif-tc text-[12.5px] tracking-[0.1em] text-[#DCD4C4] transition-all hover:bg-[#263644]"
                style={{
                  boxShadow: 'inset 0 -2px 0 #B59E78',
                  opacity: v.waiting || eng.awaiting ? 1 : 0.72,
                }}
                onClick={(e) => {
                  e.stopPropagation()
                  if (eng.speaking || eng.awaiting) {
                    eng.skipLine()
                    if (v.waiting) onNext()
                    return
                  }
                  if (v.waiting) {
                    audio.uiTick()
                    onNext()
                  }
                }}
                data-testid="ch4-entry-next"
              >
                {v.isLast ? '進入圖書室 ▸' : '下一位 ▸'}
              </button>
            </div>
          </div>
        </>
      )}
    </motion.div>
  )
}
