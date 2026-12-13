// 終章尾聲《燙平的報紙》：01:40 2304 室簽結 → 02:14 沒有署名的「加權？」→ 七天後 21:00 燙平的報紙與提奧多
// → 十次裡三次 → 片尾四行白字 → 片名。
import { AnimatePresence, motion } from 'framer-motion'
import { useRef, useState } from 'react'
import { audio } from '../../audio/AudioManager'
import { Subtitles } from '../../components/Comms'
import { useEngine, useSequence } from '../../engine'
import type { Ch6FlagsIn } from './flags'
import { Ch6Plate, SpeakerCard } from './Plates'
import type { Run } from './run'

type Scene = 'office' | 'popup' | 'week' | 'paper' | 'credits' | 'title'
const REPLY_MAX = 20
const POPUP_WAIT_MS = 20000

export function closingLines(run: Run): string[] {
  const last =
    run.sabineReply === 'SILENT'
      ? '某處，有人等了一則沒有來的回覆，然後關掉了螢幕。'
      : run.rolledDie
        ? '某處，有人把一顆骰子的照片設成了桌布。'
        : '某處，有人在一張部署圖上，把補給門圈了起來。'
  return ['港區周邊的三十九名外勤人員，於十二月七日前完成輪調。', '灰鷗商旅於十二月三日公開承認資料外洩。', '子午線號於十一月二十二日深夜駛出防波堤，此後未再返回這座港口。', last]
}

export function Ch6Epilogue({ f, run, setRun, onDone }: { f: Ch6FlagsIn; run: Run; setRun: (p: Partial<Run>) => void; onDone: () => void }) {
  const eng = useEngine()
  const [scene, setScene] = useState<Scene>('office')
  const [reply, setReply] = useState<string | null>(null)
  const [draft, setDraft] = useState('')
  const [popupGone, setPopupGone] = useState(false)
  const [credit, setCredit] = useState(-1)
  const answer = useRef<((v: { kind: 'WEIGHTED' | 'CUSTOM' | 'SILENT'; text: string }) => void) | null>(null)
  const runRef = useRef(run)
  runRef.current = run
  const [lines, setLines] = useState<string[]>([])

  useSequence(
    async (s) => {
      audio.setRain('indoor')
      await s.wait(500)
      await s.say('CH6_036', 'CH6_037')
      // 02:14
      setScene('popup')
      audio.setRain('off')
      await s.wait(1800)
      audio.uiTick()
      const res = await s.until(
        new Promise<{ kind: 'WEIGHTED' | 'CUSTOM' | 'SILENT'; text: string }>((ok) => {
          answer.current = ok
          window.setTimeout(() => answer.current?.({ kind: 'SILENT', text: '' }), POPUP_WAIT_MS)
        }),
      )
      answer.current = null
      setRun({ sabineReply: res.kind, customReply: res.text })
      if (res.kind !== 'SILENT') {
        setReply(res.text)
        audio.uiTick()
      }
      await s.wait(3000)
      setPopupGone(true)
      await s.wait(1400)
      // 七天後
      setScene('week')
      await s.wait(2600)
      setScene('paper')
      audio.setRain('indoor')
      await s.wait(900)
      audio.footstep(true)
      await s.say('CH6_038')
      audio.footstep(true)
      await s.say('CH6_039', `CH6_040_${f.tie}`)
      await s.wait(500)
      await s.say('CH6_041', 'CH6_042', 'CH6_043', 'CH6_044')
      await s.wait(1200)
      // 片尾
      setScene('credits')
      audio.setRain('off')
      const ls = closingLines({ ...runRef.current, sabineReply: res.kind })
      setLines(ls)
      for (let i = 0; i < ls.length; i++) {
        setCredit(i)
        await s.wait(3600)
      }
      setScene('title')
      await s.wait(3800)
      onDone()
    },
    [],
  )

  const send = (kind: 'WEIGHTED' | 'CUSTOM' | 'SILENT', text: string) => answer.current?.({ kind, text })
  const clickAdvance = () => {
    if (eng.speaking || eng.awaiting) eng.skipLine()
  }

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-[#07090B] select-none" onClick={clickAdvance} data-testid="ch6-epilogue">
      <AnimatePresence mode="wait">
        {scene === 'office' && (
          <motion.div key="office" className="absolute inset-0 flex items-center justify-center gap-10 bg-[#0D141A]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.9 }}>
            <div className="w-[min(260px,22vw)]">
              <SpeakerCard id={eng.line?.speaker === 'FINK' ? 'fink' : 'rainer'} />
            </div>
            <div className="paper-sheet w-[min(420px,36vw)] px-5 py-4" data-testid="doc30">
              <div className="font-mono text-[11px] tracking-[0.2em] text-[#665C50]">DOC-30・第四處 2304 室</div>
              <div className="mt-1 font-serif-tc text-[20px] font-bold text-[#262E36]">停用與輪調令</div>
              <div className="mt-3 space-y-1.5 text-[13px] leading-relaxed text-[#3A3128]">
                <div>一、GV-7 即刻停用。</div>
                <div>二、港區周邊外勤三十九名，十四日內全部輪調。</div>
                <div>三、灰鷗商旅資料外洩，另案通報。</div>
              </div>
              <div className="mt-4 flex items-end justify-between">
                <span className="font-mono text-[12px] text-[#665C50]">11月23日 01:40</span>
                <span className="font-serif-tc text-[16px] italic text-[#262E36]">賴納</span>
              </div>
            </div>
          </motion.div>
        )}
        {scene === 'popup' && (
          <motion.div key="popup" className="absolute inset-0 bg-[#05070A]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 1.2 }}>
            <div className="absolute left-8 top-6 font-mono text-[12px] text-[#4B5A66]">02:14</div>
            <AnimatePresence>
              {!popupGone && (
                <motion.div
                  className="absolute bottom-10 right-10 w-[300px] bg-[#1A2026] px-4 py-3 ring-1 ring-[#8A9095]/40"
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  transition={{ delay: 1.6, duration: 0.8 }}
                  onClick={(e) => e.stopPropagation()}
                  data-testid="sabine-popup"
                >
                  <div className="mb-2 flex items-center justify-between">
                    <span className="inline-block h-2.5 w-16 bg-[#2C343B]" aria-label="沒有署名" />
                    <span className="font-mono text-[10px] text-[#8A9095]/70">未知來源</span>
                  </div>
                  <div className="font-serif-tc text-[17px] text-[#D6DCE0]">加權？</div>
                  {reply !== null ? (
                    <div className="mt-2 text-right font-serif-tc text-[15px] text-[#E4DFD4]" data-testid="sabine-reply">
                      {reply}
                    </div>
                  ) : (
                    <div className="mt-3 flex flex-col gap-2">
                      <button className="btn btn-on !text-[13px]" onClick={() => send('WEIGHTED', '加權。')} data-testid="reply-weighted">
                        送出「加權。」
                      </button>
                      <div className="flex gap-1.5">
                        <input
                          className="min-w-0 flex-1 bg-[#0F1418] px-2 py-1 font-serif-tc text-[13px] text-[#E4DFD4] outline-none ring-1 ring-[#4B5A66]"
                          maxLength={REPLY_MAX}
                          value={draft}
                          onChange={(e) => setDraft(e.target.value.slice(0, REPLY_MAX))}
                          onKeyDown={(e) => {
                            e.stopPropagation()
                            if (e.key === 'Enter' && draft.trim()) send('CUSTOM', draft.trim())
                          }}
                          placeholder="自己回（二十字以內）"
                          aria-label="自訂回覆"
                          data-testid="reply-input"
                        />
                        <button className="btn btn-ghost !px-2 !text-[12px]" disabled={!draft.trim()} onClick={() => send('CUSTOM', draft.trim())} data-testid="reply-custom">
                          送出
                        </button>
                      </div>
                      <button className="btn btn-ghost !text-[12px] text-[#8E9BA3]" onClick={() => send('SILENT', '')} data-testid="reply-silent">
                        不回
                      </button>
                    </div>
                  )}
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>
        )}
        {scene === 'week' && (
          <motion.div key="week" className="absolute inset-0 flex items-center justify-center bg-black" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.8 }}>
            <div className="font-serif-tc text-[30px] tracking-[0.6em] text-[#E4DFD4]">七天後</div>
          </motion.div>
        )}
        {scene === 'paper' && (
          <motion.div key="paper" className="absolute inset-0" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 1.2 }}>
            <Ch6Plate id="il_sp6_08_ironed_paper" rain="light" kenBurns={0.06} className="absolute inset-0" />
            <div className="absolute left-6 top-5 bg-[#0D141A]/70 px-3 py-1 font-mono text-[12px] tracking-wider text-[#D6CEBE]">11月29日 21:00・總部 2304 室</div>
          </motion.div>
        )}
        {(scene === 'credits' || scene === 'title') && (
          <motion.div key="credits" className="absolute inset-0 flex items-center justify-center bg-black" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 1 }} data-testid="closing-cards">
            <AnimatePresence mode="wait">
              {scene === 'credits' && credit >= 0 && (
                <motion.div key={credit} className="max-w-[760px] px-8 text-center font-serif-tc text-[20px] leading-relaxed tracking-[0.12em] text-[#F2F2F0]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 1.1 }}>
                  {lines[credit]}
                </motion.div>
              )}
              {scene === 'title' && (
                <motion.div key="title" className="text-center" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 1.4 }}>
                  <div className="font-serif-tc text-[40px] font-bold tracking-[0.4em] text-[#F2F2F0]">信賴區間</div>
                  <div className="mt-3 text-[14px] tracking-[0.6em] text-[#8FA1AB]">CONFIDENCE INTERVAL</div>
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>
        )}
      </AnimatePresence>
      {(scene === 'office' || scene === 'paper') && (
        <div className="absolute bottom-8 left-1/2 z-10 w-[min(760px,88vw)] -translate-x-1/2">
          <Subtitles variant="overlay" />
        </div>
      )}
      {(scene === 'credits' || scene === 'title') && (
        <button
          className="btn btn-ghost absolute right-4 top-3 z-20 !text-[12px] text-[#8FA1AB]"
          onClick={(e) => {
            e.stopPropagation()
            onDone()
          }}
          data-testid="ch6-skip-credits"
        >
          行動報告 ▸▸
        </button>
      )}
    </div>
  )
}
