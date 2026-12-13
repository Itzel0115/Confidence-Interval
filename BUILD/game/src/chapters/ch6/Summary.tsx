// CH6 全六章總結算與行動報告：6A–6E 五張小卡＋總卡＋搭檔默契頁；匯出 sp6_session.R；返回檔案室；寫入 ci_ch6_flags。
import { AnimatePresence, motion } from 'framer-motion'
import { useEffect, useMemo, useState } from 'react'
import { audio } from '../../audio/AudioManager'
import { Icon } from '../../components/TopBar'
import { useRLab } from '../../rlab/RLab'
import type { Grade, SubGrade } from './core'
import { gradeCount } from './core'
import { closingLines } from './Epilogue'
import type { Ch6FlagsIn } from './flags'
import { saveCh6Flags } from './flags'
import type { ActKey, Run } from './run'
import { buildSp6Script } from './tasks'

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
  { key: '6A', title: '壹 下毒配置', stat: '二項分配上尾、精確列舉 462 種配置、期望傷害' },
  { key: '6B', title: '貳 晚宴示範', stat: '邏輯篩選與加總、門檻靈敏度、過度補救的代價' },
  { key: '6C', title: '參 清除競速', stat: '資訊量 −log2(s0)、最早期限優先、常態近似' },
  { key: '6D', title: '肆 硬碟對齊', stat: '時移對齊、Ochiai 吻合度、篩選掉誘餌' },
  { key: '6E', title: '伍 另一把椅子', stat: '加一平滑、貝氏更新、層級思考、極小化極大混合策略' },
]
const REF_GRADE: SubGrade = { outcome: 'B', judgment: 'B', analysis: 'B' }
const CHAPTERS = ['換座', '紅隼名單', '潮線', '兩位阿爾托博士', '捷徑', '子午線']
const TIER_FLAG: Record<string, string> = { ROUT: '全場潰散', COLLAPSE: '拍賣崩盤', REMEDY: '補救後崩盤', SAFETY_NET: '安全網' }
const ROUTE_FLAG: Record<string, string> = { FRONT_DOOR: '主舷梯前門', SUPPLY_DOOR: '補給門', PILOT_LADDER: '引水梯', VDB_LAUNCH: '夫人的小艇', SWIM: '游上九號碼頭' }

export function overallOf(gs: SubGrade[]): Grade {
  const a = gradeCount(gs, 'A')
  const c = gradeCount(gs, 'C')
  const n = gs.length * 3
  if (a >= Math.ceil(n * 0.6) && c === 0) return 'A'
  if (c >= Math.ceil(n * 0.4)) return 'C'
  return 'B'
}

type Tab = ActKey | 'ALL' | 'PARTNER'

export function Ch6Summary({ f, run, onExitArchive }: { f: Ch6FlagsIn; run: Run; onExitArchive: () => void }) {
  const lab = useRLab()
  const [tab, setTab] = useState<Tab>('ALL')
  const [copied, setCopied] = useState(false)
  const grades = useMemo(() => Object.fromEntries(ACTS.map((a) => [a.key, run.grades[a.key] ?? REF_GRADE])) as Record<ActKey, SubGrade>, [run.grades])
  const all = ACTS.map((a) => grades[a.key])
  const overall = overallOf(all)
  const lineDesc = `${TIER_FLAG[run.tier]}・${run.discovered6C ? '補登被發現' : '補登未被發現'}・${run.driveFirstTry ? '一次拔對' : '補拔主硬碟'}・${ROUTE_FLAG[run.exitRoute]}`
  const script = useMemo(
    () => buildSp6Script(lab.log, { mode: lab.mode, when: new Date().toLocaleString('zh-TW', { hour12: false }), overall, line: lineDesc }),
    [lab.log, lab.mode, overall, lineDesc],
  )

  useEffect(() => {
    audio.setRain('indoor')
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

  return (
    <div className="desk-surface flex h-screen w-screen items-center justify-center overflow-hidden p-6" data-testid="ch6-summary">
      <div className="paper-sheet flex h-full max-h-[720px] w-full max-w-[1100px] flex-col overflow-hidden shadow-[0_24px_60px_rgba(0,0,0,0.6)]">
        <div className="flex items-baseline justify-between bg-[#1A232A] px-6 py-3">
          <span className="font-serif-tc text-[14px] font-bold tracking-[0.35em] text-[#D6CEBE]">行動報告・第六章・全劇總結算</span>
          <span className="font-mono text-[11px] text-[#8E9BA3]">11月22日 23:48 子午線號越過防波堤</span>
        </div>
        <div className="flex flex-wrap gap-1 bg-[#E2DACA] px-4 py-2" role="tablist">
          {tabs.map((x) => (
            <button key={x.id} role="tab" aria-selected={tab === x.id} className={`px-3 py-1 font-serif-tc text-[13px] ${tab === x.id ? 'bg-[#262E36] text-[#F0E9DC]' : 'text-[#3A3128] hover:bg-[#D6CEBE]'}`} onClick={() => setTab(x.id)} data-testid={`tab-${x.id}`}>
              {x.label}
            </button>
          ))}
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-6 py-5 text-[#262E36]">
          <AnimatePresence mode="wait">
            <motion.div key={tab} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.25 }}>
              {tab === 'ALL' && (
                <div className="grid grid-cols-[1fr_1.1fr] gap-8">
                  <div className="flex flex-col gap-4">
                    <div className="flex items-center gap-4">
                      <Stamp g={overall} size="lg" />
                      <div>
                        <div className="font-serif-tc text-[22px] font-bold">子午線號，在下雨</div>
                        <div className="text-[13px] text-[#665C50]">{lineDesc}</div>
                      </div>
                    </div>
                    <div className="grid grid-cols-5 gap-2">
                      {ACTS.map((a) => (
                        <button key={a.key} className="flex flex-col items-center gap-1 bg-[#E2DACA] px-1 py-2 hover:bg-[#D6CEBE]" onClick={() => setTab(a.key)}>
                          <span className="font-serif-tc text-[11px]">{a.title}</span>
                          <span className="font-mono text-[13px]">
                            {grades[a.key].outcome}
                            {grades[a.key].judgment}
                            {grades[a.key].analysis}
                          </span>
                        </button>
                      ))}
                    </div>
                    <div className="text-[12.5px] leading-relaxed text-[#3A3128]">
                      A 共 {gradeCount(all, 'A')} 格、B 共 {gradeCount(all, 'B')} 格、C 共 {gradeCount(all, 'C')} 格。結果欄看運氣也看準備；判斷欄與分析欄只看你當下手上有的資訊。
                    </div>
                    <div className="mt-2">
                      <div className="mb-1 font-serif-tc text-[12px] font-bold tracking-[0.2em]">全六章</div>
                      <div className="grid grid-cols-3 gap-1.5">
                        {CHAPTERS.map((c, i) => (
                          <div key={c} className={`px-2 py-1.5 text-[12.5px] ${done.has(i + 1) ? 'bg-[#262E36] text-[#F0E9DC]' : 'bg-[#E2DACA] text-[#8A8170]'}`}>
                            <span className="mr-1.5 font-mono text-[11px] opacity-70">{i + 1}</span>
                            {c}
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                  <div className="flex flex-col gap-2 bg-[#0D141A] px-5 py-4 text-[#E4DFD4]">
                    <div className="font-serif-tc text-[11px] tracking-[0.25em] text-[#8E9BA3]">片尾</div>
                    {closingLines(run).map((l) => (
                      <div key={l} className="font-serif-tc text-[14px] leading-relaxed">
                        {l}
                      </div>
                    ))}
                    <div className="mt-auto flex flex-wrap gap-2 pt-4">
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
                    <div className="font-serif-tc text-[11px] tracking-[0.25em] text-[#8E9BA3]">奧斯卡的訊息</div>
                    <div className="font-serif-tc text-[14px] leading-relaxed">今晚每一件事準備好，妳就說燙平了。</div>
                    <div className="font-serif-tc text-[14px] leading-relaxed">擲吧。相信我。</div>
                    <div className="font-serif-tc text-[14px] leading-relaxed">這份今天的報紙，我替妳燙平了。</div>
                    <div className="mt-3 font-serif-tc text-[11px] tracking-[0.25em] text-[#8E9BA3]">02:14 的回覆</div>
                    <div className="font-serif-tc text-[14px]">{run.sabineReply === 'SILENT' ? '沒有回。' : run.sabineReply === 'WEIGHTED' ? '加權。' : run.customReply}</div>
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
