// 右欄：左固定 112px 方形奧斯卡頭像＋右精簡現場時鐘、大字字幕（手動推進）、選項區；對話紀錄抽屜。
// v2.2：電影字幕浮層（沒人講話時完全淡出）、冷象牙白說話者名、酒紅倒數與截止線。
import { AnimatePresence, motion } from 'framer-motion'
import { useEffect, useRef } from 'react'
import type { ReactNode } from 'react'
import { useEngine } from '../engine'
import type { Speaker } from '../data/types'
import { clockLabel } from '../logic/sp1'
import { ASSET, MediaImage, Placeholder } from './Media'

export const SPEAKER_ZH: Record<Speaker, string> = {
  OSCAR: '奧斯卡',
  VERA: '薇拉',
  MILO: '米洛',
  RAINER: '賴納',
  PA: '車站廣播',
}

// ---------------------------------------------------------------- 現場時鐘（精簡版，置於頭像右側）
export function PlatformClock({ clockS, deadline, preview, signal }: {
  clockS: number
  deadline: number
  preview: number | null
  signal: 'green' | 'yellow'
}) {
  const span = 240 // 顯示 22:00:00–22:04:00
  const late = clockS >= deadline - 60
  return (
    <div className="flex h-full min-w-0 flex-1 flex-col justify-between border border-[#2F404B] bg-[#111A22] px-2 py-1.5" aria-label="現場時鐘">
      <div className="text-[10px] tracking-[0.25em] text-[#8FA1AB]">月台現場時間</div>
      <div className={`font-mono text-[24px] leading-none tabular ${late ? 'text-[#D0837B]' : 'text-[#E4DFD4]'}`} data-testid="field-clock">
        {clockLabel(clockS)}
      </div>
      <div className="flex items-baseline justify-between text-[10.5px] text-[#8FA1AB]">
        <span>
          截止 <span className="font-mono text-[#D0837B]">22:03:30</span>
        </span>
        <span>
          剩 <span className="font-mono tabular text-[#E4DFD4]">{clockLabel(Math.max(0, deadline - clockS), 0).slice(3)}</span>
        </span>
      </div>
      <div className="relative h-2 bg-[#202D38]">
        <div className="absolute inset-y-0 left-0 bg-[#4B616E]" style={{ width: `${(Math.min(clockS, span) / span) * 100}%` }} />
        {preview !== null && (
          <motion.div
            className="absolute inset-y-0"
            style={{
              left: `${(clockS / span) * 100}%`,
              width: `${(Math.min(preview, span - clockS) / span) * 100}%`,
              background: clockS + preview > deadline ? '#964641' : 'rgba(214,206,190,0.45)',
            }}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
          />
        )}
        <div className="absolute -inset-y-0.5 w-0.5 bg-[#964641]" style={{ left: `${(deadline / span) * 100}%` }} />
      </div>
      <div className="flex items-center justify-between text-[10px] text-[#8FA1AB]">
        <span className="font-mono">22:00</span>
        <span className="flex items-center gap-1">
          隧道號誌
          <span className={`inline-block h-2 w-2 rotate-45 ${signal === 'yellow' ? 'bg-[#D0837B]' : 'bg-[#6E9481]'}`} />
        </span>
        <span className="font-mono">22:04</span>
      </div>
    </div>
  )
}

export function RemedyClock({ remaining, total, untimed }: { remaining: number; total: number; untimed: boolean }) {
  const s = Math.max(0, remaining)
  const label = `00:${String(Math.ceil(s - 1e-9)).padStart(2, '0')}`
  return (
    <div className="flex h-full min-w-0 flex-1 flex-col justify-between border border-[#964641] bg-[#6B2F2C]/25 px-2 py-1.5" aria-label="補救倒數">
      <div className="flex items-baseline justify-between">
        <div className="text-[11px] tracking-[0.2em] text-[#D0837B]">車門關閉</div>
        <div className="font-mono text-[28px] leading-none tabular text-[#D0837B]" data-testid="remedy-countdown">
          {untimed ? '不計時' : total > 99 ? `${Math.ceil(s)}s` : label}
        </div>
      </div>
      <div className="relative h-2 overflow-hidden bg-[#202D38]">
        <div className="absolute inset-y-0 left-0 bg-[#964641]" style={{ width: `${(s / total) * 100}%` }} />
        <div className="absolute inset-y-0 w-px bg-[#E4DFD4]" style={{ left: `${(10 / total) * 100}%` }} />
      </div>
      <div className="text-[10px] leading-snug text-[#8FA1AB]">
        剩 10 秒奧斯卡自動接管
        <br />
        {untimed ? '行動節拍：每個動作仍扣秒數' : `總 ${total}s ・ 剩 ${s.toFixed(1)}s`}
      </div>
    </div>
  )
}

/** 非月台階段的精簡時刻卡（與頭像並排）。 */
export function SceneClock({ label, sub }: { label: string; sub: string }) {
  return (
    <div className="flex h-full min-w-0 flex-1 flex-col justify-center gap-1 border border-[#2F404B] bg-[#111A22] px-2 py-1.5">
      <div className="text-[10px] tracking-[0.25em] text-[#8FA1AB]">{sub}</div>
      <div className="font-mono text-[24px] leading-none tabular text-[#E4DFD4]">{label}</div>
    </div>
  )
}

// ---------------------------------------------------------------- 頭像（固定 112px 方形，永不壓縮）
export function OscarPortrait({ size = 112 }: { size?: number }) {
  const { gs, line, speaking } = useEngine()
  const oscar = line?.speaker === 'OSCAR'
  return (
    <motion.div
      className="relative shrink-0 overflow-hidden border border-[#2F404B]"
      style={{ width: size, height: size }}
      animate={{ opacity: oscar ? 1 : 0.62 }}
      transition={{ duration: 0.35 }}
      data-testid="oscar-portrait"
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
            className="h-full w-full object-cover"
            fallback={
              <Placeholder
                className="h-full w-full"
                label={`奧斯卡 · ${{ calm: '冷靜', listening: '專注聆聽', weary: '緊繃疲憊' }[gs.expression]}`}
                sub="1:1 表情頭像"
                file={`portrait_oscar_${gs.expression}.png`}
              />
            }
          />
        </motion.div>
      </AnimatePresence>
      {oscar && speaking && (
        <div className="absolute bottom-1.5 right-1.5 flex items-end gap-0.5" aria-label="語音聲波">
          {[0, 1, 2, 3].map((i) => (
            <motion.span
              key={i}
              className="w-[3px] bg-[#D6CEBE]/80"
              animate={{ height: [3, 11, 5, 9, 3] }}
              transition={{ repeat: Infinity, duration: 0.7 + i * 0.13 }}
            />
          ))}
        </div>
      )}
    </motion.div>
  )
}

const FX_LABEL: Record<string, string> = { phone: '電話', pa: '廣播', radio: '無線電' }

/** 字幕：panel＝右欄常駐框；overlay＝電影字幕浮層（沒人講話時完全淡出）。 */
export function Subtitles({ variant = 'panel' }: { variant?: 'panel' | 'overlay' }) {
  const { line, skipLine, awaiting, speaking, subEn } = useEngine()
  const active = awaiting || speaking
  if (variant === 'overlay') {
    return (
      <AnimatePresence>
        {line && active && (
          <motion.div
            key="sub"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 5 }}
            transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
            className="relative cursor-pointer px-8 pb-6 pt-3 text-center"
            style={{
              background: 'linear-gradient(180deg, rgba(13,20,27,0.84) 0%, rgba(11,17,23,0.94) 100%)',
              backdropFilter: 'blur(8px)',
              boxShadow: '0 10px 32px rgba(5,10,15,0.6), inset 0 1px 0 rgba(200,154,91,0.32), 0 0 0 1px rgba(47,64,75,0.72)',
            }}
            onClick={(e) => {
              e.stopPropagation()
              skipLine()
            }}
            aria-live="polite"
            data-testid="subtitle-box"
          >
            <div className="inline-flex items-center gap-2 text-[11.5px] tracking-[0.28em] text-[#D6CEBE]">
              <span
                className={`inline-block h-1.5 w-1.5 rotate-45 ${line.speaker === 'OSCAR' ? 'bg-[#C89A5B]' : line.speaker === 'VERA' ? 'bg-[#8EB0B8]' : 'bg-[#729684]'}`}
              />
              <span>{SPEAKER_ZH[line.speaker]}</span>
              {line.radio && FX_LABEL[line.audio_fx] && (
                <span className="font-mono text-[10px] tracking-[0.16em] text-[#8FA1AB]">// {FX_LABEL[line.audio_fx]}</span>
              )}
            </div>
            <div className="font-serif-tc sub-balance mx-auto mt-1.5 max-w-[44em] text-[18.5px] leading-[1.68] text-[#E4DFD4]" data-testid="subtitle">
              {line.zh}
            </div>
            {subEn && <div className="sub-balance mx-auto mt-1 max-w-[54em] text-[12.5px] italic leading-snug text-[#8FA1AB]">{line.en_final ?? line.en_draft}</div>}
            {awaiting && (
              <div className="hint-pulse absolute bottom-1.5 right-4 font-mono text-[10.5px] tracking-[0.18em] text-[#C89A5B]/90" data-testid="advance-hint">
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
            {line.zh}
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
            className="absolute bottom-0 right-0 top-0 flex w-[min(420px,92vw)] flex-col border-l border-[#2F404B] bg-[#111A22]/97 shadow-2xl"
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
                  <div className="font-serif-tc text-[#E4DFD4]">{l.zh}</div>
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
