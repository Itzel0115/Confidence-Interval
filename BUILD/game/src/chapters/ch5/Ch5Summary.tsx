/* CH5 章末：黑幕標題卡「捷徑」→ 任務摘要卡（奧斯卡評價句大字＋運氣欄＋可展開四欄＋匯出 sp5_session.R＋繼續下一章＋返回檔案室）；
   掛載即寫入 ci_ch5_flags。 */
import { AnimatePresence, motion } from 'framer-motion'
import { useEffect, useMemo, useState } from 'react'
import { audio } from '../../audio/AudioManager'
import { Icon } from '../../components/TopBar'
import { useEngine } from '../../engine'
import { useRLab } from '../../rlab/RLab'
import { buildSp5Script, sp5 } from './data'
import { saveCh5Flags } from './flags'
import type { Ch5Flags, Ch5FlagsIn } from './flags'
import { gradeCh5 } from './grade'
import type { Ch5Run, Grade } from './grade'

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

export function buildCh5Flags(run: Ch5Run, inputs: Ch5FlagsIn): Ch5Flags {
  const t = sp5()
  const c = t.mimic.coef
  const front = run.b14 === 'C'
  return {
    circularEarly: run.circularEarly,
    note: run.note,
    rapport: inputs.rapport + (front ? 1 : 0),
    hasFrontDoorCode: front,
    carOutcome: run.carOutcome,
    kestrelMimic: {
      intercept: c.intercept,
      gv7_1: c.gv7_1,
      gv7_2: c.gv7_2,
      gv7_3p: c.gv7_3p,
      trips_12m: c.trips_12m,
      oneway_ratio: c.oneway_ratio,
      pay_corp: c.pay_corp,
      lead_days: c.lead_days,
      refund_rate: c.refund_rate,
      loyalty: c.loyalty,
      mae: t.mimic.mae,
    },
    kroll3Score: t.kroll.mimic[3],
  }
}

const CAR_ZH: Record<Ch5Run['carOutcome'], string> = { STAY: '照常', DARK: '關燈', WATER: '運河' }

export function Ch5Summary({ run, inputs, onExitArchive, onContinueCh6 }: { run: Ch5Run; inputs: Ch5FlagsIn; onExitArchive: () => void; onContinueCh6?: (f: Ch5Flags) => void }) {
  const { script: lines } = useEngine()
  const lab = useRLab()
  const t = sp5()
  const g = useMemo(() => gradeCh5(run), [run])
  const flags = useMemo(() => buildCh5Flags(run, inputs), [run, inputs])
  const [title, setTitle] = useState(true)
  const [expanded, setExpanded] = useState(false)
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    saveCh5Flags(flags)
  }, [flags])
  useEffect(() => {
    audio.setRain('off')
    const id = window.setTimeout(() => setTitle(false), 3800)
    return () => window.clearTimeout(id)
  }, [])

  const oscarLine = lines[`CH5_069_${g.oscar}`]?.zh ?? ''
  const lineDesc = [`樓下的車 ${CAR_ZH[run.carOutcome]}`, `情報 ${run.intel.length} 條`, `便條「${run.note}」`, `電話 ${run.b14}`, run.circularEarly ? '循環標籤 B02 即查出' : '循環標籤 B09 查出'].join(' ・ ')
  const script = useMemo(
    () => buildSp5Script(lab.log, { mode: lab.mode, when: new Date().toLocaleString('zh-TW', { hour12: false }), overall: g.oscar, line: lineDesc }),
    [lab.log, lab.mode, g.oscar, lineDesc],
  )
  ;(window as unknown as { __sessionR5?: string }).__sessionR5 = script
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
    const el = document.createElement('a')
    el.href = url
    el.download = 'sp5_session.R'
    document.body.appendChild(el)
    el.click()
    el.remove()
    window.setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  if (title)
    return (
      <div className="flex h-screen w-screen cursor-pointer items-center justify-center bg-[#05080B]" onClick={() => setTitle(false)} data-testid="ch5-title-card">
        <motion.div className="text-center" initial={{ opacity: 0 }} animate={{ opacity: [0, 1, 1, 0.9] }} transition={{ duration: 3.4, times: [0, 0.3, 0.8, 1] }}>
          <div className="font-serif-tc text-[54px] font-bold tracking-[0.5em] text-[#E4DFD4]">捷徑</div>
          <div className="mx-auto mt-5 h-px w-10 bg-[#C89A5B]/60" />
          <div className="mt-4 text-[12px] tracking-[0.5em] text-[#6F7C84]">SHORTCUT</div>
        </motion.div>
      </div>
    )

  const cols: [string, Grade, string[]][] = [
    ['行動結果', g.action, g.actionNotes],
    ['判斷品質', g.judgment, g.judgmentNotes],
    ['分析品質', g.analysis, g.analysisNotes],
    ['搭檔', g.partner, [g.partnerNote, `抽屜便條：「${run.note}」`]],
  ]

  return (
    <div className="flex h-screen items-start justify-center overflow-y-auto bg-[#17222C] p-4" data-testid="ch5-summary">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="my-auto w-[min(940px,96vw)] bg-[#17222C] px-7 py-5 shadow-2xl"
        style={{ backgroundImage: 'repeating-linear-gradient(0deg, rgba(214,206,190,0.018) 0 1px, transparent 1px 4px)', boxShadow: '0 0 0 1px #2F404B, 0 30px 70px rgba(0,0,0,0.6)' }}
        aria-label="CH5 任務摘要卡"
      >
        <div className="flex items-center gap-3 pb-2" style={{ boxShadow: '0 1px 0 #2F404B' }}>
          <span className="font-serif-tc text-[14px] font-bold tracking-[0.35em] text-[#D6CEBE]">任務摘要・第五章</span>
          <span className="text-[12px] tracking-[0.25em] text-[#8FA1AB]">捷徑 ・ 資料洩漏、基率與貝氏審查</span>
          <span className="ml-auto px-1.5 text-[10.5px] tracking-[0.3em] text-[#D0837B]" style={{ boxShadow: 'inset 0 0 0 1px #6B2F2C' }}>
            機密
          </span>
        </div>
        <div className="mt-4 flex items-start gap-4">
          <div className="min-w-0 flex-1">
            <div className="font-serif-tc text-[26px] leading-snug text-[#E4DFD4]" data-testid="ch5-summary-line">
              「{oscarLine}」
            </div>
            <div className="mt-1 text-right text-[13px] text-[#8FA1AB]">奧斯卡，04:25 白鴿洗衣店二樓</div>
          </div>
          <div className="flex shrink-0 flex-col items-center gap-1 pt-1">
            <Stamp g={g.oscar} size="lg" delay={0.4} />
            <span className="text-[10.5px] tracking-[0.3em] text-[#8FA1AB]">綜合</span>
          </div>
        </div>
        {g.luck.length > 0 && (
          <div className="mt-3 bg-[#111A22] px-3 py-2 font-serif-tc text-[13px] text-[#E9D9B4]" data-testid="ch5-luck">
            <span className="mr-2 text-[11.5px] tracking-[0.2em] text-[#8FA1AB]">運氣欄</span>
            {g.luck.join(' ')}
          </div>
        )}

        <div className="mt-4 grid grid-cols-3 gap-2.5 text-[12.5px]" data-testid="ch5-key-numbers">
          <div className="bg-[#111A22] px-3 py-2">
            <div className="text-[11px] tracking-[0.15em] text-[#8FA1AB]">紅隼的捷徑</div>
            <div className="mt-0.5 font-mono text-[20px] text-[#E4DFD4]">
              {t.kestrel.auc.toFixed(3)} 到 {t.kestrel.auc_ablation.toFixed(3)}
            </div>
            <div className="text-[11px] text-[#8FA1AB]">關掉 GV-7 一欄；標準答案本身也是用 GV-7 篩的</div>
          </div>
          <div className="bg-[#111A22] px-3 py-2">
            <div className="text-[11px] tracking-[0.15em] text-[#8FA1AB]">港區真實基率</div>
            <div className="mt-0.5 font-mono text-[20px] text-[#E4DFD4]">
              {t.region.flag_ours} / {t.region.flagged} = {t.region.ppv.toFixed(3)}
            </div>
            <div className="text-[11px] text-[#8FA1AB]">另外 {t.region.flag_civil} 個無辜公務員被點名</div>
          </div>
          <div className="bg-[#111A22] px-3 py-2">
            <div className="text-[11px] tracking-[0.15em] text-[#8FA1AB]">克羅爾補登三筆</div>
            <div className="mt-0.5 font-mono text-[20px] text-[#E4DFD4]">{t.kroll.mimic[3].toFixed(3)}</div>
            <div className="text-[11px] text-[#8FA1AB]">門檻 0.80；仿製誤差 {t.mimic.mae.toFixed(4)}</div>
          </div>
        </div>
        <div className="mt-2.5 font-serif-tc text-[13px] leading-relaxed text-[#C9C2B3]">
          示範名單第一筆 {t.oscar.demo_ref}：第 {t.oscar.row} 列，分數 {t.oscar.score.toFixed(3)}。藍廳十二手贏九手，公平發牌下的機率千分之 {(t.blue.tail * 1000).toFixed(1)}；芬克的天平停在 {(run.ev4 ? t.fink.post_four : t.fink.post_all).toFixed(4)}。
        </div>

        <button className="btn mt-4" onClick={() => setExpanded((v) => !v)} data-testid="ch5-expand">
          {expanded ? '收合評價' : '展開完整評價'}
        </button>
        <AnimatePresence>
          {expanded && (
            <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden" data-testid="ch5-eval">
              <div className="mt-3 grid grid-cols-4 gap-2">
                {cols.map(([name, grade, notes]) => (
                  <div key={name} className="bg-[#111A22] p-3" data-col={name}>
                    <div className="text-[12px] text-[#8FA1AB]">{name}</div>
                    <div className="my-1.5 flex min-h-[40px] items-center">
                      <Stamp g={grade} />
                    </div>
                    <div className="space-y-1 font-serif-tc text-[12px] leading-snug text-[#D6CEBE]">
                      {notes.map((n) => (
                        <div key={n}>{n}</div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        <div className="mt-4 bg-[#111A22] px-3 py-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-[12px] text-[#729684]"># 本局 R 腳本：{lab.log.length} 段，各段自帶本局資料，可直接用 Rscript 或 RStudio 執行</span>
            <span className="ml-auto flex gap-1.5">
              <button className="btn" onClick={copyScript} data-testid="ch5-copy-r">
                <Icon name={copied ? 'check' : 'copy'} /> {copied ? '已複製' : '複製本局 R 腳本'}
              </button>
              <button className="btn" onClick={downloadScript} data-testid="ch5-download-r">
                <Icon name="download" /> 匯出 sp5_session.R
              </button>
            </span>
          </div>
        </div>

        <div className="mt-4 flex items-center justify-end gap-2">
          <span className="mr-auto font-serif-tc text-[12.5px] tracking-[0.15em] text-[#8FA1AB]">
            {onContinueCh6 ? '04:40，衣架上兩件白襯衫。距離船長晚宴不到 17 小時' : '04:40，衣架上兩件白襯衫。卷宗第陸號整理中'}
          </span>
          <button className="choice !w-auto px-5" onClick={onExitArchive} data-testid="ch5-to-archive">
            返回檔案室
          </button>
          <button
            className="choice !w-auto px-5"
            style={{ boxShadow: 'inset 0 0 0 1px rgba(200,154,91,.55)' }}
            disabled={!onContinueCh6}
            title={onContinueCh6 ? undefined : '第六章接線後開放'}
            onClick={() => onContinueCh6?.(flags)}
            data-testid="ch5-continue-ch6"
          >
            繼續下一章：陸・子午線 ▸
          </button>
        </div>
      </motion.div>
    </div>
  )
}
