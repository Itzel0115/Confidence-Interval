// 任務摘要卡（BUILD_SPEC v2.1 §3.5；v2.3 §10-7 機密卷宗化：「行動報告・第一章」頁眉＋ A/B/C 印章框）：自然語言標籤；本局 R 腳本可複製／下載為 sp1_session.R。
import { AnimatePresence, motion } from 'framer-motion'
import { useEffect, useMemo, useState } from 'react'
import { audio } from '../audio/AudioManager'
import { useEngine, useSequence } from '../engine'
import { CANDS, CAND_LABEL, clockLabel, grade, pct } from '../logic/sp1'
import { LEAVE_AT, TRAM_PLAN, arrivalFor, queryText } from '../logic/tram'
import { clearCh1Checkpoint } from './ch1save'
import type { Grade } from '../logic/sp1'
import type { Ev } from '../data/types'
import { Icon } from '../components/TopBar'
import { useEscape } from '../components/useDismiss'
import { useRLab } from '../rlab/RLab'
import { EV_NATURAL, buildSessionScript } from '../rlab/tasks'
import { saveCh1Flags, useStartCh2 } from '../chapters/ch2/start'

/** 'E1+E3+E4' → 「口袋＋看鞋＋丟籌碼」 */
const SHORT: Record<Ev, string> = { E1: '口袋', E2: '閘口監視器', E3: '看鞋', E4: '丟籌碼' }
const strategyName = (k: string) => (k === 'E1' ? '只看口袋（直覺）' : k.split('+').map((e) => SHORT[e as Ev]).join('＋'))
const BASELINES: [string, string][] = [
  ['E1', '只看口袋（直覺）'],
  ['E1+E2+E3', '口袋＋閘口＋看鞋（問同一件事）'],
  ['E1+E4', '口袋＋丟籌碼'],
  ['E1+E2+E4', '口袋＋閘口＋丟籌碼'],
  ['E1+E3+E4', '口袋＋看鞋＋丟籌碼（最佳）'],
]
const LINE_FOR: Record<Grade, string> = { A: 'CH1_099', B: 'CH1_100', C: 'CH1_101' }
const STAMP_INK: Record<string, string> = { A: '#9fc3a9', B: '#C89A5B', C: '#D0837B' }

/** 印章質感等第框：雙線外框、微旋轉、墨色不均。 */
function Stamp({ g, size = 'md', delay = 0 }: { g: string; size?: 'md' | 'lg'; delay?: number }) {
  const ink = STAMP_INK[g] ?? '#D6CEBE'
  const box = size === 'lg' ? 'h-[54px] w-[54px] text-[32px]' : 'h-[42px] w-[42px] text-[24px]'
  return (
    <motion.span
      className={`relative inline-flex shrink-0 items-center justify-center font-serif-tc font-bold ${box}`}
      style={{ color: ink, border: `2px solid ${ink}`, outline: `1px solid ${ink}`, outlineOffset: 2, opacity: 0.92, maskImage: 'radial-gradient(circle at 30% 35%, #000 55%, rgba(0,0,0,.72) 80%)', WebkitMaskImage: 'radial-gradient(circle at 30% 35%, #000 55%, rgba(0,0,0,.72) 80%)' }}
      initial={{ scale: 1.6, opacity: 0, rotate: -14 }}
      animate={{ scale: 1, opacity: 0.92, rotate: -6 }}
      transition={{ delay, type: 'spring', stiffness: 380, damping: 18 }}
      data-stamp={g}
    >
      {g}
    </motion.span>
  )
}

export function SummaryCard() {
  const { truth, gs, reset, go } = useEngine()
  const lab = useRLab()
  const [expanded, setExpanded] = useState(false)
  const [verify, setVerify] = useState(false)
  const [copied, setCopied] = useState(false)
  const startCh2 = useStartCh2()
  const [nextBusy, setNextBusy] = useState(false)
  const result = useMemo(
    () =>
      grade(truth, {
        acquired: gs.designatedAcq ?? ['E1'],
        designation: gs.timedOut ? null : gs.designation,
        remedyBy: gs.remedyBy,
        seg1Class: gs.seg1Class ?? 'R',
        routeChoice: gs.routeChoice ?? 'oscar',
      }),
    [truth, gs],
  )
  useSequence(async (s) => {
    audio.setRain('indoor')
    await s.wait(420)
    audio.stampThud()
    await s.wait(280)
    await s.say(LINE_FOR[result.overall])
  }, [])
  // CH2 繼承旗標：之後從檔案室直接進第二章也讀得回來（外套、灰風衣小費彩蛋）
  useEffect(() => {
    saveCh1Flags({ wrongFirst: gs.wrongFirst, tookCoat: gs.tookCoat, greyPocket: gs.excluded.includes('C') })
  }, [gs.wrongFirst, gs.tookCoat, gs.excluded])
  // 走到結算就不再需要月台的中途存檔
  useEffect(() => clearCh1Checkpoint(), [])
  const arrival = gs.leavePlan ? arrivalFor(gs.leavePlan) : null

  const script = useMemo(
    () => buildSessionScript(truth, lab.log, { mode: lab.mode, when: new Date().toLocaleString('zh-TW', { hour12: false }), overall: result.overall }),
    [truth, lab.log, lab.mode, result.overall],
  )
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
    a.download = 'sp1_session.R'
    document.body.appendChild(a)
    a.click()
    a.remove()
    window.setTimeout(() => URL.revokeObjectURL(url), 1000)
  }
  ;(window as unknown as { __sessionR?: string }).__sessionR = script

  const hit = truth.platform.prior_expected_hit_rate
  const rows = [...BASELINES]
  if (!rows.some(([k]) => k === result.strategyKey) && hit[result.strategyKey] !== undefined)
    rows.splice(1, 0, [result.strategyKey, `${strategyName(result.strategyKey)}（妳的組合）`])
  const mine = result.strategyKey
  const e23NoE4 = mine === 'E1+E2+E3'

  const why = {
    outcome:
      result.outcome === 'A'
        ? '第一次就指定正確，且走拱廊'
        : result.outcome === 'B'
          ? '觸發了一段補救（月台或出站）'
          : gs.timedOut || gs.remedyBy === 'oscar'
            ? '月台由奧斯卡自行動手'
            : '月台與出站兩段補救都觸發',
    judgment: {
      ok: '指定機率最高者且 ≥ 85%',
      // 只有兩條都查了才說時間花在相依的卡上；只查一條的是線索不夠
      top_weak: `選了最高者，但後驗 < 85%（${gs.designatedAcq?.includes('E2') && gs.designatedAcq?.includes('E3') ? '時間花在相依的卡上' : '線索還不夠'}）`,
      not_top: '指定的不是當下機率最高者（不論結果）',
      timeout: '截止前沒有指定',
    }[result.platformItem] + (result.exitOk ? '；出站選擇與機率條一致' : '；出站選擇與機率條／50% 門檻不一致或交給他'),
    analysis: `${gs.designatedAcq?.includes('E2') && gs.designatedAcq?.includes('E3') ? `同時請求了「${EV_NATURAL.E2}」與「${EV_NATURAL.E3}」（都在問是不是賭場員工）` : '沒有重複問同一件事'}；回報卡① 歸為${gs.seg1Class === 'S' ? '單次可疑（低估）' : '重複目擊'}`,
  }

  return (
    <div className="flex h-screen items-start justify-center overflow-y-auto bg-[#17222C] p-4">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="my-auto w-[min(860px,96vw)] border border-[#2F404B] bg-[#17222C] p-6 shadow-2xl"
        style={{ backgroundImage: 'repeating-linear-gradient(0deg, rgba(214,206,190,0.018) 0 1px, transparent 1px 4px)' }}
        aria-label="任務摘要卡"
      >
        <div className="flex items-center gap-3 border-b border-[#2F404B] pb-2" data-testid="debrief-header">
          <span className="font-serif-tc text-[14px] font-bold tracking-[0.35em] text-[#D6CEBE]">行動報告・第一章</span>
          <span className="text-[12px] tracking-[0.25em] text-[#8FA1AB]">任務摘要 ・ 月台上的三個人</span>
          <span className="ml-auto border border-[#6B2F2C] px-1.5 text-[10.5px] tracking-[0.3em] text-[#D0837B]">CONFIDENTIAL</span>
        </div>
        <div className="mt-4 flex items-start gap-4">
          <div className="min-w-0 flex-1">
            <div className="font-serif-tc text-[26px] leading-snug text-[#E4DFD4]" data-testid="summary-line">
              「{result.summaryLine}」
            </div>
            <div className="mt-1 text-right text-[13px] text-[#8FA1AB]">— 奧斯卡</div>
          </div>
          <div className="flex shrink-0 flex-col items-center gap-1 pt-1">
            <Stamp g={result.overall} size="lg" delay={0.4} />
            <span className="text-[10.5px] tracking-[0.3em] text-[#8FA1AB]">綜合</span>
          </div>
        </div>

        <div className="mt-6">
          <div className="mb-2 text-[13px] text-[#8FA1AB]">出發前估的命中率（已看到口袋之後）——亮色＝妳本局採用的線索組合</div>
          <div className="space-y-1.5">
            {rows.map(([k, label]) => {
              const v = hit[k]
              const on = k === mine
              return (
                <div key={k} className="flex items-center gap-2" data-hit-row={k}>
                  <div className={`w-60 text-[13px] ${on ? 'text-[#D6CEBE]' : ''}`}>{label}</div>
                  <div className="relative h-5 flex-1 rounded-sm bg-[#17222C]">
                    <motion.div
                      className="absolute inset-y-0 left-0 rounded-sm"
                      style={{ background: on ? '#D6CEBE' : '#283743' }}
                      initial={{ width: 0 }}
                      animate={{ width: `${v * 100}%` }}
                      transition={{ duration: 0.8 }}
                    />
                  </div>
                  <div className={`w-14 text-right font-mono text-[13px] ${on ? 'text-[#D6CEBE]' : ''}`}>{pct(v, 1)}</div>
                </div>
              )
            })}
          </div>
          {e23NoE4 && (
            <div className="mt-2 text-[13px] text-[#8FA1AB]">
              出發前估：妳買的兩張約八成（{pct(hit['E1+E2+E3'], 1)}）；換成丟籌碼約八成四（{pct(hit['E1+E4'], 1)}），還省三十秒。
            </div>
          )}
        </div>

        {gs.leavePlan && arrival && (
          <div className="mt-4 bg-[#111A22] px-3 py-2" data-testid="tram-recap">
            <div className="text-[13.5px] leading-relaxed text-[#E4DFD4]">
              妳叫他 <span className="font-mono">{clockLabel(LEAVE_AT[gs.leavePlan])}</span> 離開柱子。
              {gs.tramQuery ? `下令前妳查的是「${queryText(gs.tramQuery)}」（${pct(gs.tramQuery.share, 1)}）。` : ''}
              今晚七號車比表定慢 {TRAM_PLAN.tonightDelayS} 秒：
              {arrival.inPlace ? `他比車早 ${arrival.leadS} 秒站定。` : `車先到，他晚了 ${-arrival.leadS} 秒，車門只剩 ${arrival.doorLeftS} 秒。`}
            </div>
            <div className="mt-0.5 text-[12px] text-[#8FA1AB]">紀錄裡的比例說的是過去九十天；今晚這一班不在裡面，也沒有人記下那些晚上有沒有下雨。</div>
          </div>
        )}

        {result.luck && (
          <div className="mt-5 rounded-sm border border-[#2F404B] bg-[#17222C] p-3" data-testid="luck">
            <div className="text-[15px]">這一次，運氣{result.luck.kind === 'lucky' ? '站在' : '不站在'}妳這邊。</div>
            <div className="mt-2 flex h-4 overflow-hidden rounded-sm">
              <div className="bg-[#6E9481]" style={{ width: `${result.luck.per1000 / 10}%` }} />
              <div className="flex-1 bg-[#6B2F2C]" />
            </div>
            <div className="mt-1 text-[12px] text-[#8FA1AB]">
              以妳指定那一刻手上的把握，同樣的決定重來 1,000 次：約 {result.luck.per1000} 次對、{1000 - result.luck.per1000} 次錯——結果好壞，有時只是那一晚的運氣。
            </div>
          </div>
        )}

        <button className="btn mt-5" onClick={() => setExpanded((v) => !v)} data-testid="expand">
          {expanded ? '— 收合' : '+ 展開完整評價與統計明細'}
        </button>
        <AnimatePresence>
          {expanded && (
            <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
              <div className="mt-3 grid grid-cols-4 gap-2">
                {(
                  [
                    ['行動結果', result.outcome, why.outcome],
                    ['判斷品質', result.judgment, why.judgment],
                    ['分析品質', result.analysis, why.analysis],
                    ['出站路線與最終被跟機率', result.route === 'arcade' ? '拱廊' : '海關路', `最終 ${pct(result.finalFollow, 1)}${gs.routeChoice === 'oscar' ? '（交給奧斯卡）' : ''}`],
                  ] as [string, string, string][]
                ).map(([t, g, w]) => (
                  <div key={t} className="rounded-sm border border-[#2F404B] bg-[#111A22] p-3">
                    <div className="text-[12px] text-[#8FA1AB]">{t}</div>
                    <div className="my-1.5">
                      {['A', 'B', 'C'].includes(g) ? <Stamp g={g} /> : <span className="font-serif-tc text-[22px] text-[#E4DFD4]">{g}</span>}
                    </div>
                    <div className="text-[11px] leading-snug text-[#8FA1AB]">{w}</div>
                  </div>
                ))}
              </div>
              <div className="mt-3 text-[12px] text-[#8FA1AB]">
                指定當下（{strategyName(result.strategyKey)}）：{CANDS.map((c) => `${CAND_LABEL[c]} ${pct(result.postAtDesignation[c], 1)}`).join(' ・ ')}
                {gs.timedOut && ' ・ 逾時，由奧斯卡自行選灰風衣'}
              </div>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <span className="file-tag gap-1 !border-[#6E9481] !py-1 !text-[#9fc3a9]" data-testid="verified-badge">
                  <Icon name="check" /> Python／R 雙重驗證通過（相依模型）
                </span>
                <button className="btn" onClick={() => setVerify(true)}>
                  統計驗證檢視
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
        <div className="mt-5 border border-[#2F404B] bg-[#111A22] p-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-[12px] text-[#729684]"># 本局 R 腳本：{lab.log.length} 段，內嵌資料，可直接用 Rscript／RStudio 執行</span>
            <span className="ml-auto flex gap-1.5">
              <button className="btn" onClick={copyScript} data-testid="copy-r">
                <Icon name={copied ? 'check' : 'copy'} /> {copied ? '已複製' : '複製本局 R 腳本'}
              </button>
              <button className="btn" onClick={downloadScript} data-testid="download-r">
                <Icon name="download" /> 下載 sp1_session.R
              </button>
            </span>
          </div>
        </div>
        <div className="mt-6 flex justify-end gap-2">
          <button
            className="choice !w-auto px-6"
            onClick={() => {
              reset()
              go('COLD_OPEN')
            }}
          >
            再玩一次（試試不同策略） ▸
          </button>
          <button
            className="choice !w-auto px-6" style={{ boxShadow: 'inset 0 0 0 1px rgba(200,154,91,.55)' }}
            disabled={nextBusy}
            onClick={async () => {
              setNextBusy(true)
              if (!(await startCh2({ wrongFirst: gs.wrongFirst, tookCoat: gs.tookCoat, greyPocket: gs.excluded.includes('C') }))) setNextBusy(false)
            }}
            data-testid="next-chapter"
          >
            繼續下一章：貳・紅隼名單 ▸
          </button>
        </div>
        {verify && <VerifyModal onClose={() => setVerify(false)} />}
      </motion.div>
    </div>
  )
}

function VerifyModal({ onClose }: { onClose: () => void }) {
  const { truth } = useEngine()
  useEscape(true, onClose)
  const P = truth.platform
  const keys = Object.keys(P.posteriors)
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#17222C]/80" onClick={onClose}>
      <div className="max-h-[88vh] w-[min(760px,94vw)] overflow-auto border border-[#2F404B] bg-[#17222C] p-5 text-[12px]" onClick={(e) => e.stopPropagation()}>
        <div className="mb-2 text-[15px]">統計驗證檢視 ・ {truth.meta.model}（sp1_truth.json v{truth.meta.version}）</div>
        <table className="w-full font-mono">
          <thead className="text-[#8FA1AB]">
            <tr><th className="text-left">證據</th><th>A</th><th>B</th><th>C</th><th>排除C A/B</th><th>排除A B/C</th><th>事前命中率</th></tr>
          </thead>
          <tbody>
            {keys.map((k) => (
              <tr key={k} className="text-center">
                <td className="text-left">{k}</td>
                {CANDS.map((c) => (
                  <td key={c}>{(P.posteriors[k][c] ?? 0).toFixed(4)}</td>
                ))}
                <td>{P.remedy_exclude_C[k] ? `${P.remedy_exclude_C[k].A!.toFixed(4)} / ${P.remedy_exclude_C[k].B!.toFixed(4)}` : '—'}</td>
                <td>{P.remedy_exclude_A[k] ? `${P.remedy_exclude_A[k].B!.toFixed(4)} / ${P.remedy_exclude_A[k].C!.toFixed(4)}` : '—'}</td>
                <td>{P.prior_expected_hit_rate[k] !== undefined ? P.prior_expected_hit_rate[k].toFixed(4) : '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="mt-3 text-[#8FA1AB]">
          獨立模型誤算：E1+E2+E3 = {Object.values(P.posteriors_independent_ref['E1+E2+E3']).map((v) => v!.toFixed(3)).join(' / ')}；E2+E3 事前命中率{' '}
          {P.prior_expected_hit_rate_independent_e23.toFixed(3)}（相依模型 {P.prior_expected_hit_rate['E1+E2+E3'].toFixed(4)}）
        </div>
        <div className="mt-2 font-mono text-[#8FA1AB]">
          出站 LR：{Object.entries(truth.exit.lr).map(([k, v]) => `${k} ${v.toFixed(4)}`).join(' ・ ')}
          <br />
          {Object.entries(truth.exit.sequences).map(([k, v]) => (
            <span key={k}>
              {k}: {v.map((x) => x.toFixed(4)).join(' → ')}
              <br />
            </span>
          ))}
        </div>
        <div className="mt-2 text-[#8FA1AB]">來源：BUILD/stats_py（fractions.Fraction 精確解）＋ BUILD/stats_r/verify_sp1.R（Base R 獨立重算，max_abs_diff &lt; 1e-12）。</div>
        <button className="btn mt-3" onClick={onClose}>關閉</button>
      </div>
    </div>
  )
}
