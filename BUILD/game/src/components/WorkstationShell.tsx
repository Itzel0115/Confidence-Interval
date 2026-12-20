// 共用 C2 類比諜報工作站外殼（CH1–CH3 統一骨架，100% 鎖定 DESIGN_LOCK.md §3 視覺與互動規範）：
// - 沉入式霧面暗桌（desk-surface）＋三欄動態權重（44fr 34fr 22fr ↔ 寫 R 30fr 48fr 22fr）
// - 左欄：章節專屬監視器／情報舞台（實景、平面、動態漫畫展開起點、或 CH2/CH3 專屬情報元件）
// - 中欄：精簡任務目標列＋老式墨黑 R 終端（換階段自動清空、先前紀錄摺疊）＋暖紙圖紙（內建統計圖／千次網格切換）
// - 右欄：頂部全寬時計 → 獨立全寬奧斯卡相紙肖像（自適應收高不擠壓選項）→ 行動卡／選項 → 行動進度與收發速記
// - 底部：獨立佔位 74px 電影寬銀幕字幕帶（正中平衡換行、0% 遮擋任何按鈕或圖紙）
import { AnimatePresence, motion } from 'framer-motion'
import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { ChoiceArea, OscarPortrait, SPEAKER_ZH, Subtitles } from './Comms'
import { TopBar } from './TopBar'
import { useEngine } from '../engine'
import type { GridData } from '../rlab/PlotPane'
import { useRLab } from '../rlab/RLab'
import { RTerminal } from '../rlab/RTerminal'
import { subtitleText } from '../logic/subtitle'

export const COLS_STORY = '44fr 34fr 22fr'
export const COLS_WRITE = '30fr 48fr 22fr'
export const COLS_WIDE = '76fr 24fr'

export type WorkstationFocus = 'left' | 'center' | 'right' | null

export interface DossierStep {
  id: number
  code: string
  label: string
}

export function WorkstationColumn({
  on,
  focus,
  children,
  label,
  locate,
  className = '',
}: {
  on: boolean
  focus: boolean
  children: ReactNode
  label: string
  locate: boolean
  className?: string
}) {
  return (
    <motion.section
      aria-label={label}
      className={`ws-panel relative flex min-h-0 min-w-0 flex-col gap-2.5 overflow-hidden px-0.5 py-0.5 transition-colors ${focus ? 'col-focus-line' : ''} ${className}`}
      animate={{ opacity: on ? 1 : 0.06, filter: on ? 'brightness(1)' : 'brightness(0.3)' }}
      transition={{ duration: 0.35 }}
    >
      {children}
      <AnimatePresence>
        {locate && (
          <motion.div
            className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center bg-[#111A22]/55"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
          >
            <div className="border-y border-[#D6CEBE]/30 px-6 py-2 text-center">
              <div className="font-serif-tc text-[22px] tracking-[0.5em] text-[#E4DFD4]">{label}</div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.section>
  )
}

/** 右欄共用：行動進度＋最近無線電收發速記（隨章節注入 steps，選項展開時自動切換精簡模式）。 */
export function TacticalDossier({
  steps,
  activeIndex,
  compact,
  logTitle = '最近無線電收發',
  emptyLogText = '等待前線回報……',
  analysis = false,
}: {
  steps: DossierStep[]
  activeIndex: number
  compact: boolean
  logTitle?: string
  emptyLogText?: string
  /** 分析中（中欄在寫 R）：只留當前這一句通話；過往通話與完整進度按需打開 */
  analysis?: boolean
}) {
  const { transcript, setLogOpen } = useEngine()
  const idx = Math.max(0, Math.min(steps.length - 1, activeIndex))
  const recent = transcript.slice(-3)
  const [stepsOpen, setStepsOpen] = useState(false)
  useEffect(() => {
    if (!analysis) setStepsOpen(false)
  }, [analysis])
  if (analysis) {
    const last = transcript[transcript.length - 1]
    const link = 'font-serif-tc text-[11px] tracking-[0.08em] text-[#8E9BA3] underline decoration-[#4B616E] underline-offset-4 hover:text-[#F0E9DC]'
    return (
      <div className="flex flex-col gap-2 pt-0.5" data-testid="tactical-dossier" data-mode="analysis">
        <div className="bg-[#111820]/85 px-3 py-2.5 shadow-[0_4px_14px_rgba(0,0,0,0.35)]" data-testid="current-call">
          {last ? (
            <>
              <div className="font-serif-tc text-[10.5px] tracking-[0.22em] text-[#C8A679]/85">{SPEAKER_ZH[last.speaker]}</div>
              <div className="mt-1 font-serif-tc text-[13px] leading-[1.7] tracking-[0.02em] text-[#EFE9DC]">{subtitleText(last.zh)}</div>
            </>
          ) : (
            <div className="font-serif-tc text-[12px] leading-relaxed text-[#8E9BA3]/70">{emptyLogText}</div>
          )}
        </div>
        <div className="flex items-baseline justify-between px-0.5">
          <button className={link} onClick={() => setLogOpen(true)} data-testid="call-log-open">
            通話紀錄 ＋
          </button>
          <button className={link} aria-expanded={stepsOpen} onClick={() => setStepsOpen((v) => !v)} data-testid="steps-toggle">
            行動進度 <span className="font-mono text-[10.5px] text-[#C8A679]">{idx + 1} / {steps.length}</span> <span aria-hidden>{stepsOpen ? '▴' : '▾'}</span>
          </button>
        </div>
        {stepsOpen && (
          <div className="space-y-1.5 bg-[#111820]/85 px-3 py-2.5 shadow-[0_4px_14px_rgba(0,0,0,0.35)]">
            {steps.map((st) => {
              const done = st.id < idx
              const cur = st.id === idx
              return (
                <div key={st.code} className={`flex items-center gap-1.5 font-serif-tc text-[12px] ${cur ? 'text-[#F0E9DC]' : done ? 'text-[#7A9C88]' : 'text-[#8E9BA3]/45'}`}>
                  <span className={`inline-block h-1.5 w-1.5 shrink-0 rounded-full ${cur ? 'bg-[#9B3430]' : done ? 'bg-[#6E9481]' : 'bg-[#36444E]'}`} />
                  <span className="truncate">{st.label}</span>
                </div>
              )
            })}
          </div>
        )}
      </div>
    )
  }
  return (
    <div className="mt-auto flex flex-col gap-3 pt-1" data-testid="tactical-dossier">
      <div className="bg-[#111820]/85 px-3 py-2.5 shadow-[0_4px_14px_rgba(0,0,0,0.35)]">
        <div className="mb-1.5 flex items-baseline justify-between font-serif-tc text-[11px] tracking-[0.22em] text-[#8E9BA3]">
          <span>行動進度</span>
          <span className="font-mono text-[10.5px] text-[#C8A679]">
            {idx + 1} / {steps.length}
          </span>
        </div>
        <div className={compact ? 'grid grid-cols-2 gap-x-2 gap-y-1' : 'space-y-1.5'}>
          {steps.map((st) => {
            const done = st.id < idx
            const cur = st.id === idx
            return (
              <div
                key={st.code}
                className={`flex items-center gap-1.5 font-serif-tc text-[12px] ${cur ? 'text-[#F0E9DC]' : done ? 'text-[#7A9C88]' : 'text-[#8E9BA3]/45'}`}
              >
                <span className={`inline-block h-1.5 w-1.5 shrink-0 rounded-full ${cur ? 'bg-[#9B3430]' : done ? 'bg-[#6E9481]' : 'bg-[#36444E]'}`} />
                <span className="truncate">{st.label}</span>
              </div>
            )
          })}
        </div>
      </div>
      {!compact && (
        <div className="flex flex-1 flex-col bg-[#111820]/85 px-3 py-2.5 shadow-[0_4px_14px_rgba(0,0,0,0.35)]">
          <div className="mb-2 flex items-baseline justify-between">
            <span className="font-serif-tc text-[11px] tracking-[0.22em] text-[#8E9BA3]">{logTitle}</span>
            <button
              className="font-serif-tc text-[11px] text-[#8E9BA3] underline decoration-[#4B616E] underline-offset-4 hover:text-[#F0E9DC]"
              onClick={() => setLogOpen(true)}
            >
              完整紀錄
            </button>
          </div>
          {recent.length === 0 ? (
            <div className="font-serif-tc text-[12px] leading-relaxed text-[#8E9BA3]/70">{emptyLogText}</div>
          ) : (
            <div className="space-y-2">
              {recent.map((l, i) => (
                <div
                  key={`${l.id}-${i}`}
                  className={`text-[12px] leading-[1.5] ${i === recent.length - 1 ? 'text-[#EFE9DC]' : 'text-[#8E9BA3]/80'}`}
                >
                  <span className="mr-1.5 font-serif-tc text-[10.5px] tracking-[0.15em] text-[#C8A679]/85">{SPEAKER_ZH[l.speaker]}</span>
                  <span className="line-clamp-2">{subtitleText(l.zh)}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  )
}

export interface WorkstationShellProps {
  /** TopBar 場景主標題與副標題 */
  title: string
  subtitle?: string
  topCenter?: ReactNode
  topExtra?: ReactNode
  /** 可選：置於頂部工具列右側「提奧多的便條 [Tab]」旁的插槽（預設空，不影響其他章節） */
  topRightExtra?: ReactNode
  /** 可選：CH4 專用欄寬覆寫（問答拓寬右欄 66fr 34fr、寫 R 平衡三欄 35fr 45fr 20fr；預設不設，不影響其他章節） */
  ch4Cols?: string
  /** 桌面點擊事件（例如開機略過） */
  onDeskClick?: () => void
  /** 三欄開機階段（預設 4＝全部亮起） */
  bootStage?: number
  booting?: boolean
  /** 當前操作焦點欄 */
  focus: WorkstationFocus
  /** 覆寫寫 R 欄寬權重（預設自動依 useRLab().task 判斷） */
  writingR?: boolean
  /** 無 R 任務時收起中欄，讓左欄佔滿左＋中兩欄（76fr 24fr）；一有 R 任務自動切回三欄 */
  hideCenter?: boolean
  /** 選填：hideCenter 時的兩欄欄寬（沒傳＝76fr 24fr，跟原本一樣） */
  wideCols?: string
  /** 三欄無障礙與開機定位標籤 */
  leftLabel?: string
  centerLabel?: string
  rightLabel?: string
  /** 左欄主內容 */
  left: ReactNode
  /** 中欄上方目標提示與右側動作鈕（如「統計明細」） */
  goal: string
  goalAction?: ReactNode
  /** 位於目標列與 R 終端之間的可選卡片（如提奧多便條重點） */
  centerBeforeTerminal?: ReactNode
  /** 傳給暖紙圖紙的候選人標籤與千次網格資料 */
  tagsForLabel?: (label: string) => string[]
  gridData?: GridData | null
  /** 右欄頂部全寬時計 */
  clock: ReactNode
  /** 奧斯卡相紙肖像是否收高（選項／行動卡出現時建議為 true，確保 1280×720 零裁切） */
  portraitCompact?: boolean
  /** 可選主相框插槽：章節依說話者切換的大相紙（預設為奧斯卡相紙；需自行遵守 portraitCompact 收高） */
  portrait?: ReactNode
  /** 奧斯卡肖像下方狀態短語（如「寫程式時，現場時鐘會暫停」） */
  statusNote?: ReactNode
  /** 瞬時提示條 */
  toast?: string | null
  /** 右欄 ChoiceArea 內的章節專屬行動卡 */
  rightActions?: ReactNode
  /** 右欄底部行動進度步驟（若提供則渲染 TacticalDossier） */
  dossierSteps?: DossierStep[]
  dossierIndex?: number
  dossierCompact?: boolean
  dossierLogTitle?: string
  dossierEmptyLogText?: string
  /** 底部 74px 字幕帶閒置提示文字（預設同 goal） */
  subtitleIdleText?: string
  /** 工作區域內覆蓋層（例如出站喘息轉場卡） */
  stageOverlay?: ReactNode
  /** 外層彈窗（例如統計明細） */
  modal?: ReactNode
}

export function WorkstationShell({
  title,
  subtitle,
  topCenter,
  topExtra,
  topRightExtra,
  ch4Cols,
  onDeskClick,
  bootStage = 4,
  booting = false,
  focus,
  writingR,
  hideCenter = false,
  wideCols,
  leftLabel = '現場情報',
  centerLabel = 'R 分析終端',
  rightLabel = '無線電通訊',
  left,
  goal,
  goalAction,
  centerBeforeTerminal,
  tagsForLabel,
  gridData,
  clock,
  portraitCompact = false,
  portrait,
  statusNote,
  toast,
  rightActions,
  dossierSteps,
  dossierIndex = 0,
  dossierCompact,
  dossierLogTitle,
  dossierEmptyLogText,
  subtitleIdleText,
  stageOverlay,
  modal,
}: WorkstationShellProps) {
  const lab = useRLab()
  const isWriting = writingR ?? !!lab.task
  const cols = ch4Cols ?? (hideCenter ? (wideCols ?? COLS_WIDE) : isWriting ? COLS_WRITE : COLS_STORY)

  return (
    <div className="desk-surface flex h-screen flex-col overflow-hidden" onClick={onDeskClick}>
      <TopBar title={title} subtitle={subtitle} center={topCenter} extra={topExtra} rightExtra={topRightExtra} />
      <div className="relative flex min-h-0 flex-1 flex-col">
        <div
          className="grid min-h-0 flex-1 gap-4 px-5 pb-2.5 pt-1"
          style={{ gridTemplateColumns: cols, transition: 'grid-template-columns 0.55s cubic-bezier(0.22,1,0.36,1)' }}
          data-testid="ws-grid"
          data-cols={cols}
        >
          {/* 左：沉入暗桌的監視器／情報舞台 */}
          <WorkstationColumn on={bootStage >= 1} focus={focus === 'left'} label={leftLabel} locate={booting && bootStage === 1}>
            {left}
          </WorkstationColumn>

          {/* 中：老式墨黑終端與陳舊製圖紙（hideCenter 時收起讓左舞台展開） */}
          {!hideCenter && (
            <WorkstationColumn on={bootStage >= 2} focus={focus === 'center'} label={centerLabel} locate={booting && bootStage === 2}>
              <div className="flex shrink-0 items-baseline gap-2 pb-0.5">
                <div className="min-w-0 flex-1 truncate font-serif-tc text-[13.5px] tracking-[0.06em] text-[#E5DDD0]" data-testid="goal-bar" title={goal}>
                  {goal}
                </div>
                {goalAction}
              </div>
              {centerBeforeTerminal}
              <RTerminal lit={focus === 'center'} tagsFor={tagsForLabel} gridData={gridData} />
            </WorkstationColumn>
          )}

          {/* 右：頂部全寬時計 → 獨立全寬奧斯卡相紙肖像 → 前線行動與收發 */}
          <WorkstationColumn on={bootStage >= 3} focus={focus === 'right'} label={rightLabel} locate={booting && bootStage === 3}>
            {clock}
            {portrait ?? <OscarPortrait compact={portraitCompact} />}
            {statusNote}
            <AnimatePresence>
              {toast && (
                <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="shrink-0 bg-[#1B2631] px-2.5 py-1 text-[12px] text-[#E5DDD0] shadow-md">
                  {toast}
                </motion.div>
              )}
            </AnimatePresence>
            <div className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto">
              <ChoiceArea>{rightActions}</ChoiceArea>
              {dossierSteps && (
                <TacticalDossier
                  steps={dossierSteps}
                  activeIndex={dossierIndex}
                  compact={dossierCompact ?? portraitCompact}
                  analysis={!!lab.task}
                  logTitle={dossierLogTitle}
                  emptyLogText={dossierEmptyLogText}
                />
              )}
            </div>
          </WorkstationColumn>
        </div>

        {/* C2 專屬底部電影寬銀幕字幕帶（獨立佔位 74px，0% 遮擋任何按鈕或圖紙） */}
        <div
          className="relative h-[74px] shrink-0"
          style={{ background: 'linear-gradient(180deg, rgba(9,14,19,0.55) 0%, #070B10 100%)' }}
          data-testid="ws-subtitles"
        >
          {/* 寫 R 時任務那句話只在終端上方出現一次：字幕帶沒人說話就留白，不再重述 */}
          <Subtitles variant="cinema" idleText={lab.task ? '' : subtitleIdleText ?? goal} />
        </div>

        {stageOverlay}
      </div>
      {modal}
    </div>
  )
}
