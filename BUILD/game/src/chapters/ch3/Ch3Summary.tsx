// CH3 行動報告卡：實體檔案紙＋大字奧斯卡一句話（CH3_095A／B／C）；三格關鍵數字；三欄評價（行動結果／判斷品質／分析品質，V2 SP3 §4）；
// 匯出 sp3_session.R；寫入 ci_ch3_flags 供後續章節承接。
import { AnimatePresence, motion } from 'framer-motion'
import { useEffect, useMemo, useState } from 'react'
import { audio } from '../../audio/AudioManager'
import { Icon } from '../../components/TopBar'
import { useEngine, useSequence } from '../../engine'
import { useRLab } from '../../rlab/RLab'
import { SUSP_FACE, fmtMoney, gradeCh3, referenceBlue, referenceMain, suspFlag } from './core'
import type { Grade } from './core'
import { blueDeck, buildSp3Script, mainDeck, sp3 } from './data'
import { saveCh3Flags, useStartCh3 } from './start'
import { useChapterEntry } from '../entries'

const LINE_FOR: Record<Grade, string> = { A: 'CH3_095A', B: 'CH3_095B', C: 'CH3_095C' }
const STAMP_INK: Record<Grade, string> = { A: '#9fc3a9', B: '#C89A5B', C: '#D0837B' }
const STAMP_MASK = 'radial-gradient(circle at 30% 35%, #000 55%, rgba(0,0,0,.72) 80%)'

function Stamp({ g, size = 'md', delay = 0 }: { g: Grade; size?: 'md' | 'lg'; delay?: number }) {
  const ink = STAMP_INK[g]
  const box = size === 'lg' ? 'h-[54px] w-[54px] text-[32px]' : 'h-[40px] w-[40px] text-[22px]'
  return (
    <motion.span
      className={`relative inline-flex shrink-0 items-center justify-center font-serif-tc font-bold ${box}`}
      style={{ color: ink, border: `2px solid ${ink}`, outline: `1px solid ${ink}`, outlineOffset: 2, opacity: 0.92, maskImage: STAMP_MASK, WebkitMaskImage: STAMP_MASK }}
      initial={{ scale: 1.6, opacity: 0, rotate: -14 }}
      animate={{ scale: 1, opacity: 0.92, rotate: -6 }}
      transition={{ delay, type: 'spring', stiffness: 380, damping: 18 }}
      data-stamp={g}
    >
      {g}
    </motion.span>
  )
}

export function Ch3Summary() {
  const { gs, reset, go, script: lines } = useEngine()
  const lab = useRLab()
  const startCh3 = useStartCh3()
  const ch4Entry = useChapterEntry<(f: { reached20k: boolean; vdbSuspicion: number; rapport: number; blueNet: number }, tie: 'CRIMSON' | 'NAVY' | 'SELF') => Promise<boolean>>(4)
  const ch3 = gs.ch3
  const [expanded, setExpanded] = useState(false)
  const [copied, setCopied] = useState(false)
  const [busy, setBusy] = useState(false)

  // QA 直跳結算：缺少的紀錄以參考局補上
  const mainHands = useMemo(() => (ch3.mainHands.length ? ch3.mainHands : referenceMain(mainDeck()).hands), [ch3.mainHands])
  const blueRounds = useMemo(() => (ch3.blueRounds.length ? ch3.blueRounds : referenceBlue(blueDeck()).rounds), [ch3.blueRounds])
  const bank = mainHands[mainHands.length - 1]?.bank ?? ch3.bank
  const reached = ch3.mainHands.length ? ch3.reached : bank >= 20000
  const lastBlue = blueRounds[blueRounds.length - 1]
  const susp = ch3.blueRounds.length ? ch3.susp : lastBlue.susp
  const blueNet = ch3.blueRounds.length ? ch3.blueNet : lastBlue.cum
  const result = useMemo(
    () => gradeCh3({ mainHands, reached, h8: ch3.h8, tap: ch3.tap, h20: ch3.h20, blueRounds, susp, flagged: ch3.flagged, flagTail: ch3.flagTail }),
    [mainHands, reached, ch3.h8, ch3.tap, ch3.h20, blueRounds, susp, ch3.flagged, ch3.flagTail],
  )
  const lineId = LINE_FOR[result.overall]
  const oscarLine = lines[lineId]?.zh ?? ''
  useSequence(async (s) => {
    audio.setRain('indoor')
    await s.wait(700)
    await s.say(lineId)
  }, [])

  useEffect(() => {
    saveCh3Flags({ reached20k: reached, flaggedLuck: ch3.flagged, vdbSuspicion: suspFlag(susp), rapport: 2, blueNet })
  }, [reached, ch3.flagged, susp, blueNet])

  const T = sp3()
  const ref = T.main_ref
  const lineDesc = [
    `選桌 ${ch3.table ?? '－'}`,
    `H8 ${ch3.h8 ?? '－'}`,
    `敲杯 ${ch3.tap ?? '－'}`,
    `H20 ${ch3.h20 === 'SKIP' ? '沒跟' : (ch3.h20 ?? '－')}`,
    `主賭廳 ${fmtMoney(bank)}`,
    `藍廳淨額 ${blueNet >= 0 ? '+' : ''}${fmtMoney(blueNet)}`,
    `夫人 ${SUSP_FACE[suspFlag(susp)]}`,
    `標記 ${ch3.flagged ? '有' : '無'}`,
  ].join(' ・ ')
  const script = useMemo(
    () => buildSp3Script(lab.log, { mode: lab.mode, when: new Date().toLocaleString('zh-TW', { hour12: false }), overall: result.overall, line: lineDesc }),
    [lab.log, lab.mode, result.overall, lineDesc],
  )
  ;(window as unknown as { __sessionR?: string }).__sessionR = script

  const copyScript = async () => {
    try {
      await navigator.clipboard.writeText(script)
    } catch {
      const ta = document.createElement('textarea')
      ta.value = script
      document.body.appendChild(ta)
      ta.select()
      document.execCommand('copy')
      ta.remove()
    }
    setCopied(true)
    window.setTimeout(() => setCopied(false), 2000)
  }
  const downloadScript = () => {
    const url = URL.createObjectURL(new Blob([script], { type: 'text/plain;charset=utf-8' }))
    const a = document.createElement('a')
    a.href = url
    a.download = 'sp3_session.R'
    document.body.appendChild(a)
    a.click()
    a.remove()
    window.setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  const R5 = T.r_tasks.r5
  const k = R5.outlier_idx - 1
  const lr = lastBlue.cumLr
  const flagWhy = ch3.flagged
    ? result.flagCounts
      ? `第 ${ch3.flagRound} 回合標記：當時公平發牌的尾機率已低於 5%，判斷加一級`
      : `第 ${ch3.flagRound} 回合標記：當時證據還不夠，不加級`
    : '沒有標記勝率異常'
  const cols: [string, Grade, string, string][] = [
    [
      '行動結果',
      result.action,
      `${reached ? '破兩萬，受邀進藍廳' : '沒到兩萬，船東主動請進藍廳'} ・ 夫人「${SUSP_FACE[suspFlag(susp)]}」`,
      `主賭廳 ${fmtMoney(bank)}；藍廳懷疑表停在第 ${suspFlag(susp) + 1} 段（看穿才算失手）`,
    ],
    [
      '判斷品質',
      result.judgment,
      `可操作手跟最佳注 ${result.follow.ok}/${result.follow.total} ・ 藍廳弱邊 ${result.weakCalls} 次`,
      `H8 ${result.keys.h8 ? '沒讓「緊張」推著押' : '讓「緊張」推著押了'}；H20 ${result.keys.h20 ? '押了八上面的漲' : '沒押八上面的漲'}；勝率低於兩成的喊注 ${result.absurd} 次。${flagWhy}`,
    ],
    ['分析品質', result.analysis, `敲杯 ${ch3.tap === 2 ? '聽對了' : ch3.tap ? `聽成 ${ch3.tap}` : '－'} ・ ${ch3.flagged ? '標記了勝率異常' : '沒標記'}`, `R 送出未通過 ${Math.max(ch3.rFails, lab.fails)} 次（只記錄，不扣分）`],
  ]

  return (
    <div className="flex h-screen items-start justify-center overflow-y-auto bg-[#17222C] p-4" data-testid="ch3-summary">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="my-auto w-[min(900px,96vw)] bg-[#17222C] px-7 py-5 shadow-2xl"
        style={{ backgroundImage: 'repeating-linear-gradient(0deg, rgba(214,206,190,0.018) 0 1px, transparent 1px 4px)', boxShadow: '0 0 0 1px #2F404B, 0 30px 70px rgba(0,0,0,0.6)' }}
        aria-label="CH3 行動報告卡"
      >
        <div className="flex items-center gap-3 pb-2" style={{ boxShadow: '0 1px 0 #2F404B' }}>
          <span className="font-serif-tc text-[14px] font-bold tracking-[0.35em] text-[#D6CEBE]">行動報告・第三章</span>
          <span className="text-[12px] tracking-[0.25em] text-[#8FA1AB]">潮線 ・ 期望值、風險與異常偵測</span>
          <span className="ml-auto px-1.5 text-[10.5px] tracking-[0.3em] text-[#D0837B]" style={{ boxShadow: 'inset 0 0 0 1px #6B2F2C' }}>
            機密
          </span>
        </div>

        <div className="mt-4 flex items-start gap-4">
          <div className="min-w-0 flex-1">
            <div className="font-serif-tc text-[25px] leading-snug text-[#E4DFD4]" data-testid="ch3-summary-line">
              「{oscarLine}」
            </div>
            <div className="mt-1 text-right text-[13px] text-[#8FA1AB]">奧斯卡，子午線號甲板</div>
          </div>
          <div className="flex shrink-0 flex-col items-center gap-1 pt-1">
            <Stamp g={result.overall} size="lg" delay={0.4} />
            <span className="text-[10.5px] tracking-[0.3em] text-[#8FA1AB]">綜合</span>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-3 gap-2.5 text-[12.5px]" data-testid="ch3-key-numbers">
          <div className="bg-[#111A22] px-3 py-2">
            <div className="text-[11px] tracking-[0.15em] text-[#8FA1AB]">主賭廳最終籌碼</div>
            <div className="mt-0.5 font-mono text-[20px] text-[#E4DFD4]">{fmtMoney(bank)}</div>
            <div className="text-[11px] text-[#8FA1AB]">
              同一副牌照最佳注重演：{fmtMoney(ref.final)}
              {ref.reached_hand ? `（第 ${ref.reached_hand} 手破兩萬）` : ''}
            </div>
          </div>
          <div className="bg-[#111A22] px-3 py-2">
            <div className="text-[11px] tracking-[0.15em] text-[#8FA1AB]">藍廳：公平發牌贏這麼多次的機率</div>
            <div className="mt-0.5 font-mono text-[20px] text-[#E7A39B]">{(lastBlue.tail * 100).toFixed(2)}%</div>
            <div className="text-[11px] text-[#8FA1AB]">
              預期 {lastBlue.expWins.toFixed(2)} 勝，實際 {lastBlue.wins} 勝
            </div>
          </div>
          <div className="bg-[#111A22] px-3 py-2">
            <div className="text-[11px] tracking-[0.15em] text-[#8FA1AB]">努兒偷看頂兩張：證據倍數</div>
            <div className="mt-0.5 font-mono text-[20px] text-[#E4DFD4]">{lr.toFixed(2)} 倍</div>
            <div className="text-[11px] text-[#8FA1AB]">
              12 場總帳：藍廳殘差 {R5.residuals[k] >= 0 ? '+' : ''}
              {R5.residuals[k].toFixed(2)}・標準化 {R5.rstandard[k].toFixed(2)}
            </div>
          </div>
        </div>
        <div className="mt-2.5 font-serif-tc text-[13px] leading-relaxed text-[#C9C2B3]">
          主賭廳的牌照樣公平，藍廳的牌太聽話。這張邀請卡不是贏來的，是有人<span className="text-[#E7A39B]">放</span>進來的。
        </div>

        <button className="btn mt-4" onClick={() => setExpanded((v) => !v)} data-testid="ch3-expand">
          {expanded ? '收合評價' : '展開完整評價'}
        </button>
        <AnimatePresence>
          {expanded && (
            <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
              <div className="mt-3 grid grid-cols-3 gap-2" data-testid="ch3-eval">
                {cols.map(([t, g, what, why]) => (
                  <div key={t} className="bg-[#111A22] p-3">
                    <div className="text-[12px] text-[#8FA1AB]">{t}</div>
                    <div className="my-1.5 flex min-h-[40px] items-center">
                      <Stamp g={g} />
                    </div>
                    <div className="font-serif-tc text-[12px] leading-snug text-[#D6CEBE]">{what}</div>
                    <div className="mt-0.5 text-[11px] leading-snug text-[#8FA1AB]">{why}</div>
                  </div>
                ))}
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        <div className="mt-4 bg-[#111A22] px-3 py-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-[12px] text-[#729684]"># 本局 R 腳本：{lab.log.length} 段，內嵌 rem_h3／rem_h11／blue8／blue12／main21／pb_blue／table_audit，可直接用 Rscript 或 RStudio 執行</span>
            <span className="ml-auto flex gap-1.5">
              <button className="btn" onClick={copyScript} data-testid="ch3-copy-r">
                <Icon name={copied ? 'check' : 'copy'} /> {copied ? '已複製' : '複製本局 R 腳本'}
              </button>
              <button className="btn" onClick={downloadScript} data-testid="ch3-download-r">
                <Icon name="download" /> 下載 sp3_session.R
              </button>
            </span>
          </div>
        </div>

        <div className="mt-4 flex items-center justify-end gap-2">
          <span className="mr-auto font-serif-tc text-[12.5px] tracking-[0.15em] text-[#8FA1AB]">星期日晚上九點，船長晚宴。</span>
          <button
            className="choice !w-auto px-5"
            onClick={() => {
              reset()
              go('START')
            }}
            data-testid="ch3-to-archive"
          >
            回到首頁
          </button>
          <button
            className="choice !w-auto px-5"
            style={{ boxShadow: 'inset 0 0 0 1px rgba(200,154,91,.55)' }}
            disabled={busy}
            onClick={async () => {
              setBusy(true)
              if (!(await startCh3({ sp2Tie: ch3.tie, partnerCard: ch3.partner }))) setBusy(false)
            }}
            data-testid="ch3-replay"
          >
            重玩本章
          </button>
          {ch4Entry.ready && (
            <button
              className="choice choice-accent !w-auto px-5"
              disabled={busy}
              onClick={async () => {
                setBusy(true)
                const f = { reached20k: reached, vdbSuspicion: suspFlag(susp), rapport: 2, blueNet }
                saveCh3Flags({ ...f, flaggedLuck: ch3.flagged })
                if (!(await ch4Entry.start(f, ch3.tie))) setBusy(false)
              }}
              data-testid="ch3-next-ch4"
            >
              繼續下一章：肆・兩位阿爾托博士 ▸
            </button>
          )}
        </div>
      </motion.div>
    </div>
  )
}
