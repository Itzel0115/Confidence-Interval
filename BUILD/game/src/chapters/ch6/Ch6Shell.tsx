// CH6 工作站外殼：直接掛載共用 WorkstationShell。
// 無 R 任務時 76fr 24fr 寬屏（hideCenter）；寫 R 時 30fr 48fr 22fr 三欄（writingR）。
// 右欄相紙依目前說話者切換：奧斯卡／艾達用奧斯卡相紙，其餘配角用各自肖像，6E 的海爾用冷灰空白框。
import { useCallback, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { OscarPortrait, SceneClock } from '../../components/Comms'
import { WorkstationShell } from '../../components/WorkstationShell'
import type { DossierStep } from '../../components/WorkstationShell'
import { useEngine } from '../../engine'
import type { Seq } from '../../engine'
import type { RTask } from '../../rlab/tasks'
import { useRLab } from '../../rlab/RLab'
import type { Ch6PortraitId } from './Plates'
import { SabineBlankFrame, SpeakerCard } from './Plates'
import { MapButton, ShipMapOverlay } from './Stage6'

export const CH6_STEPS: DossierStep[] = [
  { id: 0, code: '6A', label: '壹 下毒配置' },
  { id: 1, code: '6B', label: '貳 晚宴示範' },
  { id: 2, code: '6C', label: '參 清除競速' },
  { id: 3, code: '6D', label: '肆 硬碟對齊' },
  { id: 4, code: '6E', label: '伍 隔海對局' },
]

const SPEAKER_PORTRAIT: Partial<Record<string, Ch6PortraitId>> = {
  MILO: 'milo',
  ROCHE: 'roche',
  VDB: 'vanderbilt',
  DASK: 'dask',
  PELL: 'pell',
  KROLL: 'kroll',
  SELWYN: 'selwyn',
  ANDRE: 'andre',
  FINK: 'fink',
  RAINER: 'rainer',
  TEODOR: 'teodor_phone',
}

export function Ch6Portrait({ compact, sabineBlank = false }: { compact: boolean; sabineBlank?: boolean }) {
  const { line, speaking } = useEngine()
  const sp = line?.speaker as string | undefined
  if (sp === 'SABINE' && sabineBlank) return <SabineBlankFrame compact={compact} speaking={speaking} />
  const id = sp === 'SABINE' ? 'sabine' : sp ? SPEAKER_PORTRAIT[sp] : undefined
  if (id) return <SpeakerCard id={id} compact={compact} />
  return <OscarPortrait compact={compact} />
}

export function Ch6Shell({
  step,
  title,
  subtitle,
  clock,
  clockSub,
  progress,
  left,
  goal,
  showR,
  rightActions,
  statusNote,
  toast,
  sabineBlank,
  stageOverlay,
  portrait,
}: {
  step: number
  title: string
  subtitle: string
  clock: string
  clockSub: string
  progress: number
  left: ReactNode
  goal: string
  showR: boolean
  rightActions?: ReactNode
  statusNote?: ReactNode
  toast?: string | null
  sabineBlank?: boolean
  stageOverlay?: ReactNode
  /** 換掉右欄相紙（例如場五海爾切進頻道時的 A141） */
  portrait?: ReactNode
}) {
  const eng = useEngine()
  const lab = useRLab()
  const compact = !!rightActions || !!eng.choice || showR
  return (
    <WorkstationShell
      title={title}
      subtitle={subtitle}
      focus={showR ? 'center' : 'left'}
      writingR={showR}
      hideCenter={!showR}
      topExtra={<MapButton />}
      leftLabel="現場情報"
      left={
        <div className="relative flex min-h-0 flex-1 flex-col">
          {left}
          <ShipMapOverlay />
        </div>
      }
      goal={goal}
      clock={<SceneClock label={clock} sub={clockSub} progress={progress} />}
      portraitCompact={compact}
      portrait={portrait ?? <Ch6Portrait compact={compact} sabineBlank={sabineBlank} />}
      statusNote={statusNote ?? (lab.task ? <span className="font-serif-tc text-[12px] text-[#8E9BA3]">寫程式時，現場時鐘會暫停</span> : undefined)}
      toast={toast}
      rightActions={rightActions}
      dossierSteps={rightActions || eng.choice ? undefined : CH6_STEPS}
      dossierIndex={step}
      dossierCompact={compact}
      dossierLogTitle="最近無線電收發"
      subtitleIdleText={goal}
      stageOverlay={stageOverlay}
    />
  )
}

/** 右欄行動卡容器 */
export function ActionCard({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-2 bg-[#111820]/85 px-3 py-2.5 shadow-[0_4px_14px_rgba(0,0,0,0.35)]">
      <div className="font-serif-tc text-[12px] tracking-[0.22em] text-[#8E9BA3]">{title}</div>
      {children}
    </div>
  )
}

/** 在演出序列中等待玩家按下某顆按鈕（序列中止時立即拋出 ABORT）。 */
export function useGate<T = string>() {
  const ref = useRef<((v: T) => void) | null>(null)
  const [waiting, setWaiting] = useState(false)
  const wait = useCallback((s: Seq) => {
    setWaiting(true)
    return s.until(
      new Promise<T>((res) => {
        ref.current = (v: T) => {
          ref.current = null
          setWaiting(false)
          res(v)
        }
      }),
    )
  }, [])
  const fire = useCallback((v: T) => ref.current?.(v), [])
  return { wait, fire, waiting }
}

/** 共用的「R 解出後保留終端」狀態：解出後中欄保持可見，直到下一段劇情收起。 */
export function useRHold() {
  const lab = useRLab()
  const labRef = useRef(lab)
  labRef.current = lab
  const [hold, setHold] = useState(false)
  const run = useCallback(async (s: Seq, t: RTask) => {
    await s.until(labRef.current.request(t))
    setHold(true)
  }, [])
  const showR = !!lab.task || hold
  return { run, hold, setHold, showR, writing: !!lab.task }
}

/** 字串時間加減（HH:MM） */
export const clockAt = (base: string, addMin: number) => {
  const [h, m] = base.split(':').map(Number)
  const t = h * 60 + m + addMin
  return `${String(Math.floor(t / 60) % 24).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`
}
