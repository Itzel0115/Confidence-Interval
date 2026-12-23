// 右欄：左固定 112px 方形奧斯卡頭像＋右精簡現場時鐘、大字字幕（手動推進）、選項區；對話紀錄抽屜。
// v2.2：電影字幕浮層（沒人講話時完全淡出）、冷象牙白說話者名、酒紅倒數與截止線。
import { AnimatePresence, motion } from 'framer-motion'
import { useEffect, useRef } from 'react'
import type { ReactNode } from 'react'
import { useEngine } from '../engine'
import type { Speaker } from '../data/types'
import { clockLabel } from '../logic/sp1'
import { subtitleText } from '../logic/subtitle'
import { FadeSwap } from './FadeSwap'
import { ASSET, MediaImage, Placeholder } from './Media'

export const SPEAKER_ZH: Record<Speaker, string> = {
  OSCAR: '奧斯卡',
  VERA: '艾達',
  MILO: '米洛',
  RAINER: '賴納',
  PA: '車站廣播',
  TEODOR: '提奧多',
  FINK: '芬克',
  VDB: '范德堡夫人',
  ROCHE: '羅許',
  NOOR: '努兒',
  DEALER: '見習發牌員',
  OLDMAN: '韋斯特霍姆',
  HOSTESS: '藍廳接待',
  SABINE: '海爾',
  DASK: '達斯克少校',
  PELL: '佩爾',
  AALTO: '阿爾托博士',
  BENNO: '班諾',
  SELWYN: '塞爾溫上校',
  KROLL: '克羅爾',
  /** 電話那頭的聲響（沒有配音時的文字線索，例如蒸氣熨斗） */
  LINE: '電話另一端',
  /** CH2 回電決定：安布拉飯店的夜班禮賓（奧斯卡另一支電話的那一頭；沒有肖像） */
  CONCIERGE: '夜班禮賓',
}

// ---------------------------------------------------------------- 現場時鐘（C2 無框全寬類比桌面時計）
export function PlatformClock({ clockS, deadline, preview, signal, grace = null }: {
  clockS: number
  deadline: number
  preview: number | null
  signal: 'green' | 'yellow'
  /** 最後一條線索查完後保底的指認時間：還剩幾秒真實時間（null＝不在保底期間） */
  grace?: number | null
}) {
  const span = 240 // 顯示 22:00:00–22:04:00
  const late = clockS >= deadline - 60
  return (
    <div className="flex shrink-0 flex-col gap-1 px-0.5 py-0.5" aria-label="現場時鐘">
      <div className="flex items-baseline justify-between">
        <span className="font-serif-tc text-[11px] tracking-[0.22em] text-[#8E9BA3]">留在柱子旁的時間</span>
        {grace !== null ? (
          /* 保底期間現場時鐘停在截止前一格：這裡改報還能指認的真實秒數，不顯示會誤會成「已經到了」的 00:00 */
          <span className="text-[11px] text-[#D0837B]" data-testid="grace-left">
            指認剩 <span className="font-mono tabular text-[#F2B5AE]">{grace}</span> 秒
          </span>
        ) : (
          <span className="text-[10.5px] text-[#8E9BA3]">
            剩 <span className="font-mono tabular text-[#E4DFD4]">{clockLabel(Math.max(0, deadline - clockS), 0).slice(3)}</span>
          </span>
        )}
      </div>
      <div className="flex items-baseline justify-between">
        <div className={`font-mono text-[24px] leading-none tabular ${late ? 'text-[#D0837B]' : 'text-[#F0E9DC]'}`} data-testid="field-clock">
          {clockLabel(clockS)}
        </div>
        <span className="flex items-center gap-1 text-[10px] text-[#8E9BA3]">
          離開柱子 <span className="font-mono text-[#D0837B]" data-testid="field-deadline">{clockLabel(deadline)}</span>
          <span className={`ml-1 inline-block h-1.5 w-1.5 rounded-full ${signal === 'yellow' ? 'bg-[#D0837B]' : 'bg-[#6E9481]'}`} title="隧道號誌" />
        </span>
      </div>
      <div className="relative mt-0.5 h-[3px] bg-[#222E38]">
        <div className="absolute inset-y-0 left-0 bg-[#8C2D2A]" style={{ width: `${(Math.max(0, Math.min(clockS, span)) / span) * 100}%` }} />
        {preview !== null && (
          <motion.div
            className="absolute inset-y-0"
            style={{
              left: `${(Math.max(0, clockS) / span) * 100}%`,
              width: `${(Math.min(preview, span - clockS) / span) * 100}%`,
              background: clockS + preview > deadline ? '#C84B45' : 'rgba(227,218,199,0.55)',
            }}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
          />
        )}
        <div className="absolute -inset-y-1 w-[1.5px] bg-[#D0837B]" style={{ left: `${(deadline / span) * 100}%` }} />
      </div>
    </div>
  )
}

export function RemedyClock({ remaining, total, untimed }: { remaining: number; total: number; untimed: boolean }) {
  const s = Math.max(0, remaining)
  const whole = Math.ceil(s - 1e-9)
  const label = `${String(Math.floor(whole / 60)).padStart(2, '0')}:${String(whole % 60).padStart(2, '0')}`
  return (
    <div className="flex shrink-0 flex-col gap-1 bg-[#6B2F2C]/30 px-2.5 py-1.5 shadow-[0_6px_18px_rgba(0,0,0,0.4)]" aria-label="補救倒數">
      <div className="flex items-baseline justify-between">
        <div className="font-serif-tc text-[11px] tracking-[0.2em] text-[#E09A92]">車門關閉</div>
        <div className="font-mono text-[24px] leading-none tabular text-[#F2B5AE]" data-testid="remedy-countdown">
          {untimed ? '不計時' : total > 99 ? `${Math.ceil(s)}s` : label}
        </div>
      </div>
      <div className="relative h-[3px] overflow-hidden bg-[#241618]">
        <div className="absolute inset-y-0 left-0 bg-[#A83A35]" style={{ width: `${(s / total) * 100}%` }} />
        <div className="absolute inset-y-0 w-px bg-[#F2ECE0]" style={{ left: `${(10 / total) * 100}%` }} />
      </div>
      <div className="text-[10px] leading-snug text-[#C9A8A4]">
        剩 10 秒奧斯卡自動接管 ・ {untimed ? '行動節拍' : `剩 ${s.toFixed(1)}s`}
      </div>
    </div>
  )
}

/** 非月台階段的全寬無框時刻顯示。 */
export function SceneClock({ label, sub, progress = 0.5 }: { label: string; sub: string; progress?: number }) {
  return (
    <div className="flex shrink-0 flex-col gap-1 px-0.5 py-0.5">
      <div className="flex items-baseline justify-between">
        <span className="font-serif-tc text-[11px] tracking-[0.22em] text-[#8E9BA3]">{sub}</span>
        <span className="font-mono text-[22px] leading-none tabular text-[#F0E9DC]">{label}</span>
      </div>
      <div className="h-[2px] w-full bg-[#222E38]">
        <motion.div className="h-full bg-[#8C2D2A]/75" initial={false} animate={{ width: `${Math.round(Math.max(0, Math.min(1, progress)) * 1000) / 10}%` }} transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }} data-testid="scene-clock-bar" />
      </div>
    </div>
  )
}

// ---------------------------------------------------------------- 全寬實體相紙奧斯卡肖像（單獨置於時鐘下方、寬度佔滿右欄；有選項時自動收高絕不卡選項）
export function OscarPortrait({ compact = false }: { compact?: boolean }) {
  const { gs, line, speaking } = useEngine()
  const oscar = line?.speaker === 'OSCAR'
  return (
    <motion.div
      className="paper-sheet relative w-full shrink-0 p-1.5 pb-2 shadow-[0_12px_28px_rgba(0,0,0,0.62)]"
      animate={{ opacity: oscar ? 1 : 0.84 }}
      transition={{ duration: 0.35 }}
      data-testid="oscar-portrait"
    >
      <motion.div
        className="relative w-full overflow-hidden bg-[#111A22]"
        animate={{ height: compact ? 'clamp(124px, 20vh, 186px)' : 'clamp(182px, 31vh, 256px)' }}
        transition={{ duration: 0.38, ease: [0.22, 1, 0.36, 1] }}
      >
        <AnimatePresence mode="wait">
          <motion.div
            key={gs.expression}
            className="absolute inset-0"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25 }}
          >
            <MediaImage
              path={ASSET.portrait(gs.expression)}
              alt="奧斯卡"
              className="h-full w-full object-cover object-[50%_18%]"
              fallback={
                <Placeholder
                  className="h-full w-full"
                  label={`奧斯卡 · ${{ calm: '冷靜', listening: '專注聆聽', weary: '緊繃疲憊' }[gs.expression]}`}
                  sub="表情頭像"
                  file={`portrait_oscar_${gs.expression}.webp`}
                />
              }
            />
          </motion.div>
        </AnimatePresence>
        {oscar && speaking && (
          <div className="absolute bottom-2 right-2 flex items-end gap-0.5 bg-[#0A1016]/55 px-1.5 py-1" aria-label="語音聲波">
            {[0, 1, 2, 3].map((i) => (
              <motion.span
                key={i}
                className="w-[3px] bg-[#F2ECE0]/90"
                animate={{ height: [3, 12, 5, 10, 3] }}
                transition={{ repeat: Infinity, duration: 0.7 + i * 0.13 }}
              />
            ))}
          </div>
        )}
      </motion.div>
      <div className="mt-1.5 flex items-baseline justify-between px-1">
        <span className="font-serif-tc text-[11px] font-bold tracking-[0.28em] text-[#262E36]">奧斯卡</span>
        <span className="font-serif-tc text-[10px] tracking-[0.16em] text-[#665C50]">
          {{ calm: '冷靜', listening: '聆聽中', weary: '緊繃' }[gs.expression]}
        </span>
      </div>
    </motion.div>
  )
}

const FX_LABEL: Record<string, string> = { phone: '電話', pa: '廣播', radio: '無線電' }

/** 字幕：cinema＝工作站底部專屬無框寬銀幕字幕帶（永不遮擋上方按鈕）；overlay＝辦公室／全螢幕動態漫畫無框字幕；panel＝備用。 */
export function Subtitles({ variant = 'panel', idleText }: { variant?: 'panel' | 'overlay' | 'cinema'; idleText?: string }) {
  const { line, skipLine, awaiting, speaking, subEn } = useEngine()
  const active = awaiting || speaking
  if (variant === 'cinema') {
    const fit = cinemaFit(subtitleText(line?.zh ?? ''), subEn)
    return (
      <div
        className={`relative flex h-full w-full items-center justify-center px-8 ${active ? 'cursor-pointer' : ''}`}
        onClick={(e) => {
          if (!active) return
          e.stopPropagation()
          skipLine()
        }}
        aria-live="polite"
        data-testid="subtitle-box"
      >
        <FadeSwap
          item={
            line && active
              ? {
                  id: line.id,
                  from: { opacity: 0, y: 4 },
                  show: { opacity: 1, y: 0 },
                  transition: { duration: 0.2 },
                  className: 'flex w-full max-w-[min(960px,calc(100%-330px))] flex-col items-center text-center',
                  fit: fit.key,
                  node: (
                    <>
                      {!fit.inline && (
                        <div className="font-serif-tc text-[11.5px] leading-[1.25] tracking-[0.36em] text-[#C8A679]">
                          {SPEAKER_ZH[line.speaker]}
                          {line.radio && FX_LABEL[line.audio_fx] && <span className="ml-2 tracking-[0.18em] text-[#8E9BA3]">・{FX_LABEL[line.audio_fx]}</span>}
                        </div>
                      )}
                      <div className={`font-serif-tc sub-balance tracking-[0.04em] text-[#F5EFE3] ${fit.zh}`} data-testid="subtitle">
                        {fit.inline && <span className="mr-2.5 align-[1px] text-[11px] tracking-[0.3em] text-[#C8A679]">{SPEAKER_ZH[line.speaker]}</span>}
                        {subtitleText(line.zh)}
                      </div>
                      {subEn && <div className="sub-balance line-clamp-2 max-w-full text-[10.5px] italic leading-[1.25] text-[#8FA1AB]">{line.en_final ?? line.en_draft}</div>}
                    </>
                  ),
                }
              : {
                  id: 'idle',
                  show: { opacity: 0.45 },
                  className: 'font-serif-tc text-[12px] tracking-[0.28em] text-[#8E9BA3]',
                  node: idleText ?? '桌燈微亮 ・ 等待下一個指令',
                }
          }
        />
        {line && awaiting && (
          <div className="hint-pulse pointer-events-none absolute bottom-2 right-5 font-serif-tc text-[11px] tracking-[0.16em] text-[#C8A679]/85" data-testid="advance-hint">
            點擊或按 Space 繼續 ▸
          </div>
        )}
      </div>
    )
  }
  if (variant === 'overlay') {
    return (
      <AnimatePresence>
        {line && active && (
          <motion.div
            key="sub"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 4 }}
            transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
            className="relative cursor-pointer px-8 pb-6 pt-3 text-center"
            style={{
              background: 'radial-gradient(ellipse 72% 85% at 50% 55%, rgba(8,13,18,0.86) 0%, rgba(8,13,18,0.52) 65%, transparent 100%)',
            }}
            onClick={(e) => {
              e.stopPropagation()
              skipLine()
            }}
            aria-live="polite"
            data-testid="subtitle-box"
          >
            <div className="font-serif-tc text-[12px] tracking-[0.36em] text-[#C8A679]" style={{ textShadow: '0 2px 8px rgba(0,0,0,0.95)' }}>
              {SPEAKER_ZH[line.speaker]}
              {line.radio && FX_LABEL[line.audio_fx] && <span className="ml-2 tracking-[0.18em] text-[#A2AEB5]">・{FX_LABEL[line.audio_fx]}</span>}
            </div>
            <div
              className="font-serif-tc sub-balance mx-auto mt-1 max-w-[44em] text-[19.5px] leading-[1.68] text-[#F7F3EA]"
              style={{ textShadow: '0 2px 14px rgba(0,0,0,0.98), 0 0 28px rgba(0,0,0,0.88)' }}
              data-testid="subtitle"
            >
              {subtitleText(line.zh)}
            </div>
            {subEn && (
              <div className="sub-balance mx-auto mt-1 max-w-[54em] text-[12.5px] italic leading-snug text-[#B0BBC1]" style={{ textShadow: '0 2px 8px rgba(0,0,0,0.95)' }}>
                {line.en_final ?? line.en_draft}
              </div>
            )}
            {awaiting && (
              <div className="hint-pulse absolute bottom-1 right-4 font-serif-tc text-[11px] tracking-[0.22em] text-[#C8A679]/90" data-testid="advance-hint">
                點擊或按 Space 繼續 ▸
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    )
  }
  return (
    <div
      className={`relative shrink-0 cursor-pointer border bg-[#111A22] px-3 pb-6 pt-2.5 transition-colors ${awaiting ? 'border-[#D6CEBE]/45' : 'border-[#2F404B]'}`}
      style={{ minHeight: 104 }}
      onClick={() => active && skipLine()}
      aria-live="polite"
      data-testid="subtitle-box"
    >
      {line ? (
        <>
          <div className="text-[12px] tracking-wider text-[#D6CEBE]">
            {SPEAKER_ZH[line.speaker]}
            {line.radio && FX_LABEL[line.audio_fx] && <span className="ml-1.5 text-[#8FA1AB]">— {FX_LABEL[line.audio_fx]}</span>}
          </div>
          <div className="font-serif-tc mt-0.5 text-[16.5px] leading-[1.62] text-[#E4DFD4]" data-testid="subtitle">
            {subtitleText(line.zh)}
          </div>
          {subEn && <div className="mt-1 text-[12.5px] italic leading-snug text-[#8FA1AB]">{line.en_final ?? line.en_draft}</div>}
        </>
      ) : (
        <div className="text-[13px] text-[#8FA1AB]">（通訊靜默）</div>
      )}
      {awaiting && (
        <div className="hint-pulse absolute bottom-1.5 right-2.5 text-[11.5px] tracking-wider text-[#D6CEBE]" data-testid="advance-hint">
          點擊或按 Space 繼續 ▸
        </div>
      )}
    </div>
  )
}

/**
 * 74px 字幕帶防溢出：依字數與「附加英文」決定字級與說話者名的位置（上方獨立一行 ↔ 行首內嵌）。
 * 1280×720 下中欄寬約 950px：18px 約 52 字一行、16px 約 59 字、15px 約 63 字；最長台詞 105 字＝兩行內。
 */
function cinemaFit(zh: string, en: boolean): { key: string; inline: boolean; zh: string } {
  const n = [...zh].length
  if (en) return { key: 'en', inline: true, zh: 'text-[15px] leading-[1.36]' }
  if (n <= 44) return { key: 'short', inline: false, zh: 'mt-0.5 text-[18px] leading-[1.5]' }
  if (n <= 60) return { key: 'mid', inline: false, zh: 'mt-0.5 text-[16.5px] leading-[1.42]' }
  return { key: 'long', inline: true, zh: 'text-[16px] leading-[1.42]' }
}

/** TopBar「對話紀錄」抽屜：取代常駐逐字稿框。 */
export function DialogueLog() {
  const { transcript, logOpen, setLogOpen, subEn, replayLast } = useEngine()
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (logOpen) ref.current?.scrollTo({ top: ref.current.scrollHeight })
  }, [logOpen, transcript.length])
  return (
    <AnimatePresence>
      {logOpen && (
        <motion.div className="fixed inset-0 z-40" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setLogOpen(false)}>
          <motion.aside
            role="dialog"
            aria-label="對話紀錄"
            className="absolute bottom-0 right-0 top-0 flex w-[min(420px,92vw)] flex-col bg-[#111A22]/97 shadow-[inset_1px_0_0_#2F404B,0_25px_50px_-12px_rgba(0,0,0,0.25)]"
            initial={{ x: 40 }}
            animate={{ x: 0 }}
            exit={{ x: 40 }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#2F404B] px-4 py-2.5">
              <span className="text-[13px] tracking-widest text-[#E4DFD4]">對話紀錄</span>
              <span className="flex gap-1">
                <button className="btn" onClick={replayLast}>
                  重播上一句
                </button>
                <button className="btn" onClick={() => setLogOpen(false)} aria-label="關閉">
                  ×
                </button>
              </span>
            </div>
            <div ref={ref} className="flex-1 overflow-y-auto px-4 py-3 text-[14px] leading-relaxed">
              {transcript.length === 0 && <div className="text-[#8FA1AB]">尚無對話。</div>}
              {transcript.map((l, i) => (
                <div key={i} className="mb-2.5">
                  <span className="text-[12px] text-[#D6CEBE]">{SPEAKER_ZH[l.speaker]}</span>
                  <div className="font-serif-tc text-[#E4DFD4]">{subtitleText(l.zh)}</div>
                  {subEn && <div className="text-[12px] italic text-[#8FA1AB]">{l.en_final ?? l.en_draft}</div>}
                </div>
              ))}
            </div>
          </motion.aside>
        </motion.div>
      )}
    </AnimatePresence>
  )
}

export function ChoiceArea({ children }: { children?: ReactNode }) {
  const { choice } = useEngine()
  return (
    <div className="shrink-0 space-y-2">
      {children}
      <AnimatePresence>
        {choice && (
          <motion.div
            key="choice"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="space-y-1.5"
          >
            {choice.prompt && <div className="text-[12px] text-[#8FA1AB]">{choice.prompt}</div>}
            {choice.options.map((o) => (
              <button
                key={o.id}
                disabled={o.disabled}
                data-choice={o.id}
                className={`choice ${o.accent ? 'choice-accent' : ''}`}
                onClick={() => choice.resolve(o.id)}
              >
                <div>{o.label}</div>
                {o.sub && <div className="text-[11px] text-[#8FA1AB]">{o.sub}</div>}
              </button>
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
