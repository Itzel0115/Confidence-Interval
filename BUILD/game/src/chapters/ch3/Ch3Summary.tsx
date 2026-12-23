// CH3 行動報告卡：實體檔案紙＋大字奧斯卡下船前那句話（CH3_087，不依成績另編評語）；三格關鍵數字；三欄評價（行動結果／判斷品質／分析品質，V2 SP3 §4）；
// 匯出 sp3_session.R；寫入 ci_ch3_flags 供後續章節承接。
import { AnimatePresence, motion } from 'framer-motion'
import { useEffect, useMemo, useState } from 'react'
import { audio } from '../../audio/AudioManager'
import { Icon } from '../../components/TopBar'
import { useEngine, useSequence } from '../../engine'
import { useRLab } from '../../rlab/RLab'
import { ROCHE_NOTE, SUSP_FACE, fmtMoney, gradeCh3, referenceBlue, referenceMain, suspFlag } from './core'
import type { Grade } from './core'
import { part3SessionR } from './tool'
import { blueDeck, buildSp3Script, mainDeck, sp3 } from './data'
import { logOfBlue } from './replay'
import { clearCh3Checkpoint, saveCh3Flags, useStartCh3 } from './start'
import { useChapterEntry } from '../entries'
import { subtitleText } from '../../logic/subtitle'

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
  const kept = ch3.kept
  const blueWins = blueRounds.filter((r) => r.win).length
  const tapNote = ch3.tap === null ? '敲杯：－' : ch3.tap === 2 ? '敲杯聽對了' : ch3.ledgerClean ? `敲杯聽成 ${ch3.tap}，後來自己更正` : `敲杯聽成 ${ch3.tap}，牌格沒改回來`
  const result = useMemo(
    () => gradeCh3({ mainHands, reached, h8: ch3.h8, tap: ch3.tap, h20: ch3.h20, blueRounds, susp, ledgerClean: ch3.ledgerClean, toolHit: ch3.toolHits[1] ? ch3.toolHits[0] / ch3.toolHits[1] : null }),
    [mainHands, reached, ch3.h8, ch3.tap, ch3.h20, blueRounds, susp, ch3.ledgerClean, ch3.toolHits],
  )
  // 結算不再配一句「依成績編的評語」：那種句子會替玩家編出她沒下過的注。最後一句話就是奧斯卡下船前說的那句，這裡只印字、不重播。
  // 跟字幕同一條規則：最後一個句號不顯示（劇本檔不改）
  const oscarLine = subtitleText(lines['CH3_087']?.zh ?? '')
  useSequence(async (s) => {
    audio.setRain('indoor')
    await s.wait(420)
    audio.stampThud()
  }, [])
  // 她圈起來的那幾手（只列這幾手；沒圈就不列）
  const keptRounds = blueRounds.filter((r) => kept.includes(r.round))

  useEffect(() => {
    saveCh3Flags({ reached20k: reached, flaggedLuck: kept.length > 0, keptHands: kept, vdbSuspicion: suspFlag(susp), rapport: 2, blueNet, askedNoor: !!ch3.askNoor })
    // 章節結束：中途存檔用不到了（逐手紀錄 ci_ch3_replay 留著給第五章）
    clearCh3Checkpoint()
    // 只在進結算時存一次：按「繼續下一章」會先清掉 gs.ch3，跟著變動重存會把圈起來的手蓋成空的
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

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
    `留著 ${kept.length ? `第 ${kept.join('、')} 手` : '無'}`,
  ].join(' ・ ')
  const script = useMemo(
    () => buildSp3Script(lab.log, { mode: lab.mode, when: new Date().toLocaleString('zh-TW', { hour12: false }), overall: result.overall, line: lineDesc }, blueRounds.map((r) => logOfBlue(r, kept.includes(r.round))), ch3.rocheNote ? ROCHE_NOTE : undefined, part3SessionR(ch3.toolCode ?? '', ch3.mainHands.filter((h) => h.hand >= 11))),
    [lab.log, lab.mode, result.overall, lineDesc, blueRounds, kept, ch3.rocheNote, ch3.toolCode, ch3.mainHands],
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
      `可操作手跟最佳注 ${result.follow.ok}/${result.follow.total} ・ 藍廳照說明卡喊 ${result.weakCalls} 次`,
      `第 8 手${result.keys.h8 ? '沒讓「緊張」推著押' : '讓「緊張」推著押了'}；第 20 手${result.keys.h20 ? '押了八上面的漲' : ch3.h20 === 'C' ? '押了八上面的漲，但沒給理由' : '沒押八上面的漲'}；勝率低於兩成的喊注 ${result.absurd} 次。留不留手不計分`,
    ],
    ['分析品質', result.analysis, `${tapNote} ・ 程式${result.toolOk ? '跟得上牌' : ch3.toolHits[1] ? '有幾手跟牌格對不上' : '沒有可比的手'}`, `自己下令的手裡程式對得上 ${ch3.toolHits[0]}/${ch3.toolHits[1]}；R 送出未通過 ${Math.max(ch3.rFails, lab.fails)} 次（只記錄，不扣分）`],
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
          <span className="text-[12px] tracking-[0.25em] text-[#8FA1AB]">潮線 ・ 機率、期望值與下注</span>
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

        {keptRounds.length > 0 && (
          <div className="mt-3 flex flex-wrap items-baseline gap-x-4 gap-y-1 bg-[#111A22] px-3 py-2 text-[12px] text-[#C8D0D6]" data-testid="ch3-kept-hands">
            <span className="font-serif-tc text-[11px] tracking-[0.15em] text-[#8FA1AB]">妳圈起來的手</span>
            {keptRounds.map((r) => (
              <span key={r.round} className="whitespace-nowrap font-mono tabular">
                第 {r.round} 手 潮 {r.tide} 喊{r.call === 'UP' ? '漲' : '退'} 開 {r.card} {r.win ? '贏' : '輸'}
              </span>
            ))}
          </div>
        )}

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
            <div className="text-[11px] tracking-[0.15em] text-[#8FA1AB]">藍廳十二手</div>
            <div className="mt-0.5 font-mono text-[20px] text-[#E4DFD4]">
              贏 {blueWins} 手・{blueNet >= 0 ? '+' : ''}
              {fmtMoney(blueNet)}
            </div>
            <div className="text-[11px] text-[#8FA1AB]">{kept.length ? `圈起來 ${kept.length} 手，之後再問` : '一手都沒圈，十二手照樣存在檔案裡'}</div>
          </div>
          <div className="bg-[#111A22] px-3 py-2">
            <div className="text-[11px] tracking-[0.15em] text-[#8FA1AB]">我的程式</div>
            <div className="mt-0.5 font-mono text-[20px] text-[#E4DFD4]">{ch3.toolHits[1] ? `${ch3.toolHits[0]} / ${ch3.toolHits[1]} 手` : '－'}</div>
            <div className="text-[11px] text-[#8FA1AB]">自己下令的手裡，程式的數字跟牌盒對得上的手數・{tapNote}</div>
          </div>
        </div>
        <div className="mt-2.5 font-serif-tc text-[13px] leading-relaxed text-[#C9C2B3]">邀請卡是船東送來的，藍廳那十二手都存著，該問的還沒問。</div>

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
            <span className="font-mono text-[12px] text-[#729684]"># 本局 R 腳本：{lab.log.length} 段，內嵌妳自己的程式、每次重跑用的 tide／remain 與藍廳十二手紀錄，可直接用 Rscript 或 RStudio 執行</span>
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
                saveCh3Flags({ ...f, flaggedLuck: kept.length > 0, keptHands: kept, askedNoor: !!ch3.askNoor })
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
