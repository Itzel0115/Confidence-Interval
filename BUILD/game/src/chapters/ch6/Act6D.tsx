// 6D 六台硬碟時移對齊（22:05–22:18）：DOC-29 紙本轉錄卡＋A–F 六條事件軌；
// 時移滑桿 tau（0–4 秒、步長 0.05）與「只看原始資料查詢／看全部查詢」切換，即時刷新吻合筆數與 Ochiai；R4 後指定拔出。
import { useMemo, useRef, useState } from 'react'
import { audio } from '../../audio/AudioManager'
import { useSequence } from '../../engine'
import { ActionCard, Ch6Shell, useGate, useRHold } from './Ch6Shell'
import type { DriveId } from './core'
import { DRIVES, grade6D, matchPairs, ochiai } from './core'
import { Ch6Plate } from './Plates'
import type { ActProps } from './run'
import { taskR4 } from './tasks'

const DOC29: Record<'A' | DriveId | 'D', string> = { A: '監視・連續寫入', B: '賭場', C: '無線電室 S.H. 勿動', D: '每 10 秒自檢', E: '無線電室 S.H. 勿動', F: '客房' }
const W = 30
type Pick = 'B' | 'C' | 'E' | 'F'

export function Act6D({ t, setRun, next }: ActProps) {
  const R = useRHold()
  const [tau, setTau] = useState(0)
  const [raw, setRaw] = useState(false)
  const [phase, setPhase] = useState<'brief' | 'align' | 'pick' | 'done'>('brief')
  const [clock, setClock] = useState('22:05')
  const [pulled, setPulled] = useState<Pick[]>([])
  const gate = useGate<'r4' | Pick>()
  const [r4Done, setR4Done] = useState(false)
  const stats = useMemo(
    () =>
      Object.fromEntries(
        DRIVES.map((d) => {
          const dr = t.drives[d]
          const qs = raw ? dr.raw : [...dr.raw, ...dr.cache]
          const M = matchPairs(dr.call, qs, tau).length
          return [d, { M, nc: dr.call.length, nq: qs.length, o: ochiai(M, dr.call.length, qs.length) }]
        }),
      ) as Record<DriveId, { M: number; nc: number; nq: number; o: number }>,
    [t, raw, tau],
  )
  const viewRef = useRef({ tau, raw })
  viewRef.current = { tau, raw }

  useSequence(
    async (s) => {
      audio.setRain('indoor')
      await s.say('CH6_021', 'CH6_022')
      setPhase('align')
      for (;;) {
        const a = await gate.wait(s)
        if (a === 'r4') {
          await R.run(s, taskR4(t))
          setR4Done(true)
          R.setHold(false)
          setPhase('pick')
          continue
        }
        // 拔出
        const at = viewRef.current
        const first = a
        setPulled([a])
        audio.drawerRoll()
        const lo = t.drives.C.scan.raw.tau_lo
        const hi = t.drives.C.scan.raw.tau_hi
        const tauOnPeak = at.tau >= lo - 1e-9 && at.tau <= hi + 1e-9
        if (first === 'C') {
          await s.say('CH6_023_RIGHT', 'CH6L_6D_PULL_C')
        } else {
          setClock('22:16')
          await s.say('CH6_023_WRONG')
          await s.wait(900)
          audio.drawerRoll()
          setPulled([first, 'C'])
        }
        setClock('22:18')
        audio.gateBell()
        setPhase('done')
        const g = grade6D(first === 'C', at.raw, first === 'C', tauOnPeak)
        setRun((r) => ({
          driveFirstTry: first === 'C',
          grades: { ...r.grades, '6D': g },
          notes: { ...r.notes, '6D': `${first === 'C' ? '一次拔對主硬碟 C' : `先拔了 ${first}，九十秒後補拔 C`}・選擇時 tau = ${at.tau.toFixed(2)} 秒、${at.raw ? '只看原始資料' : '看全部查詢'}` },
        }))
        await s.wait(900)
        next()
        return
      }
    },
    [],
  )

  const X0 = (x: number) => `${(Math.max(0, Math.min(W, x)) / W) * 100}%`
  const Track = ({ d }: { d: 'A' | DriveId | 'D' }) => {
    const isData = d !== 'A' && d !== 'D'
    const dr = isData ? t.drives[d as DriveId] : null
    const st = isData ? stats[d as DriveId] : null
    const pairs = dr ? matchPairs(dr.call, raw ? dr.raw : [...dr.raw, ...dr.cache], tau) : []
    const matchedCalls = new Set(pairs.map((p) => p[1]))
    const out = pulled.includes(d as Pick)
    return (
      <div className={`grid grid-cols-[86px_1fr_92px] items-center gap-2 ${out ? 'opacity-40' : ''}`} data-testid={`drive-${d}`}>
        <div className="flex flex-col leading-tight">
          <span className="font-mono text-[14px] text-[#F0E9DC]">{d}</span>
          <span className="truncate text-[10px] text-[#8E9BA3]">{DOC29[d]}</span>
        </div>
        <div className="relative h-7 bg-[#0E151B]">
          {d === 'A' && <div className="absolute inset-y-2 left-0 right-0 bg-[#7FD9A0]/45" />}
          {d === 'D' && t.d_flash.map((x, i) => <div key={i} className="absolute top-1 h-5 w-1 bg-[#7FD9A0]" style={{ left: X0(x) }} />)}
          {dr && (
            <>
              {dr.call.map((x, i) => (
                <div key={`c${i}`} className={`absolute top-0 h-3.5 w-1 ${matchedCalls.has(x) ? 'bg-[#7FD9A0]' : 'bg-[#7FD9A0]/35'}`} style={{ left: X0(x) }} title={`喊閃 ${x} 秒`} />
              ))}
              {dr.raw.map((x, i) => (
                <div key={`r${i}`} className="absolute bottom-0 h-3 w-1.5 rounded-sm bg-[#5B8FD0]" style={{ left: X0(x + tau) }} title={`原始資料查詢 ${x} 秒`} />
              ))}
              {!raw && dr.cache.map((x, i) => <div key={`k${i}`} className="absolute bottom-0 h-3 w-1.5 rounded-sm bg-[#8A9095]" style={{ left: X0(x + tau) }} title={`快取查詢 ${x} 秒`} />)}
            </>
          )}
        </div>
        <div className="text-right font-mono text-[11.5px] tabular">
          {st ? (
            <>
              <div className={st.o >= 0.9 ? 'text-[#E4C48F]' : 'text-[#D6CEBE]'}>{st.o.toFixed(3)}</div>
              <div className="text-[10px] text-[#8E9BA3]">
                {st.M} / √({st.nc}×{st.nq})
              </div>
            </>
          ) : (
            <span className="text-[10px] text-[#8E9BA3]">{d === 'A' ? '一直亮' : '規律自檢'}</span>
          )}
        </div>
      </div>
    )
  }

  const left = (
    <div className="flex min-h-0 flex-1 flex-col gap-2" data-testid="drive-align">
      {!R.showR && (
        <div className="grid min-h-0 flex-1 grid-cols-[1.5fr_1fr] gap-2">
          <div className="relative overflow-hidden">
            <Ch6Plate id="il_sp6_05_server_rack" className="absolute inset-0" />
          </div>
          <div className="paper-sheet flex flex-col gap-1 px-3 py-2" data-testid="doc29">
            <div className="font-serif-tc text-[12px] font-bold tracking-[0.2em] text-[#262E36]">DOC-29・機架 R-2 轉錄卡</div>
            {(['A', 'B', 'C', 'D', 'E', 'F'] as const).map((d) => (
              <div key={d} className="flex gap-2 text-[12px] text-[#3A3128]">
                <span className="w-4 font-mono font-bold">{d}</span>
                <span>{DOC29[d]}</span>
              </div>
            ))}
            <div className="mt-auto text-[10.5px] leading-snug text-[#665C50]">C 與 E 貼紙一模一樣。拔任何一槽都會發警報到九樓：只有一次機會。</div>
          </div>
        </div>
      )}
      <div className="flex flex-col gap-1.5 bg-[#0A0F13] px-3 py-2">
        <div className="flex flex-wrap items-center gap-3">
          <span className="font-serif-tc text-[12px] tracking-[0.2em] text-[#E4DFD4]">時移 tau</span>
          <input type="range" min={0} max={4} step={0.05} value={tau} onChange={(e) => setTau(Number(e.target.value))} className="w-48" aria-label="時移 tau 秒" data-testid="tau-slider" />
          <span className="font-mono text-[13px] text-[#C8A679]">{tau.toFixed(2)} 秒</span>
          <div className="ml-auto flex gap-1">
            <button className={`btn !px-2 !py-1 !text-[12px] ${raw ? 'btn-on' : 'btn-ghost'}`} onClick={() => setRaw(true)} data-testid="toggle-raw">
              只看原始資料查詢
            </button>
            <button className={`btn !px-2 !py-1 !text-[12px] ${!raw ? 'btn-on' : 'btn-ghost'}`} onClick={() => setRaw(false)} data-testid="toggle-all">
              看全部查詢
            </button>
          </div>
        </div>
        <div className="flex gap-4 text-[10.5px] text-[#8E9BA3]">
          <span>
            <span className="mr-1 inline-block h-2 w-2 bg-[#7FD9A0]" />
            奧斯卡喊閃
          </span>
          <span>
            <span className="mr-1 inline-block h-2 w-2 bg-[#5B8FD0]" />
            她讀原始訂位表
          </span>
          <span>
            <span className="mr-1 inline-block h-2 w-2 bg-[#8A9095]" />
            她讀記憶體快取
          </span>
          <span className="ml-auto">吻合度 ＝ 吻合筆數 ÷ √（喊閃數 × 查詢數）</span>
        </div>
        {(['A', 'B', 'C', 'D', 'E', 'F'] as const).map((d) => (
          <Track key={d} d={d} />
        ))}
      </div>
    </div>
  )

  const rightActions =
    gate.waiting && !R.writing ? (
      <ActionCard title={phase === 'pick' ? '只有一次機會：拔哪一台？' : '對齊之後'}>
        {phase === 'align' && (
          <button className="choice choice-accent text-left" onClick={() => gate.fire('r4')} data-testid="btn-r4">
            <div className="font-serif-tc text-[14px]">用 R 比較吻合度</div>
            <div className="text-[11px] text-[#8E9BA3]">全部查詢與只看原始資料各算一次</div>
          </button>
        )}
        {phase === 'pick' &&
          (['B', 'C', 'E', 'F'] as Pick[]).map((d) => (
            <button key={d} className="choice text-left" onClick={() => gate.fire(d)} disabled={!r4Done} data-testid={`pull-${d}`}>
              <div className="font-serif-tc text-[14px]">拔出 {d}</div>
              <div className="text-[11px] text-[#8E9BA3]">
                {DOC29[d]}・現在 {stats[d].o.toFixed(3)}
              </div>
            </button>
          ))}
      </ActionCard>
    ) : undefined

  return (
    <Ch6Shell
      step={3}
      title="子午線號・事務長辦公室"
      subtitle="肆 硬碟對齊"
      clock={clock}
      clockSub="機架 R-2"
      progress={phase === 'done' ? 1 : phase === 'pick' ? 0.7 : 0.3}
      left={left}
      goal={phase === 'pick' ? '指定要拔的主硬碟' : '拉時移、切換查詢種類，找出只跟著原始資料閃的那一台'}
      showR={R.showR}
      rightActions={rightActions}
    />
  )
}
