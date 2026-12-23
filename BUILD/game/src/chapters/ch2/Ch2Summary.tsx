// CH2 行動報告卡：實體檔案紙＋大字奧斯卡一句話；四欄評價收進「展開完整評價」（本章無隨機結果，不設運氣欄）；匯出 sp2_session.R。
import { AnimatePresence, motion } from 'framer-motion'
import { useEffect, useMemo, useState } from 'react'
import { audio } from '../../audio/AudioManager'
import { Icon } from '../../components/TopBar'
import { useEngine, useSequence } from '../../engine'
import type { Ch2State } from '../../engine'
import type { Decision } from './k31'
import { k31Tiles } from './k31'
import { ambraTile } from './ambra33'
import { useRLab } from '../../rlab/RLab'
import { buildSp2Script, sp2 } from './data'
import { useStartCh2 } from './start'
import { hasSp3 } from '../ch3/data'
import { useStartCh3 } from '../ch3/start'
import { subtitleText } from '../../logic/subtitle'

export type Ch2Grade = 'A' | 'B' | 'C'
/** 結算一句話一律由劇本播放（ch2_script.json：CH2_084A／B／C） */
const LINE_FOR: Record<Ch2Grade, string> = { A: 'CH2_084A', B: 'CH2_084B', C: 'CH2_084C' }
const STAMP_INK: Record<Ch2Grade, string> = { A: '#9fc3a9', B: '#C89A5B', C: '#D0837B' }
/** 與 CH1 結算卡同款的斑駁印泥 */
const STAMP_MASK = 'radial-gradient(circle at 30% 35%, #000 55%, rgba(0,0,0,.72) 80%)'
const REPLY_TEXT: Record<'A' | 'B' | 'C', string> = {
  A: '「它每週交出十四個名字，一半是我們的人。」',
  B: '「我們在那邊的人，十個裡它抓得到九個。」',
  C: '「如果它沒吹牛：每週十四個名字，一半是我們的人。」',
}
const TIE_TEXT: Record<NonNullable<Ch2State['tie']>, string> = { CRIMSON: '酒紅絲質', NAVY: '深藍針織', SELF: '讓他自己挑' }
const TIE_WHY: Record<NonNullable<Ch2State['tie']>, string> = {
  CRIMSON: '提奧多在病床上就猜到了：又是那條酒紅的。',
  SELF: '交給他自己——他伸手就拿了酒紅，連提奧多都沒猜錯。',
  NAVY: '四年來第一次沒挑酒紅。深藍在藍廳的燈下比較不顯眼。',
}

export interface Ch2Result {
  overall: Ch2Grade
  reply: Ch2Grade
  analysis: Ch2Grade
  score: number
}
/**
 * 給處長的一句話 C＋2／A＋1／B 0；R 送出未通過 0–1 次＋2、2–4 次＋1、5 次以上 0。≥3＝A、≥1＝B、0＝C。
 * 公平性：放反成電話簿那一次已算在「未通過」裡，不再重複扣分；翻綠色筆記本、電話簿都只記成彩蛋，不懲罰探索。
 */
export function gradeCh2(ch2: Ch2State, fails: number): Ch2Result {
  // 3.1 起沒有舊 R2 的一句話：走完《十四份檔案》（三條路最後都問到「拿多少普通旅客測過」）視同把名單和前提一起報上去
  const replyPts = ch2.reply ? (ch2.reply === 'C' ? 2 : ch2.reply === 'A' ? 1 : 0) : k31Ended(ch2) ? 2 : 0
  const rPts = fails <= 1 ? 2 : fails <= 4 ? 1 : 0
  const score = replyPts + rPts
  const g3 = (p: number): Ch2Grade => (p >= 2 ? 'A' : p === 1 ? 'B' : 'C')
  return {
    overall: score >= 3 ? 'A' : score >= 1 ? 'B' : 'C',
    reply: g3(replyPts),
    analysis: g3(rPts),
    score,
  }
}

const DECISION_TEXT: Record<Decision, string> = { withdraw: '先撤回七個人', doubt: '先查那個千分之二', another: '換一批旅客再試', probe: '先問測過多少人' }
function k31Ended(ch2: Ch2State) {
  const d = ch2.k31?.rounds.at(-1)?.decision
  return d === 'withdraw' || d === 'probe'
}
/** 3.1 的建議：第一次與最後一次（中間改口的次數另計） */
function k31Advice(ch2: Ch2State) {
  const ds = (ch2.k31?.rounds ?? []).map((r) => r.decision).filter((d): d is Decision => !!d)
  if (!ds.length) return null
  const weeks = new Set(ch2.k31.rounds.map((r) => r.week)).size
  const stress = ch2.k31.rounds.some((r) => r.fpr !== 0.002)
  return {
    text: ds.length === 1 ? DECISION_TEXT[ds[0]] : `${DECISION_TEXT[ds[0]]} → ${DECISION_TEXT[ds[ds.length - 1]]}`,
    why: `推演 ${weeks} 週${stress ? '，加試過百分之一' : ''}；第五頁的千分之二，簡報沒寫拿多少普通旅客測過`,
  }
}

function Stamp({ g, size = 'md', delay = 0 }: { g: Ch2Grade; size?: 'md' | 'lg'; delay?: number }) {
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

export function Ch2Summary() {
  const { gs, reset, go, script: lines } = useEngine()
  const lab = useRLab()
  const startCh2 = useStartCh2()
  const startCh3 = useStartCh3()
  const ch2 = gs.ch2
  const fails = Math.max(ch2.rFails, lab.fails)
  const result = useMemo(() => gradeCh2(ch2, fails), [ch2, fails])
  const [expanded, setExpanded] = useState(false)
  const [copied, setCopied] = useState(false)
  const [busy, setBusy] = useState(false)

  const lineId = LINE_FOR[result.overall]
  // 跟字幕同一條規則：最後一個句號不顯示（劇本檔不改）
  const oscarLine = subtitleText(lines[lineId]?.zh ?? '')
  useSequence(async (s) => {
    audio.setRain('indoor')
    await s.wait(420)
    audio.stampThud()
    await s.wait(280)
    await s.say(lineId)
  }, [])

  // 產出 CH3 繼承旗標：只在進結算時存一次。按「繼續下一章」會先把 gs.ch2 清掉，跟著變動重存會把領帶蓋成預設的酒紅
  useEffect(() => {
    try {
      localStorage.setItem('ci_ch2_flags', JSON.stringify({ sp2Tie: ch2.tie ?? 'CRIMSON', partnerCard: ch2.partnerCard ?? { lying: 4, nervous: 1.5, gut: 1 } }))
    } catch {
      /* private mode */
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const lineDesc = [
    ch2.reply ? `給處長：${ch2.reply === 'C' ? '名單＋前提' : ch2.reply === 'A' ? '名單' : '覆蓋'}` : `給處長：${k31Advice(ch2)?.text ?? '—'}`,
    `電話簿：${ch2.trap || ch2.k31?.heard.includes('backwards') ? '放反過一次' : '未觸發'}`,
    `5 倍：${ch2.five === 'B' ? '先看現場有多少騙子' : ch2.five === 'A' ? '先當 5 倍用' : '—'}`,
    `綠色筆記本：${ch2.green ? '翻過' : '沒翻'}`,
    `領帶：${ch2.tie ? TIE_TEXT[ch2.tie] : '未選'}`,
  ].join(' ・ ')
  const script = useMemo(
    () => buildSp2Script(lab.log, { mode: lab.mode, when: new Date().toLocaleString('zh-TW', { hour12: false }), overall: result.overall, line: lineDesc }),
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
    a.download = 'sp2_session.R'
    document.body.appendChild(a)
    a.click()
    a.remove()
    window.setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  const T = sp2()
  const B = T.grid_scenarios.baseline_7_02_93
  const L = T.travel_weeks.list_size_summary
  // 舊檔有 ch2.reply：沿用原本的兩格
  const k31 = ch2.reply || !ch2.k31 ? null : k31Tiles(ch2.k31)
  const cal = T.calibration
  // 第三格：回電決定的紀錄（原本懷疑 → 更新後、打或不打）；沒有 ambra 的舊存檔維持原本的 30% → 63.2%
  const ambra = ambraTile(ch2.ambra, cal[0])
  const cols: [string, Ch2Grade | null, string, string][] = [
    ch2.reply || !k31Advice(ch2)
      ? ['給處長的一句話', result.reply, ch2.reply ? REPLY_TEXT[ch2.reply] : '—', ch2.reply === 'C' ? '名單和前提一起往上報' : ch2.reply === 'A' ? '講了名單，沒講它可能吹牛' : '講了九成覆蓋，處長差點把七個人叫回來']
      : ['給處長的建議', result.reply, k31Advice(ch2)!.text, k31Advice(ch2)!.why],
    ['R 分析', result.analysis, `送出未通過 ${fails} 次`, ch2.trap || ch2.k31?.heard.includes('backwards') ? '放反過一次，名單變電話簿——已算在未通過次數裡' : '沒有把兩個比例放反'],
    ['彩蛋', null, ch2.green ? '翻了綠色那本' : '只拿了藍色那本', ch2.green ? '提奧多的報稅草稿：「醫療費用今年會很多」。米洛當場抓包。' : '綠色那本還立在第三格，提奧多的祕密保住了。'],
    ['領帶', null, ch2.tie ? TIE_TEXT[ch2.tie] : '—', ch2.tie ? TIE_WHY[ch2.tie] : '—'],
  ]

  return (
    <div className="flex h-screen items-start justify-center overflow-y-auto bg-[#17222C] p-4" data-testid="ch2-summary">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="my-auto w-[min(900px,96vw)] bg-[#17222C] px-7 py-5 shadow-2xl"
        style={{ backgroundImage: 'repeating-linear-gradient(0deg, rgba(214,206,190,0.018) 0 1px, transparent 1px 4px)', boxShadow: '0 0 0 1px #2F404B, 0 30px 70px rgba(0,0,0,0.6)' }}
        aria-label="CH2 行動報告卡"
      >
        <div className="flex items-center gap-3 pb-2" style={{ boxShadow: '0 1px 0 #2F404B' }} data-testid="ch2-debrief-header">
          <span className="font-serif-tc text-[14px] font-bold tracking-[0.35em] text-[#D6CEBE]">行動報告・第二章</span>
          <span className="text-[12px] tracking-[0.25em] text-[#8FA1AB]">紅隼名單 ・ 樣本與校準</span>
          <span className="ml-auto px-1.5 text-[10.5px] tracking-[0.3em] text-[#D0837B]" style={{ boxShadow: 'inset 0 0 0 1px #6B2F2C' }}>
            機密
          </span>
        </div>

        <div className="mt-4 flex items-start gap-4">
          <div className="min-w-0 flex-1">
            <div className="font-serif-tc text-[26px] leading-snug text-[#E4DFD4]" data-testid="ch2-summary-line">
              「{oscarLine}」
            </div>
            <div className="mt-1 text-right text-[13px] text-[#8FA1AB]">— 奧斯卡，九號碼頭</div>
          </div>
          <div className="flex shrink-0 flex-col items-center gap-1 pt-1">
            <Stamp g={result.overall} size="lg" delay={0.4} />
            <span className="text-[10.5px] tracking-[0.3em] text-[#8FA1AB]">綜合</span>
          </div>
        </div>

        {/* 本章關鍵數字 */}
        <div className="mt-4 grid grid-cols-3 gap-2.5 text-[12.5px]" data-testid="ch2-key-numbers">
          {k31 ? (
            k31.map((t) => (
              <div key={t.label} className="bg-[#111A22] px-3 py-2" data-testid="ch2-k31-tile">
                <div className="text-[11px] tracking-[0.15em] text-[#8FA1AB]">{t.label}</div>
                <div className="mt-0.5 text-[20px] text-[#E7A39B]">
                  <span className="mr-1.5 font-serif-tc text-[13px] text-[#C9C2B3]">查到己方</span>
                  <span className="font-mono">{t.found}／7</span>
                </div>
                <div className="text-[11px] leading-snug text-[#8FA1AB]">{t.sub}</div>
              </div>
            ))
          ) : (
            <>
            <div className="bg-[#111A22] px-3 py-2">
              <div className="text-[11px] tracking-[0.15em] text-[#8FA1AB]">紅隼名單：我們的人佔比</div>
              <div className="mt-0.5 font-mono text-[20px] text-[#E7A39B]">{(B.ppv * 100).toFixed(1)}%</div>
              <div className="text-[11px] text-[#8FA1AB]">
                每週約 {B.list_len.toFixed(1)} 人・
                {ch2.reply === 'C'
                  ? '妳加了前提「如果它沒吹牛」'
                  : ch2.reply === 'A'
                    ? '前提「沒吹牛」當時沒講'
                    : ch2.reply === 'B'
                      ? '當時只報了九成覆蓋'
                      : '「如果它沒吹牛」'}
              </div>
            </div>
            <div className="bg-[#111A22] px-3 py-2">
              <div className="text-[11px] tracking-[0.15em] text-[#8FA1AB]">每週平均名單長度 95% 信賴區間</div>
              <div className="mt-0.5 font-mono text-[20px] text-[#E4DFD4]">
                {L.ci95_lo.toFixed(1)}–{L.ci95_hi.toFixed(1)}
              </div>
              <div className="text-[11px] text-[#8FA1AB]">12 週樣本・Student t（df = {L.df}）</div>
            </div>
            </>
          )}
          {ambra ? (
            <div className="bg-[#111A22] px-3 py-2" data-testid="ch2-ambra-tile">
              <div className="text-[11px] tracking-[0.15em] text-[#8FA1AB]">奧斯卡說「他在說謊」</div>
              <div className="mt-0.5 text-[20px] text-[#E4DFD4]" data-testid="ch2-ambra-main">
                {ambra.main}
              </div>
              <div className="text-[11px] text-[#8FA1AB]" data-testid="ch2-ambra-sub">
                {ambra.sub}
              </div>
            </div>
          ) : (
            <div className="bg-[#111A22] px-3 py-2">
              <div className="text-[11px] tracking-[0.15em] text-[#8FA1AB]">奧斯卡說「他在說謊」</div>
              <div className="mt-0.5 font-mono text-[20px] text-[#E4DFD4]">30% → {(cal[0].p030_point * 100).toFixed(1)}%</div>
              <div className="text-[11px] text-[#8FA1AB]">
                95% 區間 {(cal[0].p030_ci_lo * 100).toFixed(1)}%–{(cal[0].p030_ci_hi * 100).toFixed(1)}%
              </div>
            </div>
          )}
        </div>
        <div className="mt-2.5 flex flex-wrap gap-x-4 text-[12px] text-[#8FA1AB]" data-testid="ch2-partner-line">
          <span className="text-[#C8A679]">搭檔判讀卡</span>
          {cal.map((c) => (
            <span key={c.key}>
              {c.phrase} <span className="font-mono text-[#E4DFD4]">{c.lr_pos.toFixed(1)}</span>（{c.ci95_lo.toFixed(2)}–{c.ci95_hi.toFixed(2)}）
            </span>
          ))}
        </div>

        <button className="btn mt-4" onClick={() => setExpanded((v) => !v)} data-testid="ch2-expand">
          {expanded ? '收合評價' : '展開完整評價'}
        </button>
        <AnimatePresence>
          {expanded && (
            <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
              <div className="mt-3 grid grid-cols-4 gap-2" data-testid="ch2-eval">
                {cols.map(([t, g, what, why]) => (
                  <div key={t} className="bg-[#111A22] p-3">
                    <div className="text-[12px] text-[#8FA1AB]">{t}</div>
                    <div className="my-1.5 flex min-h-[40px] items-center">{g ? <Stamp g={g} /> : <span className="font-serif-tc text-[16px] text-[#E4DFD4]">{what}</span>}</div>
                    {g && <div className="font-serif-tc text-[12px] leading-snug text-[#D6CEBE]">{what}</div>}
                    <div className="mt-0.5 text-[11px] leading-snug text-[#8FA1AB]">{why}</div>
                  </div>
                ))}
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        <div className="mt-4 bg-[#111A22] px-3 py-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-[12px] text-[#729684]"># 本局 R 腳本：{lab.log.length} 段，內嵌 travel_weeks／oscar_log／check_page，可直接用 Rscript 或 RStudio 執行</span>
            <span className="ml-auto flex gap-1.5">
              <button className="btn" onClick={copyScript} data-testid="ch2-copy-r">
                <Icon name={copied ? 'check' : 'copy'} /> {copied ? '已複製' : '複製本局 R 腳本'}
              </button>
              <button className="btn" onClick={downloadScript} data-testid="ch2-download-r">
                <Icon name="download" /> 下載 sp2_session.R
              </button>
            </span>
          </div>
        </div>

        <div className="mt-4 flex items-center justify-end gap-2">
          <span className="mr-auto" />
          <button
            className="choice !w-auto px-5"
            onClick={() => {
              reset()
              go('START')
            }}
            data-testid="ch2-to-archive"
          >
            回到首頁
          </button>
          <button
            className="choice !w-auto px-5"
            style={{ boxShadow: 'inset 0 0 0 1px rgba(200,154,91,.55)' }}
            disabled={busy}
            onClick={async () => {
              setBusy(true)
              if (!(await startCh2(gs.ch1Known ? { wrongFirst: gs.wrongFirst, tookCoat: gs.tookCoat, greyPocket: gs.greyPocket } : undefined))) setBusy(false)
            }}
            data-testid="ch2-replay"
          >
            重玩本章 ▸
          </button>
          {hasSp3() && (
            <button
              className="choice choice-accent !w-auto px-5"
              disabled={busy}
              onClick={async () => {
                setBusy(true)
                if (!(await startCh3({ sp2Tie: ch2.tie ?? 'CRIMSON', partnerCard: ch2.partnerCard ?? { lying: 4, nervous: 1.5, gut: 1 } }))) setBusy(false)
              }}
              data-testid="ch2-next-ch3"
            >
              繼續下一章：參・潮線 ▸
            </button>
          )}
        </div>
      </motion.div>
    </div>
  )
}
