// CH4 任務摘要卡（單張實體檔案紙）：大字奧斯卡一句話（CH4_SUM_A／B／C）＋三格關鍵數字；
// 展開：假博士（SP4A）與會浮的飯店（SP4B）各三欄、模型欄、運氣欄、搭檔說出口的代價；匯出 sp4_session.R；寫入 ci_ch4_flags。
import { AnimatePresence, motion } from 'framer-motion'
import { useEffect, useMemo, useState } from 'react'
import { audio } from '../../audio/AudioManager'
import { Icon } from '../../components/TopBar'
import { useEngine, useSequence } from '../../engine'
import { useRLab } from '../../rlab/RLab'
import { ROUTES, beliefP3, clock22, doorClosesAt, gradeSp4a, habitOf, harborRun, overallOf, routeRisk, sp4aRun, upGrade } from './core'
import type { Grade, HarborResult, Sp4aResult } from './core'
import { buildSp4Script, sp4 } from './data'
import { R6_CLIFF_ROWS } from './tasks'
import { saveCh4Flags, useStartCh4 } from './start'
import { useChapterEntry } from '../entries'
import { subtitleText } from '../../logic/subtitle'

const STAMP_INK: Record<Grade, string> = { A: '#88A49E', B: '#B59E78', C: '#BF7A76' }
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

export interface Sp4bGrades {
  action: Grade
  judgment: Grade
  analysis: Grade
  ok: number
  total: number
}
export function gradeSp4b(o: { kSpot: number; h: HarborResult; judg: Record<string, boolean>; rainAt: string | null; extra: number; diag: string | null; second: boolean }): Sp4bGrades {
  const remedies = o.kSpot + (o.h.clean ? 0 : 1) + Math.max(0, o.h.damage - 1)
  const action: Grade = remedies === 0 ? 'A' : remedies === 1 ? 'B' : 'C'
  const keys = ['P1', 'P2', 'diag', 'P3', 'P4', 'D1', 'D2', 'D3', 'D4', 'D5', 'D6']
  const ok = keys.filter((k) => o.judg[k] ?? true).length
  const judgment: Grade = ok >= 9 ? 'A' : ok >= 6 ? 'B' : 'C'
  const diagOk = o.diag === 'bulkhead'
  let analysis: Grade = o.rainAt === 'D2' && o.extra >= 1 && diagOk ? 'A' : (o.rainAt === 'D2' || o.rainAt === 'B10') && diagOk ? 'B' : 'C'
  if (o.second) analysis = upGrade(analysis)
  return { action, judgment, analysis, ok, total: keys.length }
}

export function Ch4Summary() {
  const { gs, reset, go, script: lines } = useEngine()
  const lab = useRLab()
  const startCh4 = useStartCh4()
  const ch5Entry = useChapterEntry<() => Promise<boolean>>(5)
  const ch4 = gs.ch4
  const T = sp4()
  const [expanded, setExpanded] = useState(false)
  const [copied, setCopied] = useState(false)
  const [busy, setBusy] = useState(false)

  // QA 直跳結算：缺少的紀錄以參考局補上
  const a: Sp4aResult = useMemo(() => ch4.sp4a ?? sp4aRun({}), [ch4.sp4a])
  const margin = a.margin
  const h: HarborResult = useMemo(() => ch4.harbor ?? harborRun(2.5, {}), [ch4.harbor])
  const ja = gradeSp4a(a, ch4.sp4aJ ?? { askedEarlyOk: true, trendWrap: true, b9Right: true, tableBeforeVdb: true })
  const jb = gradeSp4b({ kSpot: ch4.kSpot, h, judg: ch4.judg, rainAt: ch4.harbor ? ch4.rainAt : 'D2', extra: ch4.harbor ? ch4.dropExtra.length : 2, diag: ch4.harbor ? ch4.diag : 'bulkhead', second: ch4.rainSecondAdjust })
  const aOverall = overallOf([ja.action, ja.judgment, ja.analysis])
  const overall = overallOf([ja.action, ja.judgment, ja.analysis, jb.action, jb.judgment, jb.analysis])
  const lineId = `CH4_SUM_${jb.action}`
  // 跟字幕同一條規則：最後一個句號不顯示（劇本檔不改）
  const oscarLine = subtitleText(lines[lineId]?.zh ?? '')
  const sp4aLine = lines[`CH4_SP4A_${aOverall}`]?.zh ?? ''
  useSequence(async (s) => {
    audio.setRain('indoor')
    await s.wait(420)
    audio.stampThud()
    await s.wait(280)
    await s.say(lineId)
  }, [])

  const choices: Record<string, string> = {}
  if (ch4.p1) choices.P1 = ch4.p1 === 'side' ? 'public' : 'staff'
  if (ch4.p2) choices.P2 = ch4.p2
  if (ch4.p3) choices.P3 = ch4.p3
  if (ch4.p4) choices.P4 = ch4.p4
  for (const k of ['d1', 'd3', 'd4', 'd5', 'd6'] as const) if (ch4[k]) choices[k.toUpperCase()] = ch4[k] as string
  const habit = habitOf(choices)
  useEffect(() => {
    saveCh4Flags({
      capture: a.capture ?? 'PARTIAL',
      capturedRows: a.rows ?? 0,
      exitMargin: margin,
      carDamage: Math.min(3, h.damage) as 0 | 1 | 2 | 3,
      rapport: ch4.r3 ? 3 : ch4.rapportIn,
      rocheGuardsNoticed: ch4.shipCams.length >= 2,
      askedSevenFeatures: !!ch4.plan.ask_seven,
      rainSecondAdjust: ch4.rainSecondAdjust,
      habit,
      stairDecidedBy: ch4.p2By === 'oscar' ? 'OSCAR' : 'ADA',
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const lineDesc = [
    `擷取 ${a.capture ?? '－'} ${a.rows ?? 0} 列`,
    `撤離餘裕 ${margin}`,
    `P1 ${ch4.p1 ?? '－'}`,
    `P3 ${ch4.p3 ?? '－'}`,
    `P4 ${ch4.p4 ?? '－'}`,
    `D3 ${ch4.d3 ?? '－'}`,
    `D6 ${ch4.d6 ?? '－'}`,
    `上車 ${clock22(h.board)}`,
    `車損 ${h.damage}`,
  ].join(' ・ ')
  const script = useMemo(
    () => buildSp4Script(lab.log, { mode: lab.mode, when: new Date().toLocaleString('zh-TW', { hour12: false }), overall, line: lineDesc, rows: a.rows ?? 600 }),
    [lab.log, lab.mode, overall, lineDesc, a.rows],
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
    const el = document.createElement('a')
    el.href = url
    el.download = 'sp4_session.R'
    document.body.appendChild(el)
    el.click()
    el.remove()
    window.setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  const fc = T.train.forecasts
  const lundTrend = Math.round(fc.lund_trend.arr - 1260)
  const pModel = fc.lund_model.p_gang_2158
  const pTrend = fc.lund_trend.p_gang_2158
  const casinoRisk = useMemo(() => Math.round(routeRisk(beliefP3(margin, ch4.casinoCam, ch4.diag === 'other'), ROUTES.P3_casino).total * 1000), [margin, ch4.casinoCam, ch4.diag])
  const alleyRisk = useMemo(() => Math.round(routeRisk(beliefP3(margin, ch4.casinoCam, ch4.diag === 'other'), ROUTES.P3_alley).total * 1000), [margin, ch4.casinoCam, ch4.diag])
  const colsA: [string, Grade, string][] = [
    ['行動結果', ja.action, `擷取 ${a.capture === 'FULL' ? '全表 600 列' : `${a.rows ?? 0} 列`} ・ 撤離餘裕 ${margin}`],
    ['判斷品質', ja.judgment, `表格時機、夜車趨勢與收尾線、夫人的問題：${ja.hits}/3`],
    ['分析品質', ja.analysis, `拼句精準 ${a.precise}/${a.windows} ・ 說錯 ${a.wrong} 次`],
  ]
  const colsB: [string, Grade, string][] = [
    ['行動結果', jb.action, `${h.clean ? '乾淨上車' : '追兵貼得很近'} ・ 被看見 ${ch4.kSpot} 次 ・ 車損 ${h.damage}`],
    ['判斷品質', jb.judgment, `十一個岔路裡合理的 ${jb.ok}/${jb.total}`],
    ['分析品質', jb.analysis, `雨天模式 ${ch4.rainAt === 'D2' ? '在貨櫃場就切了' : ch4.rainAt === 'B10' ? '在鹽倉街口才切' : ch4.rainAt ? '過橋之後才切' : '沒切'} ・ 斷訊 ${ch4.diag === 'bulkhead' ? '判讀對了' : '判讀失準'}${ch4.rainSecondAdjust ? ' ・ 做了二次調整' : ''}`],
  ]

  return (
    <div className="flex h-screen items-start justify-center overflow-y-auto bg-[#070B0F] p-4" data-testid="ch4-summary">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="my-auto w-[min(980px,96vw)] bg-[#0C1218] px-7 py-5 shadow-2xl"
        style={{ backgroundImage: 'repeating-linear-gradient(0deg, rgba(181,158,120,0.018) 0 1px, transparent 1px 4px)', boxShadow: '0 0 0 1px rgba(181,158,120,0.28), 0 30px 70px rgba(0,0,0,0.75)' }}
        aria-label="CH4 任務摘要卡"
      >
        <div className="flex items-center gap-3 pb-2" style={{ boxShadow: '0 1px 0 #2F404B' }}>
          <span className="font-serif-tc text-[14px] font-bold tracking-[0.35em] text-[#D6CEBE]">任務摘要・第四章</span>
          <span className="text-[12px] tracking-[0.25em] text-[#8FA1AB]">兩位阿爾托博士 ・ 模型評估與動態決策</span>
          <span className="ml-auto px-1.5 text-[10.5px] tracking-[0.3em] text-[#D0837B]" style={{ boxShadow: 'inset 0 0 0 1px #6B2F2C' }}>
            機密
          </span>
        </div>
        <div className="mt-4 flex items-start gap-4">
          <div className="min-w-0 flex-1">
            <div className="font-serif-tc text-[25px] leading-snug text-[#E4DFD4]" data-testid="ch4-summary-line">
              「{oscarLine}」
            </div>
            <div className="mt-1 text-right text-[13px] text-[#8FA1AB]">奧斯卡，白鴿洗衣店</div>
          </div>
          <div className="flex shrink-0 flex-col items-center gap-1 pt-1">
            <Stamp g={overall} size="lg" delay={0.4} />
            <span className="text-[10.5px] tracking-[0.3em] text-[#8FA1AB]">綜合</span>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-3 gap-2.5 text-[12.5px]" data-testid="ch4-key-numbers">
          <div className="bg-[#111A22] px-3 py-2">
            <div className="text-[11px] tracking-[0.15em] text-[#8FA1AB]">紅隼驗證表擷取</div>
            <div className="mt-0.5 font-mono text-[20px] text-[#E4DFD4]">{a.capture === 'FULL' ? 'FULL 600 列' : `PARTIAL ${a.rows ?? 0} 列`}</div>
            <div className="text-[11px] text-[#8FA1AB]">表格停留 {a.H ?? 0} 秒，鏡像需要 90 秒</div>
          </div>
          <div className="bg-[#111A22] px-3 py-2">
            <div className="text-[11px] tracking-[0.15em] text-[#8FA1AB]">撤離餘裕與夜車模型</div>
            <div className="mt-0.5 font-mono text-[20px] text-[#E4DFD4]">
              餘裕 {margin}／2 ・ 離席 {(a.depart ?? a.wrap)?.slice(0, 5) ?? '－'}
            </div>
            <div className="text-[11px] text-[#8FA1AB]">
              倫德趨勢估 21:{String(lundTrend % 60).padStart(2, '0')} 到站 ・ 實際 21:47
            </div>
          </div>
          <div className="bg-[#111A22] px-3 py-2">
            <div className="text-[11px] tracking-[0.15em] text-[#8FA1AB]">末班纜車</div>
            <div className="mt-0.5 font-mono text-[20px] text-[#E4DFD4]">上車 {clock22(h.board)}</div>
            <div className="text-[11px] text-[#8FA1AB]">艾米爾的車 車損 {h.damage} 處 ・ 車門{h.on_time ? ` ${clock22(doorClosesAt(h))} 合上` : `等他到 ${clock22(doorClosesAt(h))} 才合上`}</div>
          </div>
        </div>
        <div className="mt-2.5 font-serif-tc text-[13px] leading-relaxed text-[#C9C2B3]">
          {(a.rows ?? 600) >= R6_CLIFF_ROWS ? (
            <>
              第 279 列 0.613，下一列 0.136。0.2 到 0.6 之間<span className="text-[#E7A39B]">沒有人</span>：一個真的在打分數的模型，不會長這樣。
            </>
          ) : (
            `抓到的 ${a.rows ?? 0} 列分數都在 0.6 以上，中間有沒有人，答案在沒抓到的那一半。`
          )}
        </div>

        <button className="btn mt-4" onClick={() => setExpanded((v) => !v)} data-testid="ch4-expand">
          {expanded ? '收合評價' : '展開完整評價'}
        </button>
        <AnimatePresence>
          {expanded && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              className="overflow-hidden"
              data-testid="ch4-eval"
              data-layout="two-col"
            >
              {/* 項目 10：左右雙欄機密結案報告（左欄：假博士 3 評等＋模型欄；右欄：會浮的飯店 3 評等＋運氣欄） */}
              <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-2">
                {/* 左欄：假博士 */}
                <div className="flex flex-col gap-2 border border-[#B59E78]/22 bg-[#101820] p-3">
                  <div className="flex items-baseline justify-between gap-2 border-b border-[#B59E78]/18 pb-1.5">
                    <span className="shrink-0 whitespace-nowrap font-serif-tc text-[13px] tracking-[0.26em] text-[#B59E78]">假博士</span>
                    {sp4aLine && <span className="min-w-0 truncate font-serif-tc text-[11.5px] italic text-[#7F8D96]">「{sp4aLine}」</span>}
                  </div>
                  <div className="flex flex-col gap-1.5">
                    {colsA.map(([t, g, what]) => (
                      <div key={t} className="flex items-center gap-3 border border-[#B59E78]/12 bg-[#0C1218] px-2.5 py-2">
                        <Stamp g={g} />
                        <div className="min-w-0 flex-1">
                          <div className="font-serif-tc text-[11px] tracking-[0.12em] text-[#7F8D96]">{t}</div>
                          <div className="mt-0.5 font-serif-tc text-[12px] leading-snug text-[#D4CEC2]">{what}</div>
                        </div>
                      </div>
                    ))}
                  </div>
                  <div className="mt-auto border-t border-[#B59E78]/18 pt-2" data-testid="ch4-model-col">
                    <div className="font-serif-tc text-[11px] tracking-[0.16em] text-[#B59E78]">模型欄</div>
                    <div className="mt-0.5 font-serif-tc text-[12.5px] text-[#DCD4C4]">{ch4.trend ? '妳在倫德站就換了模型。' : '這不是運氣，是模型。'}</div>
                    <div className="mt-0.5 font-mono text-[11px] text-[#7F8D96]">
                      真博士 21:58 前到登船口的機率：時刻表模型 {(pModel * 100).toFixed(1)}% ・ 趨勢調整 {(pTrend * 100).toFixed(1)}%
                    </div>
                  </div>
                </div>

                {/* 右欄：會浮的飯店 */}
                <div className="flex flex-col gap-2 border border-[#B59E78]/22 bg-[#101820] p-3">
                  <div className="flex items-baseline justify-between gap-2 border-b border-[#B59E78]/18 pb-1.5">
                    <span className="font-serif-tc text-[13px] tracking-[0.26em] text-[#B59E78]">會浮的飯店</span>
                    <span className="font-serif-tc text-[11px] text-[#7F8D96]">船內撤離與雨夜港區</span>
                  </div>
                  <div className="flex flex-col gap-1.5">
                    {colsB.map(([t, g, what]) => (
                      <div key={t} className="flex items-center gap-3 border border-[#B59E78]/12 bg-[#0C1218] px-2.5 py-2">
                        <Stamp g={g} />
                        <div className="min-w-0 flex-1">
                          <div className="font-serif-tc text-[11px] tracking-[0.12em] text-[#7F8D96]">{t}</div>
                          <div className="mt-0.5 font-serif-tc text-[12px] leading-snug text-[#D4CEC2]">{what}</div>
                        </div>
                      </div>
                    ))}
                  </div>
                  <div className="mt-auto border-t border-[#B59E78]/18 pt-2" data-testid="ch4-luck-col">
                    <div className="font-serif-tc text-[11px] tracking-[0.16em] text-[#B59E78]">運氣欄</div>
                    <div className="mt-0.5 font-serif-tc text-[12.5px] text-[#DCD4C4]">
                      {ch4.p3 === 'alley' ? `五層走巷子線：每一千次只有 ${alleyRisk} 次被看見。` : `五層走賭場線：每一千次有 ${casinoRisk} 次會被看見，今晚不是那一次。`}
                    </div>
                    <div className="mt-0.5 text-[11px] text-[#7F8D96]">{ch4.casinoCam ? '查過賭場攝影機，所以這個數字比較高，也比較真。' : '沒查賭場攝影機時，模型以為圍巾離得比較遠。'}</div>
                  </div>
                </div>
              </div>

              <div className="mt-2.5 border border-[#B59E78]/18 bg-[#101820] px-3 py-2 font-serif-tc text-[12px] leading-relaxed text-[#C9C2B3]" data-testid="ch4-partner-cost">
                <span className="mr-2 text-[11.5px] text-[#B59E78]">搭檔說出口的代價</span>
                五層那一次，奧斯卡的理由（四百個人裡沒人會看穿禮服）已經在數字裡；運河堤那一次，他說的煞車不在任何一張表上。讓他走上坡巷，不扣判斷分。
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        <div className="mt-4 bg-[#111A22] px-3 py-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-[12px] text-[#729684]"># 本局 R 腳本：{lab.log.length} 段，各段自帶本局資料，可直接用 Rscript 或 RStudio 執行</span>
            <span className="ml-auto flex gap-1.5">
              <button className="btn" onClick={copyScript} data-testid="ch4-copy-r">
                <Icon name={copied ? 'check' : 'copy'} /> {copied ? '已複製' : '複製本局 R 腳本'}
              </button>
              <button className="btn" onClick={downloadScript} data-testid="ch4-download-r">
                <Icon name="download" /> 下載 sp4_session.R
              </button>
            </span>
          </div>
        </div>

        <div className="mt-4 flex items-center justify-end gap-2">
          <span className="mr-auto font-serif-tc text-[12.5px] tracking-[0.15em] text-[#8FA1AB]" data-testid="ch4-summary-foot">
            {a.capture === 'FULL' ? '2304 室的咖啡機開始滴了。600 列驗證表都在。' : `2304 室的咖啡機開始滴了。驗證表只抓到前 ${a.rows ?? 0} 列。`}
          </span>
          <button
            className="choice !w-auto px-5"
            onClick={() => {
              reset()
              go('START')
            }}
            data-testid="ch4-to-archive"
          >
            回到首頁
          </button>
          <button
            className="choice !w-auto px-5"
            style={{ boxShadow: 'inset 0 0 0 1px rgba(200,154,91,.55)' }}
            disabled={busy}
            onClick={async () => {
              setBusy(true)
              if (!(await startCh4(undefined, ch4.tie))) setBusy(false)
            }}
            data-testid="ch4-replay"
          >
            重玩本章
          </button>
          {ch5Entry.ready && (
            <button
              className="choice choice-accent !w-auto px-5"
              disabled={busy}
              onClick={async () => {
                setBusy(true)
                if (!(await ch5Entry.start())) setBusy(false)
              }}
              data-testid="ch4-next-ch5"
            >
              繼續下一章：伍・捷徑 ▸
            </button>
          )}
        </div>
      </motion.div>
    </div>
  )
}
