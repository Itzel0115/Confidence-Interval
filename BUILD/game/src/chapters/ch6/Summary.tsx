// CH6 全六章總結算與行動報告：6A–6E 五張小卡＋總卡＋搭檔默契頁；匯出 sp6_session.R；返回檔案室；寫入 ci_ch6_flags。
import { AnimatePresence, motion } from 'framer-motion'
import { useEffect, useMemo, useState } from 'react'
import { audio } from '../../audio/AudioManager'
import { Icon } from '../../components/TopBar'
import { useEngine } from '../../engine'
import { subtitleText } from '../../logic/subtitle'
import { useRLab } from '../../rlab/RLab'
import type { Grade, SubGrade } from './core'
import { gradeCount } from './core'
import { sentReply } from './Epilogue'
import type { Ch6FlagsIn } from './flags'
import { saveCh6Flags } from './flags'
import { assetUrl } from './Plates'
import type { ActKey, Run } from './run'
import { buildSp6Script } from './tasks'

const HOVEN_BANNER = 'assets/ch6/ep_hoven_A168.webp'

const STAMP_INK: Record<Grade, string> = { A: '#9fc3a9', B: '#C89A5B', C: '#D0837B' }
const STAMP_MASK = 'radial-gradient(circle at 30% 35%, #000 55%, rgba(0,0,0,.72) 80%)'
function Stamp({ g, size = 'md', delay = 0 }: { g: Grade; size?: 'md' | 'lg'; delay?: number }) {
  const ink = STAMP_INK[g]
  const box = size === 'lg' ? 'h-[58px] w-[58px] text-[34px]' : 'h-[40px] w-[40px] text-[22px]'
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

const ACTS: { key: ActKey; title: string; stat: string }[] = [
  { key: '6A', title: '壹 下毒配置', stat: '二項分配、列舉 462 種排法、平均現場失控值（期望值）' },
  { key: '6B', title: '貳 晚宴示範', stat: '挑出符合條件的人再加總、門檻改了會多認錯誰、說太多的代價' },
  { key: '6C', title: '參 清除競速', stat: '多不該出現 −log2(s0)、先撤最早被翻到的、常態近似' },
  { key: '6D', title: '肆 硬碟對齊', stat: '對好時間、吻合度、篩掉假的那顆' },
  { key: '6E', title: '伍 隔海對局', stat: '加一平滑、把聽到的那一區算進去、照習慣走或避開、交給骰子' },
]
const REF_GRADE: SubGrade = { outcome: 'B', judgment: 'B', analysis: 'B' }
const CHAPTERS = ['換座', '紅隼名單', '潮線', '兩位阿爾托博士', '捷徑', '子午線']
const TIER_FLAG: Record<string, string> = { ROUT: '買家全部離席', COLLAPSE: '拍賣垮了', REMEDY: '補了幾句才垮', SAFETY_NET: '夫人先離席' }
const ROUTE_FLAG: Record<string, string> = { FRONT_DOOR: '登船口前門', SUPPLY_DOOR: '補給門', PILOT_LADDER: '引水梯', VDB_LAUNCH: '范德堡夫人的小艇', SWIM: '游上九號碼頭' }

export function overallOf(gs: SubGrade[]): Grade {
  const a = gradeCount(gs, 'A')
  const c = gradeCount(gs, 'C')
  const n = gs.length * 3
  if (a >= Math.ceil(n * 0.6) && c === 0) return 'A'
  if (c >= Math.ceil(n * 0.4)) return 'C'
  return 'B'
}

type Tab = ActKey | 'ALL' | 'PARTNER'

export function Ch6Summary({
  f,
  run,
  onExitArchive,
  onReplayEnding,
}: {
  f: Ch6FlagsIn
  run: Run
  onExitArchive: () => void
  onReplayEnding?: () => void
}) {
  const lab = useRLab()
  const eng = useEngine()
  const [tab, setTab] = useState<Tab>('ALL')
  const [copied, setCopied] = useState(false)
  const grades = useMemo(() => Object.fromEntries(ACTS.map((a) => [a.key, run.grades[a.key] ?? REF_GRADE])) as Record<ActKey, SubGrade>, [run.grades])
  const all = ACTS.map((a) => grades[a.key])
  const overall = overallOf(all)
  const lineDesc = `${TIER_FLAG[run.tier]}・${run.discovered6C ? '存根被海爾翻到' : '存根沒被翻到'}・${run.driveFirstTry ? '一次拔對主硬碟' : '貼著 S.H. 的全部帶走'}・${ROUTE_FLAG[run.exitRoute]}`
  const script = useMemo(
    () => buildSp6Script(lab.log, { mode: lab.mode, when: new Date().toLocaleString('zh-TW', { hour12: false }), overall, line: lineDesc }),
    [lab.log, lab.mode, overall, lineDesc],
  )

  useEffect(() => {
    audio.setRain('off')
    const stampId = window.setTimeout(() => audio.stampThud(), 360)
    saveCh6Flags({
      complete: true,
      plan: run.alloc,
      krollFlagged: !!run.demo?.fl.includes('K'),
      vdbFlagged: !!run.demo?.fl.includes('V'),
      collapseTier: run.tier,
      discovered6C: run.discovered6C,
      driveFirstTry: run.driveFirstTry,
      exitRoute: run.exitRoute,
      rolledDie: run.rolledDie,
      dieValue: run.dieValue,
      sabineReply: run.sabineReply,
      subGrades: grades,
    })
    return () => window.clearTimeout(stampId)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const downloadScript = () => {
    const url = URL.createObjectURL(new Blob([script], { type: 'text/plain;charset=utf-8' }))
    const el = document.createElement('a')
    el.href = url
    el.download = 'sp6_session.R'
    document.body.appendChild(el)
    el.click()
    el.remove()
    window.setTimeout(() => URL.revokeObjectURL(url), 1000)
    audio.shutterClick()
  }
  const copyScript = async () => {
    try {
      await navigator.clipboard.writeText(script)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1800)
    } catch {
      /* clipboard blocked */
    }
  }

  const tabs: { id: Tab; label: string }[] = [{ id: 'ALL', label: '總評' }, ...ACTS.map((a) => ({ id: a.key as Tab, label: a.title })), { id: 'PARTNER', label: '搭檔默契' }]
  const done = new Set([...f.chaptersDone, 6])
  const dieSummary = run.rolledDie && run.dieValue !== null ? `${run.weights.join('／')}・擲出 ${run.dieValue}` : '逾時未擲（自行走補給門）'

  return (
    <div className="desk-surface flex h-screen w-screen items-center justify-center overflow-hidden p-5" data-testid="ch6-summary">
      <div className="paper-sheet flex h-full max-h-[760px] w-full max-w-[1120px] flex-col overflow-hidden shadow-[0_24px_60px_rgba(0,0,0,0.6)]">
        <div className="flex items-baseline justify-between bg-[#1A232A] px-6 py-2.5">
          <span className="font-serif-tc text-[14px] font-bold tracking-[0.35em] text-[#D6CEBE]">行動報告・第六章・全劇總結算</span>
          <span className="font-mono text-[12px] text-[#8E9BA3]">11月29日 08:30・霍芬港晴</span>
        </div>
        {/* 延續電影式片尾氣氛的 A168 晴朗霍芬局部橫幅 */}
        <div className="relative h-[96px] w-full shrink-0 overflow-hidden bg-[#182430]" data-testid="summary-harbor-banner">
          <img src={assetUrl(HOVEN_BANNER)} alt="" className="h-full w-full object-cover object-[50%_54%]" draggable={false} />
          <div className="pointer-events-none absolute inset-0" style={{ background: 'linear-gradient(90deg, rgba(14,22,30,0.66) 0%, rgba(14,22,30,0.22) 48%, rgba(14,22,30,0.52) 100%)' }} />
          <div className="absolute inset-y-0 left-6 flex flex-col justify-center">
            <div className="font-serif-tc text-[12px] tracking-[0.28em] text-[#E6D6BC]/90">行動代號　子午線・結案檔案</div>
            <div className="mt-0.5 font-serif-tc text-[20px] font-bold tracking-[0.18em] text-[#F5EFE2]" style={{ textShadow: '0 2px 10px rgba(0,0,0,0.6)' }}>
              子午線號，在下雨的夜裡離開了
            </div>
          </div>
          <div className="absolute bottom-2.5 right-6 font-mono text-[12px] tracking-[0.14em] text-[#E8DFCE]/90" style={{ textShadow: '0 1px 6px rgba(0,0,0,0.7)' }}>
            11月22日 23:48 越過防波堤
          </div>
        </div>
        <div className="flex flex-wrap gap-1 bg-[#E2DACA] px-4 py-2" role="tablist">
          {tabs.map((x) => (
            <button key={x.id} role="tab" aria-selected={tab === x.id} className={`px-3 py-1 font-serif-tc text-[13px] ${tab === x.id ? 'bg-[#262E36] text-[#F0E9DC]' : 'text-[#3A3128] hover:bg-[#D6CEBE]'}`} onClick={() => setTab(x.id)} data-testid={`tab-${x.id}`}>
              {x.label}
            </button>
          ))}
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-6 py-4 text-[#262E36]">
          <AnimatePresence mode="wait">
            <motion.div key={tab} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.25 }}>
              {tab === 'ALL' && (
                <div className="grid grid-cols-[1.08fr_1fr] gap-7">
                  <div className="flex flex-col gap-3.5">
                    <div className="flex items-center gap-4">
                      <Stamp g={overall} size="lg" />
                      <div>
                        <div className="font-serif-tc text-[21px] font-bold">全劇總評</div>
                        <div className="text-[13px] text-[#665C50]">{lineDesc}</div>
                      </div>
                    </div>
                    <div className="grid grid-cols-5 gap-2">
                      {ACTS.map((a) => (
                        <button key={a.key} className="flex flex-col items-center gap-1 bg-[#E2DACA] px-1 py-2 hover:bg-[#D6CEBE]" onClick={() => setTab(a.key)}>
                          <span className="font-serif-tc text-[12px]">{a.title}</span>
                          <span className="font-mono text-[13px]">
                            {grades[a.key].outcome}
                            {grades[a.key].judgment}
                            {grades[a.key].analysis}
                          </span>
                        </button>
                      ))}
                    </div>
                    <div className="text-[12.5px] leading-relaxed text-[#3A3128]">
                      A 共 {gradeCount(all, 'A')} 格、B 共 {gradeCount(all, 'B')} 格、C 共 {gradeCount(all, 'C')} 格。結果欄看運氣也看準備；判斷欄與分析欄只看妳當下手上有的資訊。
                    </div>
                    {/* 本局關鍵決策與實際紀錄（全部取自現有 run，不發明新評分） */}
                    <div className="border-t border-[#C9BEA8] pt-2.5" data-testid="summary-decisions">
                      <div className="mb-1.5 font-serif-tc text-[12px] font-bold tracking-[0.2em] text-[#5B5246]">本局關鍵紀錄</div>
                      <div className="grid grid-cols-2 gap-x-4 gap-y-1.5 text-[12.5px]">
                        <div className="flex justify-between gap-2 border-b border-[#DDD4C1] pb-1">
                          <span className="text-[#665C50]">晚宴示範</span>
                          <span className="font-serif-tc text-[#262E36]">{TIER_FLAG[run.tier]}</span>
                        </div>
                        <div className="flex justify-between gap-2 border-b border-[#DDD4C1] pb-1">
                          <span className="text-[#665C50]">清除競速</span>
                          <span className="font-serif-tc text-[#262E36]">{run.discovered6C ? '存根被翻到' : '未被翻到'}</span>
                        </div>
                        <div className="flex justify-between gap-2 border-b border-[#DDD4C1] pb-1">
                          <span className="text-[#665C50]">硬碟拔除</span>
                          <span className="font-serif-tc text-[#262E36]">{run.driveFirstTry ? '一次拔對 C' : '全數帶走'}</span>
                        </div>
                        <div className="flex justify-between gap-2 border-b border-[#DDD4C1] pb-1">
                          <span className="text-[#665C50]">下船路線</span>
                          <span className="font-serif-tc text-[#262E36]">{ROUTE_FLAG[run.exitRoute]}</span>
                        </div>
                        <div className="flex justify-between gap-2 border-b border-[#DDD4C1] pb-1">
                          <span className="text-[#665C50]">二十面骰</span>
                          <span className="font-mono text-[12px] text-[#262E36]">{dieSummary}</span>
                        </div>
                        <div className="flex justify-between gap-2 border-b border-[#DDD4C1] pb-1">
                          <span className="text-[#665C50]">02:14 回覆</span>
                          <span className="truncate font-serif-tc text-[#262E36]">{sentReply(run)}</span>
                        </div>
                      </div>
                    </div>
                    <div>
                      <div className="mb-1 font-serif-tc text-[12px] font-bold tracking-[0.2em] text-[#5B5246]">全六章</div>
                      <div className="grid grid-cols-3 gap-1.5">
                        {CHAPTERS.map((c, i) => (
                          <div key={c} className={`px-2 py-1.5 text-[12.5px] ${done.has(i + 1) ? 'bg-[#262E36] text-[#F0E9DC]' : 'bg-[#E2DACA] text-[#8A8170]'}`}>
                            <span className="mr-1.5 font-mono text-[12px] opacity-70">{i + 1}</span>
                            {c}
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                  <div className="flex flex-col gap-3 bg-[#0D141A] px-5 py-4 text-[#E4DFD4]" data-testid="summary-partner-archive">
                    <div className="flex items-center justify-between">
                      <span className="font-serif-tc text-[12px] tracking-[0.25em] text-[#C8A679]">搭檔與行動檔案</span>
                      {onReplayEnding && (
                        <button className="btn btn-ghost !px-2.5 !py-1 !text-[12px] text-[#D8CFC0]" onClick={onReplayEnding} data-testid="ch6-replay-credits">
                          重看片尾 ▸
                        </button>
                      )}
                    </div>
                    <div className="space-y-2 border-l border-[#C8A679]/35 pl-3.5">
                      <div className="font-serif-tc text-[12px] tracking-[0.18em] text-[#8E9BA3]">奧斯卡的關鍵留言</div>
                      <div className="font-serif-tc text-[13.5px] leading-relaxed text-[#EBE4D6]">
                        「{subtitleText(eng.script['CH6_031']?.zh ?? '')}」
                      </div>
                      <div className="font-serif-tc text-[13.5px] leading-relaxed text-[#EBE4D6]">
                        「{subtitleText(eng.script['CH6_038B']?.zh ?? '')}」
                      </div>
                    </div>
                    <div className="border-t border-[#22303B] pt-2.5">
                      <div className="font-serif-tc text-[12px] tracking-[0.18em] text-[#8E9BA3]">02:14 實際回覆</div>
                      <div className="mt-1 font-serif-tc text-[14px] text-[#EDE5D6]" data-testid="summary-sent-reply">
                        {sentReply(run)}
                      </div>
                    </div>
                    <div className="border-t border-[#22303B] pt-2.5">
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="font-serif-tc text-[12px] tracking-[0.18em] text-[#8E9BA3]">已解鎖暗語與抽屜便條</span>
                        <span className="font-mono text-[12px] text-[#C8A679]">默契 {f.rapport}</span>
                      </div>
                      <div className="mt-1.5 flex flex-wrap gap-1.5">
                        {f.codes.map((c) => (
                          <span key={c} className="bg-[#1C2833] px-2.5 py-0.5 font-serif-tc text-[12.5px] text-[#E8DFCE] ring-1 ring-[#C8A679]/25">
                            {c}
                          </span>
                        ))}
                      </div>
                      <div className="mt-2 font-serif-tc text-[13px] text-[#D6CEBE]">抽屜便條：「{f.note}」</div>
                    </div>
                    <div className="mt-auto flex flex-wrap gap-2 pt-3">
                      <button className="btn" onClick={downloadScript} data-testid="ch6-download-r">
                        <Icon name="download" /> 匯出 sp6_session.R
                      </button>
                      <button className="btn btn-ghost" onClick={copyScript}>
                        <Icon name={copied ? 'check' : 'copy'} /> {copied ? '已複製' : '複製腳本'}
                      </button>
                      <button className="btn btn-on ml-auto" onClick={onExitArchive} data-testid="ch6-exit-archive">
                        返回檔案室
                      </button>
                    </div>
                  </div>
                </div>
              )}
              {ACTS.map(
                (a) =>
                  tab === a.key && (
                    <div key={a.key} className="flex flex-col gap-4" data-testid={`card-${a.key}`}>
                      <div className="font-serif-tc text-[22px] font-bold">{a.title}</div>
                      <div className="flex gap-8">
                        {(
                          [
                            ['結果', grades[a.key].outcome],
                            ['判斷', grades[a.key].judgment],
                            ['分析', grades[a.key].analysis],
                          ] as const
                        ).map(([lab2, g], i) => (
                          <div key={lab2} className="flex items-center gap-3">
                            <Stamp g={g} delay={i * 0.12} />
                            <span className="font-serif-tc text-[14px]">{lab2}</span>
                          </div>
                        ))}
                      </div>
                      <div className="bg-[#E2DACA] px-4 py-3 text-[14px] leading-relaxed">{run.notes[a.key] ?? '參考局'}</div>
                      <div className="text-[12.5px] text-[#665C50]">統計工具：{a.stat}</div>
                    </div>
                  ),
              )}
              {tab === 'PARTNER' && (
                <div className="grid grid-cols-2 gap-8" data-testid="card-partner">
                  <div className="flex flex-col gap-3">
                    <div className="font-serif-tc text-[20px] font-bold">已解鎖的暗語</div>
                    <div className="flex flex-wrap gap-2">
                      {f.codes.map((c) => (
                        <span key={c} className="bg-[#262E36] px-3 py-1.5 font-serif-tc text-[15px] text-[#F0E9DC]">
                          {c}
                        </span>
                      ))}
                    </div>
                    <div className="mt-2 font-serif-tc text-[13px] text-[#665C50]">抽屜裡的便條</div>
                    <div className="w-fit bg-[#E9E1CF] px-4 py-2 font-serif-tc text-[18px] shadow-[0_6px_16px_rgba(0,0,0,0.25)]" style={{ transform: 'rotate(-1.2deg)' }}>
                      {f.note}
                    </div>
                    <div className="text-[12.5px] text-[#665C50]">默契 {f.rapport}</div>
                  </div>
                  <div className="flex flex-col gap-2 bg-[#0D141A] px-5 py-4 text-[#E4DFD4]">
                    <div className="font-serif-tc text-[12px] tracking-[0.25em] text-[#8E9BA3]">奧斯卡的訊息</div>
                    <div className="font-serif-tc text-[14px] leading-relaxed">{subtitleText(eng.script['CH6_031']?.zh ?? '')}</div>
                    <div className="font-serif-tc text-[14px] leading-relaxed">{subtitleText(eng.script['CH6_038B']?.zh ?? '')}</div>
                    <div className="mt-3 font-serif-tc text-[12px] tracking-[0.25em] text-[#8E9BA3]">02:14 的回覆</div>
                    <div className="font-serif-tc text-[14px]">{sentReply(run)}</div>
                  </div>
                </div>
              )}
            </motion.div>
          </AnimatePresence>
        </div>
      </div>
    </div>
  )
}
